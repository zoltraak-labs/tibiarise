import type { Prisma, PrismaClient } from "@prisma/client";

export const WORLD_RANKING_LIMIT = 100;

export type WorldRankingAggregateRow = {
  characterId: string;
  characterName: string;
  vocation: string | null;
  world: string;
  experienceGained: bigint;
  level: number;
};

export type WorldRankingWindow = {
  world: string;
  /** Snapshot keys covered: (fromKey, toKey]. */
  fromKey: string;
  toKey: string;
  /**
   * Largest `spanDays` a row may have. A daily ranking only counts gains
   * measured over exactly one cycle; a row that spans a gap would put several
   * days of hunting into one.
   */
  maxSpan: number;
};

type Tx = Prisma.TransactionClient;

/**
 * Top gainers of a world over a window. The one definition of the ranking
 * methodology: the cron job stores its result and the site's live fallback
 * runs it as is. Run it inside a transaction: it sets transaction-local
 * limits that keep the aggregate off parallel workers (their hash tables
 * live in /dev/shm, which is only 64MB in the Postgres container).
 */
export async function aggregateWorldRanking(
  tx: Tx,
  window: WorldRankingWindow,
  options: { statementTimeout?: string } = {},
): Promise<{
  rows: WorldRankingAggregateRow[];
  sourceUpdatedAt: Date | null;
}> {
  const timeout = options.statementTimeout ?? "15s";
  if (!/^\d+(ms|s|min)$/.test(timeout)) {
    throw new Error(`Invalid statement timeout: ${timeout}`);
  }
  await tx.$executeRawUnsafe(`SET LOCAL statement_timeout = '${timeout}'`);
  await tx.$executeRaw`SET LOCAL max_parallel_workers_per_gather = 0`;
  const { world, fromKey, toKey, maxSpan } = window;
  // Snapshots of one person can sit on two Character rows while a rename is
  // not joined yet: the old name keeps its history, the new name gets its own
  // row. The new row's first snapshot after the old one stopped then carries
  // the whole gain since the old row's last snapshot before the rename, months
  // of XP. So the series is joined first, and each gain is measured against
  // the previous snapshot of the joined series.
  const rows = await tx.$queryRaw<WorldRankingAggregateRow[]>`
    WITH world_rows AS (
      -- Rows with snapshots in this world and window, with their latest cycle.
      SELECT d."characterId" AS id, MAX(d."dateKey") AS latest
      FROM "DailyExperience" d
      WHERE d.world = ${world}
        AND d."dateKey" > ${fromKey}
        AND d."dateKey" <= ${toKey}
      GROUP BY d."characterId"
    ),
    own AS (
      -- Each of those rows' own snapshots, with the previous one.
      SELECT
        de."characterId",
        de."dateKey",
        de.value,
        LAG(de."dateKey") OVER w AS "prevKey",
        LAG(de.value) OVER w AS "prevValue"
      FROM "DailyExperience" de
      WHERE de."characterId" IN (SELECT id FROM world_rows)
        AND de."dateKey" IS NOT NULL
        AND de."dateKey" <= ${toKey}
      WINDOW w AS (PARTITION BY de."characterId" ORDER BY de."dateKey")
    ),
    gaps AS (
      -- Stretches where a row has no snapshot for more than two cycles.
      SELECT "characterId" AS id, "prevKey" AS "gapStart", "dateKey" AS "gapEnd",
        "prevValue" AS "startValue", value AS "endValue"
      FROM own
      WHERE "prevKey" IS NOT NULL
        AND "dateKey"::date - "prevKey"::date > 2
    ),
    by_name AS (
      -- old row -> row that lists the old row's name as a former name.
      SELECT old.id AS "oldId", cur.id AS "curId"
      FROM "Character" old
      JOIN "Character" cur
        ON cur.id <> old.id
       AND EXISTS (
         SELECT 1 FROM unnest(cur."formerNames") AS f(name)
         WHERE lower(f.name) = lower(old.name)
       )
      JOIN world_rows wr ON wr.id = cur.id
    ),
    by_gap AS (
      -- The rename cron has not joined every renamed character, and a row
      -- created under a new name may not list the old one. The old-name row
      -- still holds the snapshots of the gap: it takes over right after the
      -- gap starts and hands back right before the gap ends, with about the
      -- same total at both ends. Only a row that stopped before the current
      -- one is a candidate.
      SELECT g.id AS "curId", o."characterId" AS "oldId",
        MIN(o."dateKey"::date - g."gapStart"::date)
          + (g."gapEnd"::date - MAX(o."dateKey"::date)) AS slack,
        ABS(
          (ARRAY_AGG(o.value ORDER BY o."dateKey"))[1]
          - (ARRAY_AGG(o.value - o."xpGained" ORDER BY o."dateKey"))[1]
          - g."startValue"
        ) + ABS(MAX(o.value) FILTER (WHERE o."dateKey" = (
          SELECT MAX(y."dateKey") FROM "DailyExperience" y
          WHERE y."characterId" = o."characterId"
            AND y."dateKey" > g."gapStart" AND y."dateKey" < g."gapEnd"
        )) - g."endValue") AS "xpDiff"
      FROM gaps g
      JOIN "DailyExperience" o
        ON o.world = ${world}
       AND o."characterId" <> g.id
       AND o."dateKey" > g."gapStart"
       AND o."dateKey" < g."gapEnd"
       AND o.value >= LEAST(g."startValue", g."endValue")
       AND o.value <= GREATEST(g."startValue", g."endValue")
      WHERE (
          SELECT MAX(x."dateKey") FROM "DailyExperience" x
          WHERE x."characterId" = o."characterId"
        ) < (SELECT latest FROM world_rows WHERE id = g.id)
      GROUP BY g.id, g."gapStart", g."gapEnd", g."startValue", g."endValue", o."characterId"
      -- The old name starts within a few cycles of the gap start and ends
      -- within a few cycles of the gap end.
      HAVING MIN(o."dateKey"::date - g."gapStart"::date) <= 3
        AND g."gapEnd"::date - MAX(o."dateKey"::date) <= 3
    ),
    direct AS (
      SELECT "oldId", "curId" FROM by_name
      UNION
      SELECT b."oldId", b."curId" FROM by_gap b
      -- When a row fits the gaps of several rows, keep the gap whose ends
      -- are closest in XP, and only if it is clearly closer than the next.
      WHERE b."curId" = (
        SELECT b2."curId" FROM by_gap b2
        WHERE b2."oldId" = b."oldId"
        ORDER BY b2."xpDiff", b2.slack, b2."curId"
        LIMIT 1
      )
      AND NOT EXISTS (
        SELECT 1 FROM by_gap b3
        WHERE b3."oldId" = b."oldId" AND b3."curId" <> b."curId"
          AND b3."xpDiff" <= b."xpDiff" * 2
      )
    ),
    checked AS (
      -- A freed name can be taken by someone else, who keeps playing under
      -- it. Two rows of one person barely overlap: drop the link when they
      -- share more than a couple of cycles.
      SELECT d."oldId", d."curId"
      FROM direct d
      WHERE (
        SELECT COUNT(*) FROM "DailyExperience" o
        JOIN "DailyExperience" n
          ON n."characterId" = d."curId" AND n."dateKey" = o."dateKey"
        WHERE o."characterId" = d."oldId"
      ) <= 2
    ),
    alias AS (
      -- Follow chains (A renamed to B, B renamed to C): if the newer row was
      -- itself absorbed, the old row goes to the row that absorbed it.
      SELECT DISTINCT ON (d."oldId")
        d."oldId",
        COALESCE(up."curId", d."curId") AS "curId"
      FROM checked d
      LEFT JOIN checked up ON up."oldId" = d."curId"
      -- An old row claimed by two current rows is left alone.
      WHERE (SELECT COUNT(DISTINCT d2."curId") FROM checked d2 WHERE d2."oldId" = d."oldId") = 1
      ORDER BY d."oldId", (up."curId" IS NOT NULL) DESC, d."curId"
    ),
    snaps AS (
      SELECT DISTINCT ON ("ownerId", "dateKey")
        "ownerId", "dateKey", value, level, world
      FROM (
        SELECT
          COALESCE(a."curId", de."characterId") AS "ownerId",
          a."curId" IS NOT NULL AS absorbed,
          de."dateKey",
          de.value,
          de.level,
          de.world,
          de."observedAt"
        FROM "DailyExperience" de
        LEFT JOIN alias a ON a."oldId" = de."characterId"
        WHERE de."dateKey" IS NOT NULL
          AND de."dateKey" <= ${toKey}
          AND (
            de."characterId" IN (
              SELECT DISTINCT d."characterId" FROM "DailyExperience" d
              WHERE d.world = ${world}
                AND d."dateKey" > ${fromKey}
                AND d."dateKey" <= ${toKey}
            )
            OR a."curId" IS NOT NULL
          )
      ) merged
      -- One snapshot per cycle: the row's own observation wins over an
      -- absorbed row's, then the newer observation.
      ORDER BY "ownerId", "dateKey",
        absorbed ASC,
        "observedAt" DESC NULLS LAST
    ),
    series AS (
      SELECT
        "ownerId", "dateKey", level, world,
        value - LAG(value) OVER w AS gain,
        LAG("dateKey") OVER w AS "prevKey"
      FROM snaps
      WINDOW w AS (PARTITION BY "ownerId" ORDER BY "dateKey")
    )
    SELECT
      s."ownerId" AS "characterId",
      c.name AS "characterName",
      c.vocation,
      s.world,
      SUM(s.gain)::bigint AS "experienceGained",
      MAX(s.level) AS level
    FROM series s
    JOIN "Character" c ON c.id = s."ownerId"
    WHERE s.world = ${world}
      AND s."dateKey" > ${fromKey}
      AND s."dateKey" <= ${toKey}
      -- A gain counts only when it starts inside the window: its previous
      -- snapshot is on or after the window start. A gain across a gap that
      -- began before the window holds XP earned before it.
      AND s."prevKey" >= ${fromKey}
      AND ${maxSpan}::int >= 1
    GROUP BY s."ownerId", c.name, c.vocation, s.world
    HAVING SUM(s.gain) > 0
    ORDER BY "experienceGained" DESC, s."ownerId"
    LIMIT ${WORLD_RANKING_LIMIT}
  `;
  const latest = await tx.dailyExperience.findFirst({
    where: { world, dateKey: { gt: fromKey, lte: toKey } },
    orderBy: { updatedAt: "desc" },
    select: { updatedAt: true },
  });
  return { rows, sourceUpdatedAt: latest?.updatedAt ?? null };
}

/**
 * Replaces one world and period atomically: readers see the old rows or the
 * new ones, never a mix or an empty table.
 */
export async function replaceWorldRanking(
  db: PrismaClient,
  args: {
    world: string;
    period: string;
    toKey: string;
    rows: WorldRankingAggregateRow[];
    sourceUpdatedAt: Date | null;
  },
): Promise<void> {
  const { world, period, toKey, rows, sourceUpdatedAt } = args;
  const computedAt = new Date();
  await db.$transaction(async (tx) => {
    await tx.worldRanking.deleteMany({ where: { world, period } });
    await tx.worldRanking.createMany({
      data: rows.map((row, index) => ({
        world,
        period,
        rank: index + 1,
        characterId: row.characterId,
        characterName: row.characterName,
        vocation: row.vocation,
        level: row.level,
        experienceGained: row.experienceGained,
        computedAt,
      })),
    });
    await tx.worldRankingRun.upsert({
      where: { world_period: { world, period } },
      create: { world, period, toKey, sourceUpdatedAt, computedAt },
      update: { toKey, sourceUpdatedAt, computedAt },
    });
  });
}
