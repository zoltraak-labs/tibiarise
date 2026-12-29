import {
  calculateUnifiedSummary,
  extractCharacterPartyShare,
  soloEntryToUnified,
  type UnifiedProfitEntry,
  type UnifiedProfitSummary,
} from "@/domains/profit/unified-profit";
import { prisma } from "@/lib/db";

export interface UnifiedProfitResult {
  character: {
    id: string;
    name: string;
    vocation: string | null;
    world: string;
    showProfitOnHome?: boolean;
  };
  entries: UnifiedProfitEntry[];
  summary: UnifiedProfitSummary;
}

export async function getCharacterUnifiedProfit({
  characterId,
  isViewerOwner = false,
}: {
  characterId: string;
  isViewerOwner?: boolean;
}): Promise<UnifiedProfitResult | null> {
  const character = await prisma.character.findUnique({
    where: { id: characterId },
    select: {
      id: true,
      name: true,
      vocation: true,
      world: true,
      formerNames: true,
      user: {
        select: {
          id: true,
          showProfitOnHome: true,
        },
      },
    },
  });

  if (!character) return null;

  // 1. Fetch Solo Profit Entries
  const soloEntries = await prisma.profitEntry.findMany({
    where: { characterId },
    orderBy: { huntDate: "desc" },
  });

  // 2. Fetch Parties and Hunt Sessions
  const partyWhere = isViewerOwner
    ? { members: { some: { characterId } } }
    : {
        isPublic: true,
        isActive: true,
        members: { some: { characterId } },
      };

  const parties = await prisma.party.findMany({
    where: partyWhere,
    select: {
      id: true,
      name: true,
      slug: true,
      isPublic: true,
      isActive: true,
      members: {
        select: {
          characterId: true,
          character: {
            select: {
              name: true,
              formerNames: true,
            },
          },
        },
      },
      huntSessions: {
        orderBy: { huntDate: "desc" },
        select: {
          id: true,
          partyId: true,
          huntName: true,
          huntDate: true,
          duration: true,
          loot: true,
          supplies: true,
          balance: true,
          rawSessionData: true,
          playerMappings: true,
        },
      },
      drops: {
        where: { sold: true, currency: "GOLD" },
        orderBy: { droppedAt: "desc" },
        select: {
          id: true,
          partyId: true,
          itemName: true,
          itemId: true,
          quantity: true,
          value: true,
          source: true,
          sold: true,
          droppedAt: true,
          currency: true,
          characterName: true,
        },
      },
    },
  });

  // A slug outlives the public page: it stays when the party turns private.
  const publicSlug = (party: (typeof parties)[number]) =>
    party.isPublic && party.isActive ? party.slug : null;

  // Collect all sessions with their party reference
  const sessionsWithParty = parties.flatMap((party) =>
    party.huntSessions.map((session) => ({
      ...session,
      party: {
        id: party.id,
        name: party.name,
        slug: publicSlug(party),
        members: party.members,
      },
    })),
  );

  // Collect all drops with their party reference
  const dropsWithParty = parties.flatMap((party) =>
    party.drops.map((drop) => ({
      ...drop,
      party: {
        id: party.id,
        name: party.name,
        slug: publicSlug(party),
        members: party.members,
      },
    })),
  );

  const soloUnified = soloEntries.map(soloEntryToUnified);
  const partyUnified = extractCharacterPartyShare({
    characterId: character.id,
    characterName: character.name,
    formerNames: character.formerNames ?? [],
    sessions: sessionsWithParty,
    drops: dropsWithParty,
  });

  const allEntries = [...soloUnified, ...partyUnified].sort(
    (a, b) => new Date(b.huntDate).getTime() - new Date(a.huntDate).getTime(),
  );

  const summary = calculateUnifiedSummary(allEntries);

  return {
    character: {
      id: character.id,
      name: character.name,
      vocation: character.vocation ?? null,
      world: character.world,
      showProfitOnHome: character.user?.showProfitOnHome ?? false,
    },
    entries: allEntries,
    summary,
  };
}
