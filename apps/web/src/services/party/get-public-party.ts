import { unstable_cache } from "next/cache";
import {
  prepareMappedHuntSessions,
  type StoredPlayerMappings,
} from "@/domains/party-tracking/player-mapping";
import { type PartyKind, selectedPartyKind } from "@/domains/public-party";
import { prisma } from "@/lib/db";
import { getSeoContractPublicParty } from "@/lib/seo-contract-fixtures";
import {
  AVATAR_PHOTO_SELECT,
  avatarPhotoUrl,
} from "@/services/character-images/avatar-photo";
import { CHARACTER_IMAGES_TAG } from "@/services/character-images/storage";

/** How far back the public page aggregates hunts, bosses and loot split. */
export const PUBLIC_PARTY_SESSION_LIMIT = 200;
/** Newest drops the public page aggregates (unique drops, boss ranking). */
export const PUBLIC_PARTY_DROP_LIMIT = 500;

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
        /** Owner-uploaded profile photo, when visible. */
        photoUrl: string | null;
        dailyExperience: Array<{
          date: string;
          dateKey: string | null;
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
    participants: number | null;
  }>;
  /** Net balance per member across every session that carries raw hunt data. */
  lootSplit: Array<{ name: string; balance: number }>;
  /** Which public layout the party leader selected in the dashboard. */
  kind: PartyKind;
  /** Latest hunt session id, used for the loot split share image. */
  latestSessionId?: string;
  indexEligible: boolean;
}

interface ProjectableParty {
  name: string;
  description: string | null;
  slug: string;
  createdAt: Date | string;
  publicView?: PartyKind | null;
  playerMappings?: unknown;
  members: Array<{
    isLeader: boolean;
    character: {
      id?: string;
      name: string;
      formerNames?: string[];
      world: string;
      level: number;
      vocation: string | null;
      images?: Array<{ id: string; url: string | null }>;
      dailyExperience: Array<{
        date: string;
        dateKey?: string | null;
        value: bigint | number | string;
        level: number;
      }>;
    };
  }>;
  recentSessions: Array<{
    id?: string;
    huntName: string;
    huntDate: Date | string;
    duration: number | null;
    loot: bigint | number | string;
    supplies: bigint | number | string;
    balance: bigint | number | string;
    rawSessionData?: string | null;
    playerMappings?: unknown;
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
      photoUrl: avatarPhotoUrl(member.character.images),
      dailyExperience: member.character.dailyExperience.map((day) => ({
        date: day.date,
        dateKey: day.dateKey ?? null,
        value: String(day.value),
        level: day.level,
      })),
    },
  }));
  const description = record.description?.trim() || null;

  // Raw hunt logs stay server-side; only the participant count and the
  // per-member balance they yield are published. The roster folds logs
  // written under a former name into the member's current name.
  const roster = record.members.map((member) => ({
    characterId: member.character.id,
    name: member.character.name,
    formerNames: member.character.formerNames,
  }));
  const partyMappings =
    (record.playerMappings as StoredPlayerMappings | null) ?? null;
  const prepared = prepareMappedHuntSessions(
    record.recentSessions.map((session) => ({
      ...session,
      rawSessionData: session.rawSessionData ?? null,
      playerMappings:
        (session.playerMappings as StoredPlayerMappings | null) ?? null,
    })),
    roster,
    partyMappings,
  );
  const sessionPlayers = prepared.sessions.map((s) => s.players);

  const recentSessions = record.recentSessions.map((session, index) => ({
    huntName: session.huntName,
    huntDate: new Date(session.huntDate).toISOString(),
    duration: session.duration,
    loot: String(session.loot),
    supplies: String(session.supplies),
    balance: String(session.balance),
    participants: sessionPlayers[index]?.length ?? null,
  }));

  const lootSplit = prepared.aggregatePlayers
    .map((player) => ({ name: player.name, balance: player.balance }))
    .sort((left, right) => right.balance - left.balance);

  return {
    party: {
      name: record.name,
      description,
      slug: record.slug,
      createdAt: new Date(record.createdAt).toISOString(),
      members,
    },
    recentSessions,
    lootSplit,
    // Existing fixtures and records created before this field default to XP.
    kind: selectedPartyKind(record.publicView),
    ...(record.recentSessions[0]?.id
      ? { latestSessionId: record.recentSessions[0].id }
      : {}),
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
      publicView: true,
      playerMappings: true,
      members: {
        select: {
          isLeader: true,
          character: {
            select: {
              id: true,
              name: true,
              formerNames: true,
              world: true,
              level: true,
              vocation: true,
              images: AVATAR_PHOTO_SELECT,
              dailyExperience: {
                orderBy: { date: "desc" },
                take: 30,
                select: { date: true, dateKey: true, value: true, level: true },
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
      take: PUBLIC_PARTY_SESSION_LIMIT,
      select: {
        id: true,
        huntName: true,
        huntDate: true,
        duration: true,
        loot: true,
        supplies: true,
        balance: true,
        rawSessionData: true,
        playerMappings: true,
      },
    }),
    prisma.partyDrop.findMany({
      where: { partyId: party.id },
      orderBy: { droppedAt: "desc" },
      take: PUBLIC_PARTY_DROP_LIMIT,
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
  { revalidate: 300, tags: ["public-party", CHARACTER_IMAGES_TAG] },
);
