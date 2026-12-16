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
  // The CTE estimates stay far above the real row counts, so the plan cost
  // crosses jit_above_cost and JIT spends longer compiling than the query
  // spends running. The lookups are index probes; they do not need JIT.
  await tx.$executeRaw`SET LOCAL jit = off`;
  // A merge join on dateKey rewinds every snapshot of a day for each gap
  // that touches that day. Hashing the few edge days and probing once is
  // the same match at a fraction of the cost. The remaining joins are
  // equality lookups.
  await tx.$executeRaw`SET LOCAL enable_mergejoin = off`;
  // One hash of this world's window. The default 4MB spills it, and the
  // ranking runs one world at a time, so the extra memory stays in this
  // backend rather than in a parallel worker.
  await tx.$executeRaw`SET LOCAL work_mem = '64MB'`;
  const { world, fromKey, toKey, maxSpan } = window;
  // No snapshot in the window means no gainer. Checked before the aggregate:
  // an empty world still has to be answered, and planning that query was
  // costing more than running it.
  const [present] = await tx.$queryRaw<{ ok: number }[]>`
    SELECT 1 AS ok
    FROM "DailyExperience" d
    WHERE d.world = ${world}
      AND d."dateKey" > ${fromKey}
      AND d."dateKey" <= ${toKey}
    LIMIT 1
  `;
  if (!present) return { rows: [], sourceUpdatedAt: null };
  // Snapshots of one person can sit on two Character rows while a rename is
  // not joined yet: the old name keeps its history, the new name gets its own
  // row. The new row's first snapshot after the old one stopped then carries
  // the whole gain since the old row's last snapshot before the rename, months
  // of XP. So the series is joined first, and each gain is measured against
  // the previous snapshot of the joined series.
  //
  // Reads stay on indexes the schema already has. `window_snaps` is one
  // (world, dateKey) scan. Per-character reads use the unique
  // (characterId, dateKey) index, and former names use the unique
  // lower(name) index, each as a LATERAL lookup so a bad row estimate cannot
  // turn it into a scan of DailyExperience or Character. A filter of the
  // shape `characterId IN (...) OR alias.curId IS NOT NULL` beside a LEFT
  // JOIN cannot be pushed into a scan.
  const rows = await tx.$queryRaw<WorldRankingAggregateRow[]>`
    WITH window_snaps AS MATERIALIZED (
      -- One (world, dateKey) read of this world. The three days before the
      -- window cover the end of a gap that opens just before it. Gap starts
      -- older than that are checked per candidate, not by scanning the world.
      SELECT d."characterId", d."dateKey", d.value
      FROM "DailyExperience" d
      WHERE d.world = ${world}
        AND d."dateKey" >= to_char(${fromKey}::date - 3, 'YYYY-MM-DD')
        AND d."dateKey" <= ${toKey}
    ),
    world_rows AS MATERIALIZED (
      -- Rows with snapshots in this world and window, with their latest cycle.
      SELECT s."characterId" AS id, MAX(s."dateKey") AS latest
      FROM window_snaps s
      WHERE s."dateKey" > ${fromKey}
      GROUP BY s."characterId"
    ),
    own_rows AS MATERIALIZED (
      -- Snapshots inside the window, plus the latest one before it. That is
      -- the gap that opens before the window and still reaches into it. A
      -- gap that closed before the window is not joined, so a later snapshot
      -- of that old row stays on the old row.
      SELECT
        de."characterId",
        de."dateKey",
        de.value,
        de.level,
        de.world,
        de."observedAt"
      FROM world_rows wr
      JOIN LATERAL (
        SELECT
          d."characterId",
          d."dateKey",
          d.value,
          d.level,
          d.world,
          d."observedAt"
        FROM "DailyExperience" d
        WHERE d."characterId" = wr.id
          AND d."dateKey" >= ${fromKey}
          AND d."dateKey" <= ${toKey}
        -- OFFSET keeps this a nested-loop index lookup. Without it the
        -- planner pulls the lookup up and hash-joins a scan of every
        -- snapshot in the window, on every world.
        OFFSET 0
      ) de ON true
      UNION ALL
      SELECT
        prev."characterId",
        prev."dateKey",
        prev.value,
        prev.level,
        prev.world,
        prev."observedAt"
      FROM world_rows wr
      JOIN LATERAL (
        SELECT
          d."characterId",
          d."dateKey",
          d.value,
          d.level,
          d.world,
          d."observedAt"
        FROM "DailyExperience" d
        WHERE d."characterId" = wr.id
          AND d."dateKey" IS NOT NULL
          AND d."dateKey" < ${fromKey}
        ORDER BY d."dateKey" DESC
        LIMIT 1
      ) prev ON true
    ),
    own AS (
      SELECT
        "characterId",
        "dateKey",
        value,
        LAG("dateKey") OVER w AS "prevKey",
        LAG(value) OVER w AS "prevValue"
      FROM own_rows
      WINDOW w AS (PARTITION BY "characterId" ORDER BY "dateKey")
    ),
    gaps AS (
      -- Stretches where a row has no snapshot for more than two cycles,
      -- and the stretch reaches into this window.
      SELECT "characterId" AS id, "prevKey" AS "gapStart", "dateKey" AS "gapEnd",
        "prevValue" AS "startValue", value AS "endValue"
      FROM own
      WHERE "prevKey" IS NOT NULL
        AND "dateKey"::date - "prevKey"::date > 2
        AND "dateKey" > ${fromKey}
    ),
    by_name AS MATERIALIZED (
      -- old row -> row that lists the old row's name as a former name.
      -- Starts from this window's rows. Empty window: zero lookups, not a
      -- pass over Character. Each former name is one lower(name) lookup.
      SELECT link."oldId", link."curId"
      FROM world_rows wr
      JOIN LATERAL (
        SELECT old.id AS "oldId", cur.id AS "curId"
        FROM "Character" cur
        JOIN LATERAL unnest(cur."formerNames") AS f(name) ON true
        JOIN "Character" old
          ON lower(old.name) = lower(f.name)
         AND old.id <> cur.id
        WHERE cur.id = wr.id
        OFFSET 0
      ) link ON true
    ),
    gap_bounds AS (
      SELECT
        g.id AS "curId",
        g."gapStart",
        g."gapEnd",
        g."startValue",
        g."endValue",
        LEAST(g."startValue", g."endValue") AS low,
        GREATEST(g."startValue", g."endValue") AS high,
        to_char(g."gapStart"::date + 3, 'YYYY-MM-DD') AS "startCut",
        to_char(g."gapEnd"::date - 3, 'YYYY-MM-DD') AS "endCut"
      FROM gaps g
    ),
    -- A row fills a gap only when its first in-band snapshot is within three
    -- cycles of the gap start and its last is within three of the gap end.
    -- The end days are an equality join against window_snaps, one pass for
    -- every gap. The start is then one (characterId, dateKey) lookup per
    -- candidate: a per-gap scan of the world reads the same days over and over.
    end_days AS MATERIALIZED (
      SELECT
        b."curId",
        b."gapStart",
        b."gapEnd",
        b.low,
        b.high,
        to_char(day::date, 'YYYY-MM-DD') AS "dateKey"
      FROM gap_bounds b
      JOIN LATERAL generate_series(
        GREATEST(b."endCut"::date, b."gapStart"::date + 1),
        b."gapEnd"::date - 1,
        interval '1 day'
      ) AS day ON true
    ),
    end_hits AS MATERIALIZED (
      SELECT DISTINCT
        e."curId",
        e."gapStart",
        e."gapEnd",
        s."characterId" AS "oldId"
      FROM end_days e
      JOIN window_snaps s
        ON s."dateKey" = e."dateKey"
       AND s."characterId" <> e."curId"
       AND s.value >= e.low
       AND s.value <= e.high
    ),
    gap_edge AS MATERIALIZED (
      SELECT h."curId", h."gapStart", h."gapEnd", h."oldId"
      FROM end_hits h
      JOIN gap_bounds b
        ON b."curId" = h."curId"
       AND b."gapStart" = h."gapStart"
       AND b."gapEnd" = h."gapEnd"
      JOIN LATERAL (
        SELECT 1
        FROM "DailyExperience" d
        WHERE d."characterId" = h."oldId"
          AND d.world = ${world}
          AND d."dateKey" > b."gapStart"
          AND d."dateKey" <= b."startCut"
          AND d."dateKey" < b."gapEnd"
          AND d.value >= b.low
          AND d.value <= b.high
        LIMIT 1
      ) start_hit ON true
    ),
    gap_hits AS (
      SELECT
        e."curId",
        e."oldId",
        b."gapStart",
        b."gapEnd",
        b."startValue",
        b."endValue",
        MIN(o."dateKey"::date - b."gapStart"::date)
          + (b."gapEnd"::date - MAX(o."dateKey"::date)) AS slack,
        (ARRAY_AGG(o.value ORDER BY o."dateKey"))[1] AS "firstValue",
        (ARRAY_AGG(o.value - o."xpGained" ORDER BY o."dateKey"))[1] AS "firstBase"
      FROM gap_edge e
      JOIN gap_bounds b
        ON b."curId" = e."curId"
       AND b."gapStart" = e."gapStart"
       AND b."gapEnd" = e."gapEnd"
      JOIN LATERAL (
        SELECT d."dateKey", d.value, d."xpGained"
        FROM "DailyExperience" d
        WHERE d."characterId" = e."oldId"
          AND d.world = ${world}
          AND d."dateKey" > e."gapStart"
          AND d."dateKey" < e."gapEnd"
          AND d.value >= b.low
          AND d.value <= b.high
        OFFSET 0
      ) o ON true
      GROUP BY
        e."curId", e."oldId", b."gapStart", b."gapEnd", b."startValue", b."endValue"
    ),
    by_gap AS (
      -- The rename cron has not joined every renamed character, and a row
      -- created under a new name may not list the old one. The old-name row
      -- still holds the snapshots of the gap: it takes over right after the
      -- gap starts and hands back right before the gap ends, with about the
      -- same total at both ends. Only a row that stopped before the current
      -- one is a candidate.
      SELECT
        h."curId",
        h."oldId",
        h.slack,
        ABS(h."firstValue" - h."firstBase" - h."startValue")
          + ABS(
              CASE
                WHEN tail.value >= LEAST(h."startValue", h."endValue")
                 AND tail.value <= GREATEST(h."startValue", h."endValue")
                THEN tail.value
              END - h."endValue"
            ) AS "xpDiff"
      FROM gap_hits h
      JOIN world_rows wr ON wr.id = h."curId"
      JOIN LATERAL (
        SELECT d.value
        FROM "DailyExperience" d
        WHERE d."characterId" = h."oldId"
          AND d."dateKey" > h."gapStart"
          AND d."dateKey" < h."gapEnd"
        ORDER BY d."dateKey" DESC
        LIMIT 1
      ) tail ON true
      WHERE (
        SELECT MAX(d."dateKey")
        FROM "DailyExperience" d
        WHERE d."characterId" = h."oldId"
      ) < wr.latest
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
    alias AS MATERIALIZED (
      -- Follow chains (A renamed to B, B renamed to C): if the newer row was
      -- itself absorbed, the old row goes to the row that absorbed it.
      SELECT DISTINCT ON (d."oldId")
        d."oldId",
        COALESCE(up."curId", d."curId") AS "curId"
      FROM checked d
      LEFT JOIN checked up ON up."oldId" = d."curId"
      -- An old row claimed by two current rows is left alone.
      WHERE (
        SELECT COUNT(DISTINCT d2."curId")
        FROM checked d2
        WHERE d2."oldId" = d."oldId"
      ) = 1
      ORDER BY d."oldId", (up."curId" IS NOT NULL) DESC, d."curId"
    ),
    snap_rows AS MATERIALIZED (
      -- The current row's own snapshots, already read for the gap search.
      -- An absorbed row's snapshots are not also kept under the old id.
      SELECT
        o."characterId" AS "ownerId",
        false AS absorbed,
        o."dateKey",
        o.value,
        o.level,
        o.world,
        o."observedAt"
      FROM own_rows o
      WHERE NOT EXISTS (
        SELECT 1 FROM alias absorbed WHERE absorbed."oldId" = o."characterId"
      )
      UNION ALL
      -- Absorbed history, attributed to the row that absorbed it.
      SELECT
        a."curId" AS "ownerId",
        true AS absorbed,
        de."dateKey",
        de.value,
        de.level,
        de.world,
        de."observedAt"
      FROM alias a
      JOIN LATERAL (
        SELECT
          d."dateKey",
          d.value,
          d.level,
          d.world,
          d."observedAt"
        FROM "DailyExperience" d
        WHERE d."characterId" = a."oldId"
          AND d."dateKey" >= ${fromKey}
          AND d."dateKey" <= ${toKey}
        OFFSET 0
      ) de ON true
      UNION ALL
      SELECT
        a."curId" AS "ownerId",
        true AS absorbed,
        prev."dateKey",
        prev.value,
        prev.level,
        prev.world,
        prev."observedAt"
      FROM alias a
      JOIN LATERAL (
        SELECT d."dateKey", d.value, d.level, d.world, d."observedAt"
        FROM "DailyExperience" d
        WHERE d."characterId" = a."oldId"
          AND d."dateKey" IS NOT NULL
          AND d."dateKey" < ${fromKey}
        ORDER BY d."dateKey" DESC
        LIMIT 1
      ) prev ON true
    ),
    snaps AS (
      SELECT DISTINCT ON ("ownerId", "dateKey")
        "ownerId", "dateKey", value, level, world
      FROM snap_rows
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
    ),
    -- Sum the gains before looking up the name, so Character is touched once
    -- per gainer rather than once per snapshot.
    ranked AS (
      SELECT
        s."ownerId",
        s.world,
        SUM(s.gain)::bigint AS "experienceGained",
        MAX(s.level) AS level
      FROM series s
      WHERE s.world = ${world}
        AND s."dateKey" > ${fromKey}
        AND s."dateKey" <= ${toKey}
        -- A gain counts only when it starts inside the window: its previous
        -- snapshot is on or after the window start. A gain across a gap that
        -- began before the window holds XP earned before it.
        AND s."prevKey" >= ${fromKey}
        AND ${maxSpan}::int >= 1
      GROUP BY s."ownerId", s.world
      HAVING SUM(s.gain) > 0
    )
    SELECT
      r."ownerId" AS "characterId",
      c.name AS "characterName",
      c.vocation,
      r.world,
      r."experienceGained",
      r.level
    FROM ranked r
    JOIN "Character" c ON c.id = r."ownerId"
    ORDER BY r."experienceGained" DESC, r."ownerId"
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
