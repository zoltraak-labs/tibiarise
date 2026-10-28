import type { DailyExperience } from "@prisma/client";
import {
  progressionDays,
  progressionStreak,
  tibiaDataEndpoint,
} from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { prepareMappedHuntSessions } from "@/domains/party-tracking/player-mapping";
import { prisma } from "@/lib/db";
import { getSeoContractCharacterProfile } from "@/lib/seo-contract-fixtures";
import type {
  AchievementStats,
  CharacterProfileData,
  ExperienceTableValue,
  LastPartyHunt,
} from "@/models/character-data.model";
import type { TibiaDataCharacterEndpoint } from "@/models/tibia-data.model";
import { characterImageUrl } from "@/services/character-images/storage";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v4";
const PAGE_SIZE = 30;

type ImageRow = { id: string; kind: "avatar" | "banner"; url: string | null };

function imageOf(rows: ImageRow[], kind: "avatar" | "banner") {
  const row = rows.find((image) => image.kind === kind);
  return row ? { id: row.id, url: characterImageUrl(row) } : null;
}

/**
 * Latest hunt of a public, active party this character belongs to. Private
 * parties stay private: their sessions never reach the character page. Public
 * parties already publish these numbers on their own page.
 */
async function fetchLastPartyHunt(
  characterId: string,
): Promise<LastPartyHunt | null> {
  const session = await prisma.huntSession.findFirst({
    where: {
      party: {
        isPublic: true,
        isActive: true,
        slug: { not: null },
        members: { some: { characterId } },
      },
    },
    orderBy: { huntDate: "desc" },
    select: {
      huntName: true,
      huntDate: true,
      duration: true,
      loot: true,
      supplies: true,
      balance: true,
      rawSessionData: true,
      playerMappings: true,
      party: { select: { name: true, slug: true } },
    },
  });
  if (!session?.party.slug) return null;

  const players =
    prepareMappedHuntSessions([
      {
        rawSessionData: session.rawSessionData ?? null,
        playerMappings:
          (session.playerMappings as Record<string, string> | null) ?? null,
      },
    ]).sessions[0]?.players ?? null;

  return {
    huntName: session.huntName,
    huntDate: session.huntDate.toISOString(),
    duration: session.duration,
    loot: Number(session.loot),
    supplies: Number(session.supplies),
    balance: Number(session.balance),
    participants: players?.length ? players.length : null,
    party: { name: session.party.name, slug: session.party.slug },
  };
}

/**
 * Counters behind the Caçador de Ouro and Força do Grupo achievements.
 * Profit only counts when the owner already shares it on the home page.
 */
async function fetchAchievementStats(
  characterId: string,
  userId: string | null,
): Promise<AchievementStats> {
  const [owner, profit, partySessions] = await Promise.all([
    userId
      ? prisma.user.findUnique({
          where: { id: userId },
          select: { showProfitOnHome: true },
        })
      : Promise.resolve(null),
    prisma.profitEntry.aggregate({
      where: { characterId },
      _sum: { netProfit: true },
    }),
    prisma.huntSession.count({
      where: { party: { members: { some: { characterId } } } },
    }),
  ]);

  return {
    profitTotal: owner?.showProfitOnHome
      ? Number(profit._sum.netProfit ?? 0)
      : null,
    partySessions,
  };
}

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
  const [
    rawRows,
    total,
    bestDayRow,
    tibiaResponse,
    streakRows,
    imageRows,
    lastPartyHunt,
    achievementStats,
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
    prisma.characterImage.findMany({
      where: { characterId: character.id, status: "visible" },
      select: { id: true, kind: true, url: true },
    }),
    page === 1
      ? fetchLastPartyHunt(character.id).catch(() => null)
      : Promise.resolve(null),
    fetchAchievementStats(character.id, character.userId).catch(() => ({
      profitTotal: null,
      partySessions: 0,
    })),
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
      images: {
        avatarUrl: imageOf(imageRows, "avatar")?.url ?? null,
        bannerUrl: imageOf(imageRows, "banner")?.url ?? null,
        avatarId: imageOf(imageRows, "avatar")?.id ?? null,
        bannerId: imageOf(imageRows, "banner")?.id ?? null,
      },
    },
    experienceTable,
    bestDayEver,
    lastPartyHunt,
    achievementStats,
    pagination: { page, pageSize: PAGE_SIZE, total, hasMore },
    indexEligible: verified && total > 1 && experienceTable.length > 0,
  };
}

export const CHARACTER_PROFILE_TAG = "character-profile";

export const getCharacterProfile = unstable_cache(
  fetchCharacterProfile,
  ["character-profile"],
  { revalidate: 300, tags: [CHARACTER_PROFILE_TAG] },
);
