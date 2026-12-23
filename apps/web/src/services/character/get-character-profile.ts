import type { DailyExperience } from "@prisma/client";
import type { BadgeId, BadgeTier } from "@tibiarise/shared";
import {
  playedDay,
  progressionDays,
  tibiaDataEndpoint,
} from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { isInactive } from "@/domains/characters/inactivity";
import {
  prepareMappedHuntSessions,
  type StoredPlayerMappings,
} from "@/domains/party-tracking/player-mapping";
import {
  findCharacterIdByFormerName,
  findCharacterIdByName,
} from "@/lib/character-name";
import { prisma } from "@/lib/db";
import { isCharacterIndexable } from "@/lib/indexing";
import { getSeoContractCharacterProfile } from "@/lib/seo-contract-fixtures";
import type {
  AchievementData,
  CharacterProfileData,
  ExperienceTableValue,
  LastActivePeriod,
  LastPartyHunt,
  PersistedAchievement,
} from "@/models/character-data.model";
import type { TibiaDataCharacterEndpoint } from "@/models/tibia-data.model";
import { characterImageUrl } from "@/services/character-images/storage";
import { characterTag } from "./character-cache";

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
      party: {
        select: {
          name: true,
          slug: true,
          members: {
            select: {
              characterId: true,
              character: { select: { name: true, formerNames: true } },
            },
          },
        },
      },
    },
  });
  if (!session?.party.slug) return null;

  const players =
    prepareMappedHuntSessions(
      [
        {
          rawSessionData: session.rawSessionData ?? null,
          playerMappings:
            (session.playerMappings as StoredPlayerMappings | null) ?? null,
        },
      ],
      session.party.members.map((member) => ({
        characterId: member.characterId,
        name: member.character.name,
        formerNames: member.character.formerNames,
      })),
    ).sessions[0]?.players ?? null;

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
 * Achievements the cron saved for this character. Caçador de Ouro only counts
 * when the owner shares profit, so it is dropped from the list otherwise.
 */
async function fetchAchievements(
  characterId: string,
  userId: string | null,
  world: string,
  trackedDays: number,
  featured: string[],
): Promise<AchievementData> {
  const [owner, rows, worldRow] = await Promise.all([
    userId
      ? prisma.user.findUnique({
          where: { id: userId },
          select: { showProfitOnHome: true, profileFrame: true },
        })
      : Promise.resolve(null),
    prisma.characterAchievement.findMany({ where: { characterId } }),
    prisma.world.findUnique({
      where: { name: world },
      select: { family: true },
    }),
  ]);
  const profitHidden = !owner?.showProfitOnHome;

  const items = rows
    .filter((row) => !(profitHidden && row.badgeId === "cacador_de_ouro"))
    .map((row): PersistedAchievement => {
      const meta = (row.meta ?? {}) as {
        lock?: string | null;
        missing?: number;
        currentPercentile?: number | null;
        widened?: { band?: number; anyVocation?: boolean } | null;
      };
      return {
        id: row.badgeId as BadgeId,
        tier: row.tier as BadgeTier,
        bestValue: Number(row.bestValue),
        bestAt: row.bestAt?.toISOString() ?? null,
        percentile: row.percentile,
        cohortSize: row.cohortSize,
        currentPercentile: meta.currentPercentile ?? null,
        lock:
          meta.lock === "small_cohort" || meta.lock === "need_hunts"
            ? meta.lock
            : null,
        missing: meta.missing ?? null,
        widened:
          typeof meta.widened?.band === "number"
            ? {
                band: meta.widened.band,
                anyVocation: meta.widened.anyVocation === true,
              }
            : null,
      };
    });
  return {
    items,
    trackedDays,
    pvpFamily: worldRow?.family === "hardcore" ? "hardcore" : "regular",
    profitHidden,
    frameChoice: owner?.profileFrame ? (owner.profileFrame as BadgeTier) : null,
    featured: featured.filter(
      (id) => !(profitHidden && id === "cacador_de_ouro"),
    ) as BadgeId[],
  };
}

