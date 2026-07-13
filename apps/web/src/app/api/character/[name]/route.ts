import type { Character, DailyExperience } from "@prisma/client";
import {
  progressionDays,
  progressionStreak,
  tibiaDataEndpoint,
} from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { ExperienceTableValue } from "@/models/character-data.model";
import type { TibiaDataCharacterEndpoint } from "@/models/tibia-data.model";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v4";

const PAGE_SIZE = 30;

function mapExperienceTable(
  experienceTable: DailyExperience[],
): ExperienceTableValue[] {
  return progressionDays(experienceTable);
}

function mapCharacterOutput(
  dbCharacter: Omit<Character, "experience">,
  tibiaData: TibiaDataCharacterEndpoint | null,
  experienceTable: ExperienceTableValue[],
  total: number,
  page: number,
  hasMore: boolean,
  bestDayEver: { xp: number; date: string } | null,
) {
  const td = tibiaData?.character.character;
  return {
    character: {
      name: td?.name ?? dbCharacter.name,
      level: td?.level ?? dbCharacter.level,
      world: td?.world ?? dbCharacter.world,
      vocation: td?.vocation ?? dbCharacter.vocation ?? "",
      sex: td?.sex ?? "",
      streak: dbCharacter.streak,
      isVerified: dbCharacter.verified ?? false,
      verifiedAt: dbCharacter.verifiedAt,
      guild: {
        name: td?.guild?.name ?? "",
        rank: td?.guild?.rank ?? "",
      },
    },
    experienceTable,
    bestDayEver,
    pagination: {
      page,
      pageSize: PAGE_SIZE,
      total,
      hasMore,
    },
  };
}

async function fetchCharacterData(name: string, page: number) {
  // Try exact match first (uses index), fall back to case-insensitive
  let character = await prisma.character.findFirst({ where: { name } });
  if (!character) {
    character = await prisma.character.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
    });
  }

  if (!character) return null;

  const skip = (page - 1) * PAGE_SIZE;

  const [rawRows, total, bestDayRow, tibiaResponse, streakRows] =
    await Promise.all([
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
      }),
      prisma.dailyExperience.findMany({
        where: { characterId: character.id },
        orderBy: { date: "desc" },
        select: { value: true, date: true },
        take: 365,
      }),
    ]);

  // Need ≥ 2 rows on next page (baseline + 1 data) to produce any diffs
  const hasMore = rawRows.length > PAGE_SIZE && total > skip + PAGE_SIZE + 1;
  const experienceTable = mapExperienceTable(
    rawRows.slice(0, PAGE_SIZE + 1).reverse(),
  );
  let characterDataResponse: TibiaDataCharacterEndpoint | null = null;
  if (tibiaResponse.ok) {
    characterDataResponse = await tibiaResponse.json();
  } else {
    console.error(
      `TibiaData API error: ${tibiaResponse.status} for ${character.name}`,
    );
  }
  const bestDayEver = bestDayRow
    ? { xp: Number(bestDayRow.xpGained.toString()), date: bestDayRow.date }
    : null;

  // The domain rule is authoritative; the cached value is only an ingest projection.
  character.streak = progressionStreak(streakRows);

  const { experience: _exp, ...safeCharacter } = character;
  return {
    character: safeCharacter,
    experienceTable,
    characterDataResponse,
    total,
    hasMore,
    bestDayEver,
  };
}

const getCachedCharacterData = unstable_cache(
  fetchCharacterData,
  ["character-page"],
  { revalidate: 300 },
);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const page = Math.max(
    1,
    parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10),
  );

  try {
    const result = await getCachedCharacterData(name, page);

    if (!result) {
      return NextResponse.json(
        { message: "Character not found" },
        { status: 404 },
      );
    }

    const {
      character,
      experienceTable,
      characterDataResponse,
      total,
      hasMore,
      bestDayEver,
    } = result;

    return NextResponse.json(
      mapCharacterOutput(
        character,
        characterDataResponse,
        experienceTable,
        total,
        page,
        hasMore,
        bestDayEver,
      ),
    );
  } catch (error) {
    console.error("Error fetching character:", error);
    return NextResponse.json(
      { error: "Failed to fetch character" },
      { status: 500 },
    );
  }
}
