"use server";

import { closedSnapshotDateKey } from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { characterImageUrl } from "@/services/character-images/storage";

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

    // The queries are independent: run them together instead of one by one.
    // Exact numbers stay exact; the whole result is cached for 10 minutes.
    const topGainersQuery = async (): Promise<any[]> => {
      if (!latestKey) return [];
      return prisma.$queryRaw`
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
    };

    const [
      topGainers,
      // Served by the Character(level DESC) index.
      topLevelChar,
      totalCharacters,
      recentHunts,
      totalProfit,
    ] = await Promise.all([
      topGainersQuery(),
      prisma.character.findFirst({ orderBy: { level: "desc" } }),
      prisma.character.count(),
      prisma.profitEntry.findMany({
        take: 20,
        orderBy: { createdAt: "desc" },
        where: { character: { user: { showProfitOnHome: true } } },
        include: {
          character: { select: { name: true, vocation: true, level: true } },
        },
      }),
      prisma.profitEntry.aggregate({ _sum: { netProfit: true } }),
    ]);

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
    // Changes at most once per server save, so it expires on time and is
    // not tied to photo uploads or verifications.
    revalidate: 600,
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
