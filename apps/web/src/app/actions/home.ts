"use server";

import { closedSnapshotDateKey } from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { characterImageUrl } from "@/services/character-images/storage";

const ALL_WORLDS = "all";

/** TibiaData pvp_type values in the order the home filter lists them. */
const PVP_TYPE_ORDER = [
  "Open PvP",
  "Optional PvP",
  "Hardcore PvP",
  "Retro Open PvP",
  "Retro Hardcore PvP",
];

function pvpTypeRank(pvpType: string): number {
  const index = PVP_TYPE_ORDER.indexOf(pvpType);
  return index === -1 ? PVP_TYPE_ORDER.length : index;
}

export interface TopGainer {
  id: string;
  characterName: string;
  value: number;
  level: number;
  vocation: string | null;
  photoUrl: string | null;
}

export interface PvpTypeGainers {
  pvpType: string;
  gainers: TopGainer[];
}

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
    // One top 3 for all worlds plus one per PvP type, so the card can filter
    // without another request. Each lateral reads the (dateKey, xpGained)
    // index and stops after 30 rows of its group.
    const topGainersQuery = async (): Promise<any[]> => {
      if (!latestKey) return [];
      return prisma.$queryRaw`
            WITH groups AS (
              SELECT ${ALL_WORLDS}::text AS "pvpType"
              UNION ALL
              SELECT DISTINCT "pvpType" FROM "World"
            )
            SELECT g."pvpType" AS "group", top.*
            FROM groups g
            CROSS JOIN LATERAL (
              SELECT * FROM (
                SELECT DISTINCT ON (lower(c.name))
                    c.id,
                    c.name AS "characterName",
                    de."xpGained" AS "value",
                    de.level,
                    c.vocation AS "vocation",
                    ci.id AS "photoId",
                    ci.url AS "photoUrl"
                FROM (
                  SELECT d."characterId", d."xpGained", d.level
                  FROM "DailyExperience" d
                  WHERE d."dateKey" = ${latestKey}
                    AND d."spanDays" = 1
                    AND d."xpGained" > 0
                    AND (
                      g."pvpType" = ${ALL_WORLDS}
                      OR d.world IN (
                        SELECT w.name FROM "World" w
                        WHERE w."pvpType" = g."pvpType"
                      )
                    )
                  ORDER BY d."xpGained" DESC
                  LIMIT 30
                ) de
                JOIN "Character" c ON de."characterId" = c.id
                LEFT JOIN "CharacterImage" ci
                    ON ci."characterId" = c.id
                    AND ci.kind = 'avatar'
                    AND ci.status = 'visible'
                ORDER BY lower(c.name), de."xpGained" DESC
              ) deduped
              ORDER BY "value" DESC
              LIMIT 3
            ) top
            ORDER BY g."pvpType", top."value" DESC;
        `;
    };

    const [
      gainerRows,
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

    const gainersByGroup = new Map<string, TopGainer[]>();
    for (const g of gainerRows) {
      const list = gainersByGroup.get(g.group) ?? [];
      list.push({
        id: g.id,
        characterName: g.characterName,
        value: Number(g.value),
        level: g.level,
        vocation: (g.vocation as string | null) ?? null,
        photoUrl: g.photoId
          ? characterImageUrl({ id: g.photoId, url: g.photoUrl })
          : null,
      });
      gainersByGroup.set(g.group, list);
    }
    const topGainers = gainersByGroup.get(ALL_WORLDS) ?? [];
    gainersByGroup.delete(ALL_WORLDS);
    const topGainersByPvpType = [...gainersByGroup]
      .map(([pvpType, gainers]) => ({ pvpType, gainers }))
      .sort((a, b) => pvpTypeRank(a.pvpType) - pvpTypeRank(b.pvpType));

    return {
      topGainers,
      topGainersByPvpType,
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
  ["home-stats-daily-v2"],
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
      topGainers: [] as TopGainer[],
      topGainersByPvpType: [] as PvpTypeGainers[],
      topLevel: null,
      totalCharacters: 0,
      recentHunts: [],
      totalProfit: 0,
      error: true,
    };
  }
}
