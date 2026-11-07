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
  const rows = await tx.$queryRaw<WorldRankingAggregateRow[]>`
    SELECT
      de."characterId",
      c.name AS "characterName",
      c.vocation,
      de.world,
      SUM(de."xpGained")::bigint AS "experienceGained",
      MAX(de.level) AS level
    FROM "DailyExperience" de
    JOIN "Character" c ON c.id = de."characterId"
    WHERE de.world = ${world}
      AND de."dateKey" > ${fromKey}
      AND de."dateKey" <= ${toKey}
      AND de."spanDays" <= ${maxSpan}
    GROUP BY de."characterId", c.name, c.vocation, de.world
    HAVING SUM(de."xpGained") > 0
    ORDER BY "experienceGained" DESC, de."characterId"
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
