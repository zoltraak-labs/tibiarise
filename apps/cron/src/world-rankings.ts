import {
  aggregateWorldRanking,
  prisma as defaultPrisma,
  type PrismaClient,
  replaceWorldRanking,
} from "@tibiarise/database";
import {
  closedSnapshotDateKey,
  RANKING_PERIODS,
  type RankingPeriod,
  rankingKeys,
  rankingMaxSpan,
} from "@tibiarise/shared";

/**
 * Precomputes the world rankings (daily, weekly, monthly) the site shows, so
 * a page view reads 100 rows instead of aggregating DailyExperience. Runs
 * right after the seed job, once per server save.
 *
 * One world and period at a time keeps every aggregate small, and each is
 * replaced in its own transaction: a failure leaves the previous ranking in
 * place and the job reports it. The methodology (windows, spanDays rules,
 * ordering) is `aggregateWorldRanking`, the same the site's live fallback uses.
 */
export async function computeWorldRankings(
  options: {
    db?: PrismaClient;
    now?: Date;
    log?: (message: string, error?: unknown) => void;
  } = {},
): Promise<{
  success: boolean;
  stats: { worldsFailed: number };
  worlds: number;
  rankings: number;
  failed: string[];
}> {
  const db = options.db ?? defaultPrisma;
  const log =
    options.log ??
    ((message: string, error?: unknown) => console.error(message, error));
  const closedKey = closedSnapshotDateKey(options.now);

  const [characterWorlds, rankedWorlds] = await Promise.all([
    db.character.findMany({ distinct: ["world"], select: { world: true } }),
    db.dailyExperience.findMany({
      where: { dateKey: closedKey },
      distinct: ["world"],
      select: { world: true },
    }),
  ]);
  const worlds = [
    ...new Set([
      ...characterWorlds.map((row) => row.world),
      ...rankedWorlds.map((row) => row.world),
    ]),
  ]
    .filter((world) => world !== "")
    .sort();

  let rankings = 0;
  const failed: string[] = [];
  for (const world of worlds) {
    // Newest closed cycle with snapshots for the world: a world whose fetch
    // failed keeps showing its last good cycle instead of an empty ranking.
    const [latest] = await db.$queryRaw<{ key: string | null }[]>`
      SELECT MAX("dateKey") AS key FROM "DailyExperience"
      WHERE world = ${world} AND "dateKey" <= ${closedKey}
    `;
    const toKey = latest?.key ?? closedKey;
    for (const period of RANKING_PERIODS as readonly RankingPeriod[]) {
      try {
        const { fromKey } = rankingKeys(period, toKey);
        const { rows, sourceUpdatedAt } = await db.$transaction((tx) =>
          aggregateWorldRanking(
            tx,
            { world, fromKey, toKey, maxSpan: rankingMaxSpan(period) },
            { statementTimeout: "120s" },
          ),
        );
        await replaceWorldRanking(db, {
          world,
          period,
          toKey,
          rows,
          sourceUpdatedAt,
        });
        rankings += 1;
      } catch (error) {
        failed.push(`${world}/${period}`);
        log(`World ranking failed for ${world} (${period})`, error);
      }
    }
  }

  return {
    success: failed.length === 0,
    stats: {
      worldsFailed: new Set(failed.map((key) => key.split("/")[0])).size,
    },
    worlds: worlds.length,
    rankings,
    failed,
  };
}
