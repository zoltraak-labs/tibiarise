import {
  addDays,
  closedSnapshotDateKey,
  serverSaveAt,
} from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { getSeoContractWorldRanking } from "@/lib/seo-contract-fixtures";
import {
  ByWorldFilter,
  type ExperienceByWorld,
  type PlayerExperienceByWorld,
} from "@/models/experience-by-world.model";
import {
  CHARACTER_IMAGES_TAG,
  characterImageUrl,
} from "@/services/character-images/storage";

export const RANKING_PERIODS = [
  ByWorldFilter.DAY,
  ByWorldFilter.WEEK,
  ByWorldFilter.MONTH,
] as const;
export type RankingPeriod = (typeof RANKING_PERIODS)[number];

export function isRankingPeriod(value: string): value is RankingPeriod {
  return RANKING_PERIODS.includes(value as RankingPeriod);
}

/**
 * Snapshot keys a period covers: (fromKey, toKey]. Each key is one closed
 * server-save cycle, so "daily" is exactly one cycle and "weekly" seven.
 */
export function rankingKeys(period: RankingPeriod, toKey: string) {
  let fromKey = addDays(toKey, -1);
  if (period === "weekly") fromKey = addDays(toKey, -7);
  if (period === "monthly") {
    const date = new Date(`${toKey}T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() - 1);
    fromKey = date.toISOString().slice(0, 10);
  }
  return { fromKey, toKey };
}

/**
 * The window as instants, for display: from the server save that opened the
 * first cycle to the one that closed the last.
 */
export function rankingWindow(period: RankingPeriod, toKey: string) {
  const { fromKey } = rankingKeys(period, toKey);
  return { startDate: serverSaveAt(fromKey), endDate: serverSaveAt(toKey) };
}

type RawRow = {
  characterId: string;
  characterName: string;
  vocation: string | null;
  world: string;
  experienceGained: bigint;
  level: number;
  photoId: string | null;
  photoUrl: string | null;
};

/**
 * Newest closed cycle that has snapshots for the world. Usually the latest
 * server save, but a world whose fetch failed keeps showing its last good
 * cycle instead of an empty ranking.
 */
async function latestClosedKey(world: string): Promise<string | null> {
  const [row] = await prisma.$queryRaw<{ key: string | null }[]>`
    SELECT MAX("dateKey") AS key FROM "DailyExperience"
    WHERE world = ${world} AND "dateKey" <= ${closedSnapshotDateKey()}
  `;
  return row?.key ?? null;
}

async function queryRanking(
  world: string,
  period: RankingPeriod,
  toKey: string,
): Promise<ExperienceByWorld> {
  const { fromKey } = rankingKeys(period, toKey);
  const { startDate, endDate } = rankingWindow(period, toKey);
  // A daily ranking only counts gains measured over exactly one cycle. A row
  // that spans a gap would put several days of hunting into one.
  const maxSpan = period === "daily" ? 1 : 366;
  const { rows, updatedAt } = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL statement_timeout = '15s'`;
    const rows = await tx.$queryRaw<RawRow[]>`
      SELECT
        de."characterId",
        c.name AS "characterName",
        c.vocation,
        de.world,
        SUM(de."xpGained")::bigint AS "experienceGained",
        MAX(de.level) AS level,
        ci.id AS "photoId",
        ci.url AS "photoUrl"
      FROM "DailyExperience" de
      JOIN "Character" c ON c.id = de."characterId"
      LEFT JOIN "CharacterImage" ci
        ON ci."characterId" = c.id
        AND ci.kind = 'avatar'
        AND ci.status = 'visible'
      WHERE de.world = ${world}
        AND de."dateKey" > ${fromKey}
        AND de."dateKey" <= ${toKey}
        AND de."spanDays" <= ${maxSpan}
      GROUP BY de."characterId", c.name, c.vocation, de.world, ci.id, ci.url
      HAVING SUM(de."xpGained") > 0
      ORDER BY "experienceGained" DESC
      LIMIT 100
    `;
    const latest = await tx.dailyExperience.findFirst({
      where: { world, dateKey: { gt: fromKey, lte: toKey } },
      orderBy: { updatedAt: "desc" },
      select: { updatedAt: true },
    });
    return { rows, updatedAt: latest?.updatedAt ?? null };
  });

  const hours = (endDate.getTime() - startDate.getTime()) / 3_600_000;
  const topGainers: PlayerExperienceByWorld[] = rows.map((row) => {
    const experienceGained = Number(row.experienceGained);
    return {
      characterId: row.characterId,
      characterName: row.characterName,
      level: row.level,
      vocation: row.vocation ?? "",
      world: row.world,
      experienceGained,
      // Averaged over the whole window, not over hours actually hunted.
      experiencePerHour: Math.round(experienceGained / hours),
      percentageGain: 0,
      photoUrl: row.photoId
        ? characterImageUrl({ id: row.photoId, url: row.photoUrl })
        : null,
    };
  });

  return {
    world,
    period: {
      type: period,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    },
    topGainers,
    updatedAt: updatedAt?.toISOString() ?? null,
  };
}

const cachedRanking = unstable_cache(queryRanking, ["world-ranking"], {
  revalidate: 600,
  tags: [CHARACTER_IMAGES_TAG],
});

export async function getWorldRanking(
  world: string,
  period: RankingPeriod,
): Promise<ExperienceByWorld | null> {
  const fixture = getSeoContractWorldRanking(world, period);
  if (fixture !== undefined) return fixture as ExperienceByWorld | null;
  const toKey = (await latestClosedKey(world)) ?? closedSnapshotDateKey();
  // The key is part of the cache key, so a new server save starts a fresh
  // entry instead of waiting for the old one to expire.
  return cachedRanking(world, period, toKey);
}

const cachedDefaultWorld = unstable_cache(
  async (): Promise<string | null> => {
    const [top] = await prisma.character.groupBy({
      by: ["world"],
      _count: { _all: true },
      orderBy: { _count: { world: "desc" } },
      take: 1,
    });
    return top?.world ?? null;
  },
  ["default-ranking-world"],
  { revalidate: 3600 },
);

/** World shown when the URL does not pick one: the one with most tracked characters. */
export async function getDefaultRankingWorld(): Promise<string | null> {
  return cachedDefaultWorld();
}
