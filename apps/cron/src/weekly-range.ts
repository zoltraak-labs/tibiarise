import { type Prisma, prisma } from "@tibiarise/database";
import {
  closedSnapshotDateKey,
  comparisonWeek,
  isFinalObservation,
  lastServerSaveDay,
} from "@tibiarise/shared";
import { type WeeklyMark, weeklyRanks } from "./lib/weekly-range";

async function readMarks(
  db: Prisma.TransactionClient,
  weekStart: string,
  asOfKey: string,
) {
  // Both endpoints are required. All highscore peers count, including
  // unverified characters. Ownership only selects whose result we store.
  return db.$queryRaw<WeeklyMark[]>`
    SELECT d."characterId",d.level,d.value-b.value AS "weeklyXp",
      COALESCE(w.family,'regular') AS family, voc AS vocation,
      (c.verified IS TRUE AND c."userId" IS NOT NULL) AS eligible
    FROM "DailyExperience" d
    JOIN "DailyExperience" b ON b."characterId"=d."characterId" AND b."dateKey"=${weekStart}
    JOIN "Character" c ON c.id=d."characterId"
    LEFT JOIN "World" w ON w.name=d.world
    CROSS JOIN LATERAL (SELECT substring(lower(c.vocation) from '(knight|paladin|sorcerer|druid|monk)') AS voc) v
    WHERE d."dateKey"=${asOfKey} AND voc IS NOT NULL
    ORDER BY "weeklyXp" DESC, d."characterId"`;
}

/** The seed lock serializes publication. Readers see either complete week. */
export async function computeWeeklyRange(worlds: string[], now = new Date()) {
  const { weekStart, asOfKey, retainFrom } = comparisonWeek(now);
  return prisma.$transaction(
    async (db) => {
      const coverage = await db.$queryRaw<{ world: string }[]>`
      SELECT DISTINCT world FROM "DailyExperience" WHERE "dateKey"=${asOfKey}`;
      const present = new Set(coverage.map((r) => r.world));
      if (!worlds.length || worlds.some((w) => !present.has(w)))
        return { published: false, count: 0 };
      const ranks = weeklyRanks(await readMarks(db, weekStart, asOfKey));
      await db.weeklyCharacterRange.deleteMany({
        where: { OR: [{ weekStart }, { weekStart: { lt: retainFrom } }] },
      });
      await db.weeklyCharacterRange.createMany({
        data: ranks.map(({ neighbours, ...rank }) => ({
          ...rank,
          weekStart,
          asOfKey,
          computedAt: now,
        })),
      });
      await db.weeklyRangeNeighbour.createMany({
        data: ranks.flatMap(({ characterId, neighbours }) =>
          neighbours.map((n) => ({ ...n, characterId, weekStart })),
        ),
      });
      return { published: true, count: ranks.length };
    },
    { isolationLevel: "RepeatableRead", timeout: 60000 },
  );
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
