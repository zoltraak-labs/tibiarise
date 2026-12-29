import {
  type RankingPeriod as SharedRankingPeriod,
  rankingKeys as sharedRankingKeys,
  rankingWindow as sharedRankingWindow,
} from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { getSeoContractWorldRanking } from "@/lib/seo-contract-fixtures";
import {
  ALL_WORLDS,
  ByWorldFilter,
  type ExperienceByWorld,
} from "@/models/experience-by-world.model";
import { loadAllWorldsRanking, loadWorldRanking } from "./load-world-ranking";

export const RANKING_PERIODS = [
  ByWorldFilter.DAY,
  ByWorldFilter.WEEK,
  ByWorldFilter.MONTH,
] as const;
export type RankingPeriod = (typeof RANKING_PERIODS)[number];

export function isRankingPeriod(value: string): value is RankingPeriod {
  return RANKING_PERIODS.includes(value as RankingPeriod);
}

/** See `rankingKeys` in @tibiarise/shared. */
export function rankingKeys(period: RankingPeriod, toKey: string) {
  return sharedRankingKeys(period as SharedRankingPeriod, toKey);
}

/** See `rankingWindow` in @tibiarise/shared. */
export function rankingWindow(period: RankingPeriod, toKey: string) {
  return sharedRankingWindow(period as SharedRankingPeriod, toKey);
}

// No tags: rankings change at most once per server save, so they expire on
// time instead of with every photo upload or verification.
const cachedRanking = unstable_cache(
  (world: string, period: RankingPeriod) =>
    world === ALL_WORLDS
      ? loadAllWorldsRanking(period as unknown as SharedRankingPeriod)
      : loadWorldRanking(world, period as unknown as SharedRankingPeriod),
  ["world-ranking-v2"],
  {
    revalidate: 600,
  },
);

export async function getWorldRanking(
  world: string,
  period: RankingPeriod,
): Promise<ExperienceByWorld | null> {
  const fixture = getSeoContractWorldRanking(world, period);
  if (fixture !== undefined) return fixture as ExperienceByWorld | null;
  return cachedRanking(world, period);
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
