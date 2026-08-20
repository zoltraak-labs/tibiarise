import type { DailyExperience } from "@prisma/client";
import {
  progressionDays,
  progressionStreak,
  tibiaDataEndpoint,
  vocationFamilyMembers,
} from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { getSeoContractCharacterProfile } from "@/lib/seo-contract-fixtures";
import type {
  CharacterProfileData,
  ExperienceTableValue,
} from "@/models/character-data.model";
import type { TibiaDataCharacterEndpoint } from "@/models/tibia-data.model";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v4";
const PAGE_SIZE = 30;

function mapExperienceTable(rows: DailyExperience[]): ExperienceTableValue[] {
  return progressionDays(rows);
}

async function fetchCharacterProfile(
  name: string,
  page = 1,
): Promise<CharacterProfileData | null> {
  const fixture = getSeoContractCharacterProfile(name);
  if (fixture !== undefined) return fixture;

  let character = await prisma.character.findFirst({ where: { name } });
  if (!character) {
    character = await prisma.character.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
    });
  }
  if (!character) return null;

  const skip = (page - 1) * PAGE_SIZE;

  // Rank inside the character's own vocation line on its own world. Promotions
  // count together, and a character with no vocation is not ranked at all.
  const familyMembers = [...vocationFamilyMembers(character.vocation)];
  const rankScope =
    familyMembers.length > 0
      ? { world: character.world, vocation: { in: familyMembers } }
      : null;

  const [
    rawRows,
    total,
    bestDayRow,
    tibiaResponse,
    streakRows,
    ahead,
    rankTotal,
  ] = await Promise.all([
    prisma.dailyExperience.findMany({
      where: { characterId: character.id },
      orderBy: { date: "desc" },
      skip,
      take: PAGE_SIZE + 1,
    }),
    prisma.dailyExperience.count({ where: { characterId: character.id } }),
    prisma.dailyExperience.findFirst({
      where: { characterId: character.id, xpGained: { gt: 0 } },
      orderBy: { xpGained: "desc" },
      select: { xpGained: true, date: true },
    }),
    fetch(tibiaDataEndpoint.character(character.name, TIBIA_DATA_API_URL), {
      next: { revalidate: 300 },
    }).catch(() => null),
    prisma.dailyExperience.findMany({
      where: { characterId: character.id },
      orderBy: { date: "desc" },
      select: { value: true, date: true },
      take: 365,
    }),
    rankScope
      ? prisma.character.count({
          where: { ...rankScope, experience: { gt: character.experience } },
        })
      : Promise.resolve(null),
    rankScope
      ? prisma.character.count({ where: rankScope })
      : Promise.resolve(null),
  ]);

  const experienceTable = mapExperienceTable(
    rawRows.slice(0, PAGE_SIZE + 1).reverse(),
  );
  let tibiaData: TibiaDataCharacterEndpoint | null = null;
  if (tibiaResponse?.ok) tibiaData = await tibiaResponse.json();
  const live = tibiaData?.character.character;
  const hasMore = rawRows.length > PAGE_SIZE && total > skip + PAGE_SIZE + 1;
  const bestDayEver = bestDayRow
    ? { xp: Number(bestDayRow.xpGained), date: bestDayRow.date }
    : null;
  const verified = character.verified ?? false;
  const vocationRank =
    ahead !== null && rankTotal !== null && rankTotal > 0
      ? { rank: ahead + 1, total: rankTotal }
      : null;

  return {
    character: {
      name: live?.name ?? character.name,
      level: live?.level ?? character.level,
      world: live?.world ?? character.world,
      vocation: live?.vocation ?? character.vocation ?? "",
      sex: live?.sex ?? "",
      streak: progressionStreak(streakRows),
      isVerified: verified,
      verifiedAt: character.verifiedAt?.toISOString() ?? null,
      guild: {
        name: live?.guild?.name ?? "",
        rank: live?.guild?.rank ?? "",
      },
      vocationRank,
    },
    experienceTable,
    bestDayEver,
    pagination: { page, pageSize: PAGE_SIZE, total, hasMore },
    indexEligible: verified && total > 1 && experienceTable.length > 0,
  };
}

export const getCharacterProfile = unstable_cache(
  fetchCharacterProfile,
  ["character-profile"],
  { revalidate: 300 },
);
