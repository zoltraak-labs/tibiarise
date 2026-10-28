"use server";

import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import {
  CHARACTER_IMAGES_TAG,
  characterImageUrl,
} from "@/services/character-images/storage";

async function _getHomeStats() {
  try {
    // 1. Get Top 3 Gainers from Yesterday
    // Fetch the 2 most recent distinct days using max/index to avoid scanning 15M rows.
    const maxDateResult = await prisma.$queryRaw<{ date: string }[]>`
      SELECT MAX(date) as date FROM "DailyExperience";
    `;
    const latestDate = maxDateResult[0]?.date;
    const distinctDays: { day: string }[] = [];

    if (latestDate) {
      const latestDay = latestDate.substring(0, 10);
      distinctDays.push({ day: latestDay });

      // Get the maximum date before the start of the latest day
      const prevDateResult = await prisma.$queryRaw<{ date: string }[]>`
        SELECT MAX(date) as date FROM "DailyExperience" WHERE date < ${latestDay};
      `;
      const prevDate = prevDateResult[0]?.date;
      if (prevDate) {
        distinctDays.push({ day: prevDate.substring(0, 10) });
      }
    }

    let topGainers: any[] = [];

    if (distinctDays.length >= 2) {
      const latestDay = distinctDays[0].day;

      const getNextDay = (dayStr: string) => {
        const date = new Date(`${dayStr}T00:00:00Z`);
        date.setUTCDate(date.getUTCDate() + 1);
        return date.toISOString().substring(0, 10);
      };
      const latestDayNext = getNextDay(latestDay);

      // Use Prisma raw query with parameter substitution for safety
      const result: any[] = await prisma.$queryRaw`
            SELECT 
                c.id,
                c.name as "characterName", 
                de."xpGained" as "value",
                de.level,
                c.vocation as "vocation",
                ci.id as "photoId",
                ci.url as "photoUrl"
            FROM "DailyExperience" de
            JOIN "Character" c ON de."characterId" = c.id
            LEFT JOIN "CharacterImage" ci
                ON ci."characterId" = c.id
                AND ci.kind = 'avatar'
                AND ci.status = 'visible'
            WHERE de.date >= ${latestDay} AND de.date < ${latestDayNext}
            ORDER BY de."xpGained" DESC
            LIMIT 3;
        `;
      topGainers = result;
    }

    // 2. Highest Level
    const topLevelChar = await prisma.character.findFirst({
      orderBy: { level: "desc" },
    });

    // 3. Total Community Characters
    const totalCharacters = await prisma.character.count();

    // 4. Recent Profit/Hunts
    const recentHunts = await prisma.profitEntry.findMany({
      take: 20,
      orderBy: {
        createdAt: "desc",
      },
      where: {
        character: {
          user: {
            showProfitOnHome: true,
          },
        },
      },
      include: {
        character: {
          select: {
            name: true,
            vocation: true,
            level: true,
          },
        },
      },
    });

    const totalProfit = await prisma.profitEntry.aggregate({
      _sum: {
        netProfit: true,
      },
    });

    return {
      topGainers: topGainers.map((g) => ({
        id: g.id,
        characterName: g.characterName,
        value: Number(g.value),
        level: g.level,
        vocation: (g.vocation as string | null) ?? null,
        photoUrl: g.photoId
          ? characterImageUrl({ id: g.photoId, url: g.photoUrl })
          : null,
      })),
      topLevel: topLevelChar
        ? {
            characterName: topLevelChar.name,
            level: topLevelChar.level,
            vocation: topLevelChar.vocation || null,
          }
        : null,
      totalCharacters,
      recentHunts: recentHunts.map((hunt) => ({
        id: hunt.id,
        characterName: hunt.character.name,
        huntName: hunt.huntName?.trim() || null,
        profit: Number(hunt.netProfit),
        timeAgo: hunt.createdAt, // We will handle formatting in the frontend or here
      })),
      totalProfit: Number(totalProfit._sum.netProfit || 0),
      error: false,
    };
  } catch (error) {
    // Rethrow so the failure is not cached as real zeros for 10 minutes.
    console.error("Error fetching home stats:", error);
    throw error;
  }
}

const getCachedHomeStats = unstable_cache(
  async () => {
    return _getHomeStats();
  },
  ["home-stats-daily"],
  {
    revalidate: 600, // Keep cached for 10 minutes
    tags: [CHARACTER_IMAGES_TAG],
  },
);

export async function getHomeStats() {
  try {
    return await getCachedHomeStats();
  } catch {
    return {
      topGainers: [],
      topLevel: null,
      totalCharacters: 0,
      recentHunts: [],
      totalProfit: 0,
      error: true,
    };
  }
}
