import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { getSeoContractPublicParty } from "@/lib/seo-contract-fixtures";

export interface PublicPartyData {
  party: {
    name: string;
    description: string | null;
    slug: string;
    createdAt: string;
    members: Array<{
      isLeader: boolean;
      character: {
        name: string;
        world: string;
        level: number;
        vocation: string;
        dailyExperience: Array<{
          date: string;
          value: string;
          level: number;
        }>;
      };
    }>;
  };
  recentDrops: Array<{
    itemName: string;
    itemId: number | null;
    quantity: number;
    value: number;
    source: string | null;
    droppedAt: string;
    currency: "GOLD" | "TIBIA_COIN";
  }>;
  recentSessions: Array<{
    huntName: string;
    huntDate: string;
    duration: number | null;
    loot: string;
    supplies: string;
    balance: string;
  }>;
  indexEligible: boolean;
}

interface ProjectableParty {
  name: string;
  description: string | null;
  slug: string;
  createdAt: Date | string;
  members: Array<{
    isLeader: boolean;
    character: {
      name: string;
      world: string;
      level: number;
      vocation: string | null;
      dailyExperience: Array<{
        date: string;
        value: bigint | number | string;
        level: number;
      }>;
    };
  }>;
  recentSessions: Array<{
    huntName: string;
    huntDate: Date | string;
    duration: number | null;
    loot: bigint | number | string;
    supplies: bigint | number | string;
    balance: bigint | number | string;
  }>;
  recentDrops: Array<{
    itemName: string;
    itemId: number | null;
    quantity: number;
    value: bigint | number | string;
    source: string | null;
    droppedAt: Date | string;
    currency: "GOLD" | "TIBIA_COIN";
  }>;
}

function publicProjection(record: ProjectableParty): PublicPartyData {
  const members = record.members.map((member) => ({
    isLeader: member.isLeader,
    character: {
      name: member.character.name,
      world: member.character.world,
      level: member.character.level,
      vocation: member.character.vocation ?? "",
      dailyExperience: member.character.dailyExperience.map((day) => ({
        date: day.date,
        value: String(day.value),
        level: day.level,
      })),
    },
  }));
  const description = record.description?.trim() || null;

  return {
    party: {
      name: record.name,
      description,
      slug: record.slug,
      createdAt: new Date(record.createdAt).toISOString(),
      members,
    },
    recentSessions: record.recentSessions.map((session) => ({
      huntName: session.huntName,
      huntDate: new Date(session.huntDate).toISOString(),
      duration: session.duration,
      loot: String(session.loot),
      supplies: String(session.supplies),
      balance: String(session.balance),
    })),
    recentDrops: record.recentDrops.map((drop) => ({
      itemName: drop.itemName,
      itemId: drop.itemId,
      quantity: drop.quantity,
      value: Number(drop.value),
      source: drop.source,
      droppedAt: new Date(drop.droppedAt).toISOString(),
      currency: drop.currency,
    })),
    indexEligible: Boolean(
      description && description.length >= 40 && members.length >= 2,
    ),
  };
}

async function fetchPublicParty(slug: string): Promise<PublicPartyData | null> {
  const fixture = getSeoContractPublicParty(slug);
  if (fixture !== undefined) return fixture ? publicProjection(fixture) : null;

  const party = await prisma.party.findFirst({
    where: { slug, isPublic: true, isActive: true },
    select: {
      id: true,
      name: true,
      description: true,
      slug: true,
      createdAt: true,
      members: {
        select: {
          isLeader: true,
          character: {
            select: {
              name: true,
              world: true,
              level: true,
              vocation: true,
              dailyExperience: {
                orderBy: { date: "desc" },
                take: 30,
                select: { date: true, value: true, level: true },
              },
            },
          },
        },
      },
    },
  });
  if (!party?.slug) return null;

  const [recentSessions, recentDrops] = await Promise.all([
    prisma.huntSession.findMany({
      where: { partyId: party.id },
      orderBy: { huntDate: "desc" },
      take: 10,
      select: {
        huntName: true,
        huntDate: true,
        duration: true,
        loot: true,
        supplies: true,
        balance: true,
      },
    }),
    prisma.partyDrop.findMany({
      where: { partyId: party.id },
      orderBy: { droppedAt: "desc" },
      select: {
        itemName: true,
        itemId: true,
        quantity: true,
        value: true,
        source: true,
        droppedAt: true,
        currency: true,
      },
    }),
  ]);

  return publicProjection({
    ...party,
    slug: party.slug,
    recentSessions,
    recentDrops,
  });
}

export const getPublicParty = unstable_cache(
  fetchPublicParty,
  ["public-party"],
  { revalidate: 300 },
);