/** The last days this character gained XP, for profiles with an empty month. */
async function fetchLastActive(
  characterId: string,
): Promise<LastActivePeriod | null> {
  const last = await prisma.dailyExperience.findFirst({
    where: { characterId, xpGained: { gt: 0 }, dateKey: { not: null } },
    orderBy: { dateKey: "desc" },
    select: { dateKey: true },
  });
  if (!last?.dateKey) return null;
  const rows = await prisma.dailyExperience.findMany({
    where: { characterId, dateKey: { lte: last.dateKey } },
    orderBy: { dateKey: "desc" },
    take: PAGE_SIZE,
    select: { dateKey: true, xpGained: true },
  });
  const active = rows.filter((row) => row.dateKey && row.xpGained > 0);
  const first = active[active.length - 1]?.dateKey ?? last.dateKey;
  return {
    from: playedDay(first),
    to: playedDay(last.dateKey),
    xp: active.reduce((sum, row) => sum + Number(row.xpGained), 0),
    activeDays: active.length,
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
    const insensitiveId = await findCharacterIdByName(prisma, name);
    if (insensitiveId) {
      character = await prisma.character.findUnique({
        where: { id: insensitiveId },
      });
    }
  }
  if (!character) {
    // An old name: the page redirects to the current one.
    const formerId = await findCharacterIdByFormerName(prisma, name);
    if (formerId) {
      character = await prisma.character.findUnique({
        where: { id: formerId },
      });
    }
  }
  if (!character) return null;

  const skip = (page - 1) * PAGE_SIZE;
  const [
    rawRows,
    total,
    bestDayRow,
    tibiaResponse,
    imageRows,
    lastPartyHunt,
    achievements,
  ] = await Promise.all([
    prisma.dailyExperience.findMany({
      where: { characterId: character.id },
      orderBy: { date: "desc" },
      skip,
      take: PAGE_SIZE + 1,
    }),
    prisma.dailyExperience.count({ where: { characterId: character.id } }),
    // A gain spanning missing snapshots is several days of hunting, not a
    // best day.
    prisma.dailyExperience.findFirst({
      where: { characterId: character.id, xpGained: { gt: 0 }, spanDays: 1 },
      orderBy: { xpGained: "desc" },
      select: { xpGained: true, date: true, dateKey: true },
    }),
    fetch(tibiaDataEndpoint.character(character.name, TIBIA_DATA_API_URL), {
      // Matches the page's daily revalidate: the shortest revalidate in a
      // render sets the page's, so 300 here regenerated it every 5 minutes.
      next: { revalidate: 86400 },
    }).catch(() => null),
    prisma.characterImage.findMany({
      where: { characterId: character.id, status: "visible" },
      select: { id: true, kind: true, url: true },
    }),
    page === 1
      ? fetchLastPartyHunt(character.id).catch(() => null)
      : Promise.resolve(null),
    fetchAchievements(
      character.id,
      character.userId,
      character.world,
      character.trackedDays,
      character.featuredAchievements,
    ).catch(() => undefined),
  ]);

  const days = mapExperienceTable(rawRows.slice(0, PAGE_SIZE + 1).reverse());
  // The open cycle is still growing. Keeping it out of the table stops a
  // half day from dragging averages, best days and "yesterday" figures down.
  const experienceTable = days.filter((day) => !day.provisional);
  const currentCycle = days.find((day) => day.provisional) ?? null;
  const lastActive =
    page === 1 && isInactive({ experienceTable, currentCycle })
      ? await fetchLastActive(character.id).catch(() => null)
      : null;
  let tibiaData: TibiaDataCharacterEndpoint | null = null;
  if (tibiaResponse?.ok) tibiaData = await tibiaResponse.json();
  const live = tibiaData?.character.character;
  const hasMore = rawRows.length > PAGE_SIZE && total > skip + PAGE_SIZE + 1;
  const bestDayEver = bestDayRow
    ? {
        xp: Number(bestDayRow.xpGained),
        date: bestDayRow.dateKey
          ? playedDay(bestDayRow.dateKey)
          : bestDayRow.date.slice(0, 10),
      }
    : null;
  const verified = character.verified ?? false;

  return {
    character: {
      name: live?.name ?? character.name,
      level: live?.level ?? character.level,
      world: live?.world ?? character.world,
      vocation: live?.vocation ?? character.vocation ?? "",
      sex: live?.sex ?? "",
      // The cron keeps this in step with the snapshots (see planSnapshot), so
      // every page shows the same streak.
      streak: character.streak,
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
    currentCycle,
    bestDayEver,
    lastActive,
    lastPartyHunt,
    achievements,
    pagination: { page, pageSize: PAGE_SIZE, total, hasMore },
    indexEligible:
      experienceTable.length > 0 &&
      isCharacterIndexable({
        trackedDays: character.trackedDays,
        updatedAt: character.updatedAt,
      }),
  };
}

/**
 * Cached per character: the tag is `character:<name>`, so an upload or a
 * verification expires that one profile instead of all of them. The cache is
 * built per call because `unstable_cache` tags are fixed when it is created.
 */
export function getCharacterProfile(
  name: string,
  page = 1,
): Promise<CharacterProfileData | null> {
  return unstable_cache(fetchCharacterProfile, ["character-profile"], {
    revalidate: 86400,
    tags: [characterTag(name)],
  })(name, page);
}
