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

function serverSave(date: Date): Date {
  const boundary = new Date(date);
  boundary.setUTCHours(8, 0, 0, 0);
  if (date < boundary) boundary.setUTCDate(boundary.getUTCDate() - 1);
  return boundary;
}

export function rankingWindow(period: RankingPeriod, now = new Date()) {
  const endDate = serverSave(now);
  const startDate = new Date(endDate);
  if (period === "daily") startDate.setUTCDate(startDate.getUTCDate() - 1);
  if (period === "weekly") startDate.setUTCDate(startDate.getUTCDate() - 7);
  if (period === "monthly") startDate.setUTCMonth(startDate.getUTCMonth() - 1);
  return { startDate, endDate };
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

async function queryRanking(
  world: string,
  period: RankingPeriod,
  startDateISO: string,
  endDateISO: string,
): Promise<ExperienceByWorld> {
  const startDate = new Date(startDateISO);
  const endDate = new Date(endDateISO);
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
        AND de."createdAt" >= ${startDate}
        AND de."createdAt" <= ${endDate}
        AND de."xpGained" > 0
      GROUP BY de."characterId", c.name, c.vocation, de.world, ci.id, ci.url
      ORDER BY "experienceGained" DESC
      LIMIT 100
    `;
    const latest = await tx.dailyExperience.findFirst({
      where: { world, createdAt: { gte: startDate, lte: endDate } },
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
      experiencePerHour: Math.round(experienceGained / hours),
      percentageGain: 0,
      photoUrl: row.photoId
        ? characterImageUrl({ id: row.photoId, url: row.photoUrl })
        : null,
    };
  });

  return {
    world,
    period: { type: period, startDate: startDateISO, endDate: endDateISO },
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
  const { startDate, endDate } = rankingWindow(period);
  return cachedRanking(
    world,
    period,
    startDate.toISOString(),
    endDate.toISOString(),
  );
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
