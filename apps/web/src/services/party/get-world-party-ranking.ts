import { addDays, closedSnapshotDateKey } from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";

function fixturesEnabled(): boolean {
  return process.env.SEO_CONTRACT_FIXTURES === "1";
}

export interface WorldPartyRankEntry {
  rank: number;
  name: string;
  slug: string;
  xp: number;
}

/** Server-save cycles the party ranking adds up. */
const WORLD_PARTY_RANKING_DAYS = 30;

/**
 * Public parties with a member on `world`, ranked by the experience their
 * members gained over the last 30 closed server-save cycles. One aggregate
 * over every qualifying party, so an older party is not dropped for being
 * updated less recently. Each character counts once per party even if it
 * holds two memberships.
 */
async function fetchWorldPartyRanking(
  world: string,
): Promise<WorldPartyRankEntry[]> {
  // SEO contract fixtures don't exist in the database — the ranking has
  // nothing real to query and would otherwise 500 against a live Prisma call.
  if (!world || world.startsWith("SEO-") || fixturesEnabled()) return [];

  const toKey = closedSnapshotDateKey();
  const fromKey = addDays(toKey, -WORLD_PARTY_RANKING_DAYS);
  const rows = await prisma.$queryRaw<
    { name: string; slug: string; xp: bigint }[]
  >`
    SELECT p.name, p.slug, SUM(de."xpGained")::bigint AS xp
    FROM "Party" p
    JOIN (SELECT DISTINCT "partyId", "characterId" FROM "PartyMember") pm
      ON pm."partyId" = p.id
    JOIN "DailyExperience" de ON de."characterId" = pm."characterId"
    WHERE p."isPublic" AND p."isActive" AND p.slug IS NOT NULL
      AND de."dateKey" > ${fromKey} AND de."dateKey" <= ${toKey}
      AND EXISTS (
        SELECT 1 FROM "PartyMember" m
        JOIN "Character" c ON c.id = m."characterId"
        WHERE m."partyId" = p.id AND c.world = ${world}
      )
    GROUP BY p.id, p.name, p.slug
    HAVING SUM(de."xpGained") > 0
    ORDER BY xp DESC
  `;

  return rows.map((row, index) => ({
    name: row.name,
    slug: row.slug,
    xp: Number(row.xp),
    rank: index + 1,
  }));
}

export const getWorldPartyRanking = unstable_cache(
  fetchWorldPartyRanking,
  ["world-party-ranking"],
  { revalidate: 3600 },
);

/**
 * Top `limit` parties, with the viewed party appended when it ranks below the
 * cut so the reader always sees where they stand.
 */
export function focusWorldRanking(
  ranking: WorldPartyRankEntry[],
  slug: string,
  limit = 5,
): WorldPartyRankEntry[] {
  const top = ranking.slice(0, limit);
  if (top.some((entry) => entry.slug === slug)) return top;

  const own = ranking.find((entry) => entry.slug === slug);
  return own ? [...top.slice(0, limit - 1), own] : top;
}
