"use server";

import { closedSnapshotDateKey } from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import {
  CHARACTER_IMAGES_TAG,
  characterImageUrl,
} from "@/services/character-images/storage";

async function _getHomeStats() {
  try {
    // 1. Top 3 gainers of the newest closed server-save cycle. Open cycles
    // are still filling up, so they would rank only the worlds the cron has
    // already visited. Both queries read the (dateKey, xpGained) index.
    const [latest] = await prisma.$queryRaw<{ key: string | null }[]>`
      SELECT MAX("dateKey") AS key FROM "DailyExperience"
      WHERE "dateKey" <= ${closedSnapshotDateKey()}
    `;
    const latestKey = latest?.key ?? null;

    let topGainers: any[] = [];

    if (latestKey) {
      const result: any[] = await prisma.$queryRaw`
            WITH top_candidates AS (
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
              WHERE de."dateKey" = ${latestKey}
                AND de."spanDays" = 1
                AND de."xpGained" > 0
              ORDER BY de."xpGained" DESC
              LIMIT 30
            ),
            deduped AS (
              SELECT DISTINCT ON (lower("characterName"))
                  id,
                  "characterName",
                  "value",
                  level,
                  "vocation",
                  "photoId",
                  "photoUrl"
              FROM top_candidates
              ORDER BY lower("characterName"), "value" DESC
            )
            SELECT * FROM deduped
            ORDER BY "value" DESC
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
