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

/** Public parties scanned per world before ranking — keeps the query bounded. */
const WORLD_PARTY_SCAN_LIMIT = 60;
const WORLD_PARTY_SNAPSHOT_DAYS = 30;

function partyExperience(party: {
  members: Array<{
    character: { dailyExperience: Array<{ value: bigint }> };
  }>;
}): number {
  return party.members.reduce((total, member) => {
    const snapshots = member.character.dailyExperience;
    if (snapshots.length < 2) return total;
    // Snapshots arrive newest first.
    const gained =
      Number(snapshots[0].value) -
      Number(snapshots[snapshots.length - 1].value);
    return total + Math.max(0, gained);
  }, 0);
}

async function fetchWorldPartyRanking(
  world: string,
): Promise<WorldPartyRankEntry[]> {
  // SEO contract fixtures don't exist in the database — the ranking has
  // nothing real to query and would otherwise 500 against a live Prisma call.
  if (!world || world.startsWith("SEO-") || fixturesEnabled()) return [];

  const parties = await prisma.party.findMany({
    where: {
      isPublic: true,
      isActive: true,
      slug: { not: null },
      members: { some: { character: { world } } },
    },
    orderBy: { updatedAt: "desc" },
    take: WORLD_PARTY_SCAN_LIMIT,
    select: {
      name: true,
      slug: true,
      members: {
        select: {
          character: {
            select: {
              dailyExperience: {
                orderBy: { date: "desc" },
                take: WORLD_PARTY_SNAPSHOT_DAYS,
                select: { value: true },
              },
            },
          },
        },
      },
    },
  });

  return parties
    .filter((party): party is typeof party & { slug: string } => !!party.slug)
    .map((party) => ({
      name: party.name,
      slug: party.slug,
      xp: partyExperience(party),
    }))
    .filter((party) => party.xp > 0)
    .sort((left, right) => right.xp - left.xp)
    .map((party, index) => ({ ...party, rank: index + 1 }));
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
