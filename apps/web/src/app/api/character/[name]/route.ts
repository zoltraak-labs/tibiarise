import { prisma } from "@/lib/db";
import { TibiaDataCharacterEndpoint } from "@/models/tibia-data.model";
import { ExperienceTableValue } from "@/models/character-data.model";
import { Character, DailyExperience } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v4";

const PAGE_SIZE = 30;

function mapExperienceTable(experienceTable: DailyExperience[]): ExperienceTableValue[] {
  return experienceTable
    .map((day, index) => {
      if (index !== 0) {
        return {
          experience:
            Number(day.value.toString()) -
            Number(experienceTable[index - 1].value!.toString()),
          totalExperience: Number(day.value.toString()),
          date: day.date,
          level: day.level,
        };
      }
      return undefined;
    })
    .filter((day): day is ExperienceTableValue => day !== undefined)
    .reverse();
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

function calculateDynamicStreak(experiences: { value: bigint; date: string }[]): number {
  if (experiences.length === 0) return 0;
  
  let streak = 0;
  const sorted = [...experiences].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  for (let i = 0; i < sorted.length - 1; i++) {
    const todayRec = sorted[i];
    const prevRec = sorted[i + 1];
    
    const todayVal = BigInt(todayRec.value.toString());
    const prevVal = BigInt(prevRec.value.toString());
    const xpGained = todayVal - prevVal;
    
    const diffTime = new Date(todayRec.date).getTime() - new Date(prevRec.date).getTime();
    const diffDays = diffTime / (1000 * 60 * 60 * 24);
    
    if (xpGained > BigInt(0)) {
      if (diffDays <= 2.2) {
        streak++;
      } else {
        break;
      }
    } else {
      if (i === 0) {
        continue;
      }
      break;
    }
  }
  return streak;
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

  const [rawRows, total, bestDayRow, tibiaResponse, streakRows] = await Promise.all([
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
    fetch(
      `${TIBIA_DATA_API_URL}/character/${encodeURIComponent(character.name)}`,
      { next: { revalidate: 300 } },
    ),
    prisma.dailyExperience.findMany({
      where: { characterId: character.id },
      orderBy: { date: "desc" },
      select: { value: true, date: true },
      take: 365,
    }),
  ]);

  // Need ≥ 2 rows on next page (baseline + 1 data) to produce any diffs
  const hasMore = rawRows.length > PAGE_SIZE && total > skip + PAGE_SIZE + 1;
  const experienceTable = mapExperienceTable(rawRows.slice(0, PAGE_SIZE + 1).reverse());
  let characterDataResponse: TibiaDataCharacterEndpoint | null = null;
  if (tibiaResponse.ok) {
    characterDataResponse = await tibiaResponse.json();
  } else {
    console.error(`TibiaData API error: ${tibiaResponse.status} for ${character.name}`);
  }
  const bestDayEver = bestDayRow
    ? { xp: Number(bestDayRow.xpGained.toString()), date: bestDayRow.date }
    : null;

  // Calculate dynamic streak and use whichever is higher (dynamic vs db cached)
  const dynamicStreak = calculateDynamicStreak(streakRows);
  const finalStreak = Math.max(character.streak, dynamicStreak);
  character.streak = finalStreak;

  const { experience: _exp, ...safeCharacter } = character;
  return { character: safeCharacter, experienceTable, characterDataResponse, total, hasMore, bestDayEver };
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
  const page = Math.max(1, parseInt(request.nextUrl.searchParams.get("page") ?? "1"));

  try {
    const result = await getCachedCharacterData(name, page);

    if (!result) {
      return NextResponse.json({ message: "Character not found" }, { status: 404 });
    }

    const { character, experienceTable, characterDataResponse, total, hasMore, bestDayEver } = result;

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
