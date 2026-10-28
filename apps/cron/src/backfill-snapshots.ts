import { prisma } from "@tibiarise/database";
import "dotenv/config";
import { addDays, closedSnapshotDateKey } from "@tibiarise/shared";
import {
  type HistoryRow,
  planHistoryFixes,
  type RowFix,
} from "./lib/experience-ingest";
import { clearBrokenStreaks } from "./lib/streaks";

/**
 * Recomputes the derived columns of stored snapshots (xpGained, spanDays and
 * streak) from their values, with the same rules the seed job applies, and
 * resets Character.streak from the result.
 *
 * Needed once after the snapshot rework: legacy rows stored 0 for gains
 * across gaps longer than three days, never recorded spanDays, and the old
 * per-run streak was corrupted by re-runs. Idempotent and safe to re-run; it
 * only writes rows whose values differ.
 *
 * By default it covers characters with a snapshot in the last
 * BACKFILL_ACTIVE_DAYS days (35, enough for the monthly ranking and every
 * live streak). Set BACKFILL_ALL=1 to rewrite all history.
 */

const CHARACTER_BATCH_SIZE = 200;
const HISTORY_LIMIT = 400;

async function characterIdsToBackfill(now: Date): Promise<string[]> {
  if (process.env.BACKFILL_ALL === "1") {
    const rows = await prisma.$queryRaw<{ characterId: string }[]>`
      SELECT DISTINCT "characterId" FROM "DailyExperience"
    `;
    return rows.map((row) => row.characterId);
  }
  const activeDays = Number.parseInt(
    process.env.BACKFILL_ACTIVE_DAYS ?? "35",
    10,
  );
  const since = addDays(
    closedSnapshotDateKey(now),
    -(Number.isFinite(activeDays) && activeDays > 0 ? activeDays : 35),
  );
  const rows = await prisma.$queryRaw<{ characterId: string }[]>`
    SELECT DISTINCT "characterId" FROM "DailyExperience"
    WHERE "dateKey" >= ${since}
  `;
  return rows.map((row) => row.characterId);
}

/**
 * Recomputes the derived snapshot columns and Character.streak for the
 * given characters. Only rows whose values differ are written.
 */
export async function recomputeHistory(
  ids: string[],
  now: Date,
): Promise<{ rowsFixed: number; streaksChanged: number }> {
  let rowsFixed = 0;
  let streaksChanged = 0;

  for (let start = 0; start < ids.length; start += CHARACTER_BATCH_SIZE) {
    const batch = ids.slice(start, start + CHARACTER_BATCH_SIZE);
    // Legacy rows without dateKey take the UTC date of their run, the
    // convention the original cron used for the key.
    const rows = await prisma.$queryRaw<HistoryRow[]>`
      SELECT de.id, de."characterId",
        COALESCE(de."dateKey", substring(de.date from 1 for 10)) AS "dateKey",
        de.value, de."xpGained", de."spanDays", de.streak
      FROM unnest(${batch}::text[]) AS c(id)
      CROSS JOIN LATERAL (
        SELECT * FROM "DailyExperience" d
        WHERE d."characterId" = c.id
        ORDER BY d.date DESC
        LIMIT ${HISTORY_LIMIT}
      ) de
    `;

    const byCharacter = new Map<string, HistoryRow[]>();
    for (const row of rows) {
      const list = byCharacter.get(row.characterId) ?? [];
      list.push({
        ...row,
        value: BigInt(row.value),
        xpGained: BigInt(row.xpGained),
      });
      byCharacter.set(row.characterId, list);
    }

    const fixes: RowFix[] = [];
    const streakIds: string[] = [];
    const streakValues: number[] = [];
    for (const [characterId, history] of byCharacter) {
      history.sort(
        (left, right) =>
          left.dateKey.localeCompare(right.dateKey) ||
          left.id.localeCompare(right.id),
      );
      // A full page means older rows exist: keep the oldest as a baseline.
      const plan = planHistoryFixes(history, now, {
        truncated: history.length >= HISTORY_LIMIT,
      });
      fixes.push(...plan.fixes);
      streakIds.push(characterId);
      streakValues.push(plan.characterStreak);
    }

    if (fixes.length > 0) {
      await prisma.$executeRaw`
        UPDATE "DailyExperience" AS de SET
          "xpGained" = v.gain, "spanDays" = v.span, streak = v.streak
        FROM unnest(
          ${fixes.map((fix) => fix.id)}::text[],
          ${fixes.map((fix) => fix.xpGained.toString())}::bigint[],
          ${fixes.map((fix) => fix.spanDays)}::int[],
          ${fixes.map((fix) => fix.streak)}::int[]
        ) AS v(id, gain, span, streak)
        WHERE de.id = v.id
      `;
      rowsFixed += fixes.length;
    }

    if (streakIds.length > 0) {
      streaksChanged += await prisma.$executeRaw`
        UPDATE "Character" AS c SET streak = v.streak
        FROM unnest(${streakIds}::text[], ${streakValues}::int[]) AS v(id, streak)
        WHERE c.id = v.id AND c.streak IS DISTINCT FROM v.streak
      `;
    }

    if (ids.length > CHARACTER_BATCH_SIZE) {
      console.log(
        `Recomputed ${Math.min(start + batch.length, ids.length)}/${ids.length} characters, ${rowsFixed} rows fixed`,
      );
    }
  }

  return { rowsFixed, streaksChanged };
}

export async function backfillSnapshots(): Promise<{
  success: boolean;
  message: string;
  charactersProcessed: number;
  rowsFixed: number;
  streaksChanged: number;
  executionTime: number;
}> {
  const startTime = Date.now();
  const now = new Date();
  const ids = await characterIdsToBackfill(now);
  console.log(`Backfilling snapshots for ${ids.length} characters`);

  const { rowsFixed, streaksChanged } = await recomputeHistory(ids, now);
  const processed = ids.length;
  const cleared = await clearBrokenStreaks(now);
  const executionTime = (Date.now() - startTime) / 1000;
  const message = `Backfilled ${processed} characters: ${rowsFixed} snapshot rows fixed, ${streaksChanged} streaks changed, ${cleared} broken streaks cleared in ${executionTime.toFixed(1)}s`;
  console.log(message);

  return {
    success: true,
    message,
    charactersProcessed: processed,
    rowsFixed,
    streaksChanged: streaksChanged + cleared,
    executionTime,
  };
}

// Run standalone
if (require.main === module) {
  backfillSnapshots()
    .then((result) => {
      console.log("Job completed:", result);
      process.exit(result.success ? 0 : 1);
    })
    .catch((error) => {
      console.error("Job failed:", error);
      process.exit(1);
    })
    .finally(() => {
      prisma.$disconnect();
    });
}
