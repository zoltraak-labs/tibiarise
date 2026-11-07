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
 *
 * Flags:
 *   --dry-run            read only: count what would change, per column, with
 *                        a few examples, and write nothing
 *   --only="a,b"         limit to these character names (case-insensitive);
 *                        also skips the global broken-streak sweep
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
export interface FixStats {
  xpGained: number;
  spanDays: number;
  streak: number;
  /** Rows whose xpGained changes, by size of the change. */
  xpGainedDelta: { under1k: number; under1m: number; atLeast1m: number };
  examples: {
    characterId: string;
    dateKey: string;
    xpGained: [string, string];
    spanDays: [number, number];
    streak: [number | null, number];
  }[];
}

const MAX_EXAMPLES = 10;

function emptyStats(): FixStats {
  return {
    xpGained: 0,
    spanDays: 0,
    streak: 0,
    xpGainedDelta: { under1k: 0, under1m: 0, atLeast1m: 0 },
    examples: [],
  };
}

function recordFix(stats: FixStats, before: HistoryRow, fix: RowFix): void {
  if (before.xpGained !== fix.xpGained) {
    stats.xpGained += 1;
    const delta =
      fix.xpGained > before.xpGained
        ? fix.xpGained - before.xpGained
        : before.xpGained - fix.xpGained;
    if (delta < BigInt(1000)) stats.xpGainedDelta.under1k += 1;
    else if (delta < BigInt(1_000_000)) stats.xpGainedDelta.under1m += 1;
    else stats.xpGainedDelta.atLeast1m += 1;
  }
  if (before.spanDays !== fix.spanDays) stats.spanDays += 1;
  if (before.streak !== fix.streak) stats.streak += 1;
  if (stats.examples.length < MAX_EXAMPLES) {
    stats.examples.push({
      characterId: before.characterId,
      dateKey: before.dateKey,
      xpGained: [before.xpGained.toString(), fix.xpGained.toString()],
      spanDays: [before.spanDays, fix.spanDays],
      streak: [before.streak ?? null, fix.streak],
    });
  }
}

export async function recomputeHistory(
  ids: string[],
  now: Date,
  options: { dryRun?: boolean; stats?: FixStats } = {},
): Promise<{ rowsFixed: number; streaksChanged: number }> {
  let rowsFixed = 0;
  let streaksChanged = 0;
  const dryRun = options.dryRun ?? false;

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
      if (options.stats) {
        const byId = new Map(history.map((row) => [row.id, row]));
        for (const fix of plan.fixes) {
          const before = byId.get(fix.id);
          if (before) recordFix(options.stats, before, fix);
        }
      }
      streakIds.push(characterId);
      streakValues.push(plan.characterStreak);
    }

    if (dryRun) {
      rowsFixed += fixes.length;
    } else if (fixes.length > 0) {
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

    if (dryRun) {
      if (streakIds.length > 0) {
        const current = await prisma.character.findMany({
          where: { id: { in: streakIds } },
          select: { id: true, streak: true },
        });
        const currentById = new Map(current.map((c) => [c.id, c.streak]));
        streaksChanged += streakIds.filter(
          (id, index) => currentById.get(id) !== streakValues[index],
        ).length;
      }
    } else if (streakIds.length > 0) {
      streaksChanged += await prisma.$executeRaw`
        UPDATE "Character" AS c SET streak = v.streak
        FROM unnest(${streakIds}::text[], ${streakValues}::int[]) AS v(id, streak)
        WHERE c.id = v.id AND c.streak IS DISTINCT FROM v.streak
      `;
    }

    if (ids.length > CHARACTER_BATCH_SIZE) {
      console.log(
        `${dryRun ? "Checked" : "Recomputed"} ${Math.min(start + batch.length, ids.length)}/${ids.length} characters, ${rowsFixed} rows ${dryRun ? "would change" : "fixed"}`,
      );
    }
  }

  return { rowsFixed, streaksChanged };
}

export interface BackfillOptions {
  dryRun: boolean;
  only?: string[];
}

export function parseBackfillArgs(args: string[]): BackfillOptions {
  const onlyFlag = args.find((arg) => arg.startsWith("--only="));
  const only = onlyFlag
    ?.slice("--only=".length)
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  return {
    dryRun: args.includes("--dry-run"),
    only: only && only.length > 0 ? only : undefined,
  };
}

async function characterIdsByName(names: string[]): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ id: string; name: string }[]>`
    SELECT id, name FROM "Character"
    WHERE lower(name) = ANY(${names.map((name) => name.toLowerCase())}::text[])
  `;
  const found = new Set(rows.map((row) => row.name.toLowerCase()));
  for (const name of names) {
    if (!found.has(name.toLowerCase())) {
      console.log(`Character not found: ${name}`);
    }
  }
  return rows.map((row) => row.id);
}

export async function backfillSnapshots(args = process.argv.slice(2)): Promise<{
  success: boolean;
  message: string;
  dryRun: boolean;
  charactersProcessed: number;
  rowsFixed: number;
  streaksChanged: number;
  changes?: FixStats;
  executionTime: number;
}> {
  const startTime = Date.now();
  const now = new Date();
  const { dryRun, only } = parseBackfillArgs(args);
  const ids = only
    ? await characterIdsByName(only)
    : await characterIdsToBackfill(now);
  console.log(
    `${dryRun ? "DRY RUN: checking" : "Backfilling"} snapshots for ${ids.length} characters`,
  );

  const stats = emptyStats();
  const { rowsFixed, streaksChanged } = await recomputeHistory(ids, now, {
    dryRun,
    stats,
  });
  const processed = ids.length;
  // The broken-streak sweep covers every character, so it only runs on a
  // full, writing backfill.
  const cleared = dryRun || only ? 0 : await clearBrokenStreaks(now);
  const executionTime = (Date.now() - startTime) / 1000;
  const verb = dryRun ? "would change" : "fixed";
  const message = `${dryRun ? "DRY RUN: " : ""}${processed} characters: ${rowsFixed} snapshot rows ${verb} (xpGained ${stats.xpGained}, spanDays ${stats.spanDays}, streak ${stats.streak}), ${streaksChanged} character streaks ${verb}, ${cleared} broken streaks cleared in ${executionTime.toFixed(1)}s`;
  console.log(message);
  if (dryRun) {
    console.log("xpGained change size:", JSON.stringify(stats.xpGainedDelta));
    for (const example of stats.examples) {
      console.log("example:", JSON.stringify(example));
    }
    console.log("Nothing was written. Re-run without --dry-run to apply.");
  }

  return {
    success: true,
    message,
    dryRun,
    charactersProcessed: processed,
    rowsFixed,
    streaksChanged: streaksChanged + cleared,
    changes: dryRun ? stats : undefined,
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
