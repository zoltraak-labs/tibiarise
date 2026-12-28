import {
  closedSnapshotDateKey,
  comparisonWeek,
  isFinalObservation,
  lastServerSaveDay,
} from "@tibiarise/shared";
import { Client } from "pg";
import { type WeeklyMark, weeklyRanks } from "./lib/weekly-range";

async function readMarks(db: Client, weekStart: string, asOfKey: string) {
  // Compare endpoint totals, never sums of gains spanning missing days.
  // The closing snapshot determines level and world, including transfers.
  const { rows } = await db.query<
    Omit<WeeklyMark, "value"> & { value: string }
  >(
    `
    SELECT d."characterId",d.level,(d.value-b.value)::text AS value,
      COALESCE(w.family,'regular') AS "wideGroup",
      COALESCE(w.family,'regular') || '|' || voc AS "group"
    FROM "DailyExperience" d
    JOIN "DailyExperience" b ON b."characterId"=d."characterId" AND b."dateKey"=$1
    JOIN "Character" c ON c.id=d."characterId"
    LEFT JOIN "World" w ON w.name=d.world
    CROSS JOIN LATERAL (SELECT substring(lower(c.vocation) from '(knight|paladin|sorcerer|druid|monk)') AS voc) v
    WHERE d."dateKey"=$2 AND voc IS NOT NULL
    ORDER BY d."characterId"`,
    [weekStart, asOfKey],
  );
  return rows.map((r) => ({ ...r, value: BigInt(r.value) }));
}

const BATCH = 5000;

/** The seed lock serializes publication. Readers see either complete week.
 * No staging tables or network lookups. */
export async function computeWeeklyRange(worlds: string[], now = new Date()) {
  const { weekStart, asOfKey, retainFrom } = comparisonWeek(now);
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
    const coverage = await db.query<{ world: string }>(
      `
      SELECT DISTINCT world FROM "DailyExperience" WHERE "dateKey"=$1`,
      [asOfKey],
    );
    const present = new Set(coverage.rows.map((r) => r.world));
    if (!worlds.length || worlds.some((w) => !present.has(w))) {
      await db.query("ROLLBACK");
      return { published: false, count: 0 };
    }
    const marks = await readMarks(db, weekStart, asOfKey);
    const ranks = weeklyRanks(marks);
    // Bulk-delete edges before parents to avoid hundreds of thousands of
    // small cascading deletes when republishing the same week.
    await db.query(
      'DELETE FROM "WeeklyRangeNeighbour" WHERE "weekStart"=$1 OR "weekStart"<$2',
      [weekStart, retainFrom],
    );
    await db.query(
      'DELETE FROM "WeeklyCharacterRange" WHERE "weekStart"=$1 OR "weekStart"<$2',
      [weekStart, retainFrom],
    );
    for (let start = 0; start < marks.length; start += BATCH) {
      const rows = marks.slice(start, start + BATCH).map((m, i) => {
        const { neighbours, ...rank } = ranks[start + i];
        return {
          ...rank,
          characterId: m.characterId,
          level: m.level,
          weeklyXp: String(m.value),
        };
      });
      await db.query(
        `
        INSERT INTO "WeeklyCharacterRange" ("weekStart","asOfKey","computedAt","characterId",level,"weeklyXp","bandPct","anyVocation","cohortSize",insufficient,position,percentile)
        SELECT $1,$2,$3,r.* FROM jsonb_to_recordset($4) AS r(
          "characterId" text,level int,"weeklyXp" bigint,"bandPct" int,"anyVocation" boolean,
          "cohortSize" int,insufficient boolean,"position" int,percentile float8)`,
        [weekStart, asOfKey, now.toISOString(), JSON.stringify(rows)],
      );
      const neighbours = rows.flatMap((row, i) =>
        ranks[start + i].neighbours.map((n) => ({
          characterId: row.characterId,
          slot: n.slot,
          neighbourId: marks[n.index].characterId,
          position: n.position,
        })),
      );
      if (neighbours.length)
        await db.query(
          `
        INSERT INTO "WeeklyRangeNeighbour" ("weekStart","characterId",slot,"neighbourId",position)
        SELECT $1,r.* FROM jsonb_to_recordset($2) AS r("characterId" text,slot int,"neighbourId" text,"position" int)`,
          [weekStart, JSON.stringify(neighbours)],
        );
    }
    await db.query("COMMIT");
    return { published: true, count: marks.length };
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    await db.end();
  }
}

// The first highscore refresh after save carries the closing values.
// Check each page timestamp once, not every character on the page.
export function closingKey(observations: Date[]) {
  const times = new Set(observations);
  let key: string | undefined;
  for (const at of times) {
    if (!isFinalObservation(at)) return;
    const day = lastServerSaveDay(at);
    if (key && key !== day) return;
    key = day;
  }
  return key;
}

export function completeClosingSeed(
  source: string,
  worlds: string[],
  stats: {
    worldsProcessed: number;
    closingKeys: (string | undefined)[];
    rangeWriteFailed: boolean;
  },
  now: Date,
) {
  const key = closedSnapshotDateKey(now);
  return (
    source === "tibiadata" &&
    worlds.length > 0 &&
    stats.worldsProcessed === worlds.length &&
    !stats.rangeWriteFailed &&
    stats.closingKeys.length === worlds.length &&
    stats.closingKeys.every((k) => k === key)
  );
}
