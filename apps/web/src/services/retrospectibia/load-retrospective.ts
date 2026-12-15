import type { CharacterEventType } from "@prisma/client";
import { extractCharacterPartyShare } from "@/domains/profit/unified-profit";
import {
  buildRetrospective,
  type ExperienceSnapshotInput,
  type HuntInput,
  type ProfitInput,
  RETROSPECTIBIA_FROM,
  RETROSPECTIBIA_FROM_INSTANT,
  RETROSPECTIBIA_TO,
  RETROSPECTIBIA_TO_INSTANT,
  type RetrospectiveCharacter,
  retrospectiveAccess,
  type StoryCard,
} from "@/domains/retrospectibia";
import { findCharacterIdByName } from "@/lib/character-name";
import { prisma } from "@/lib/db";

const WINDOW = {
  gte: RETROSPECTIBIA_FROM_INSTANT,
  lte: RETROSPECTIBIA_TO_INSTANT,
};

export interface RetrospectiveResultReady {
  status: "ready";
  character: RetrospectiveCharacter;
  range: { from: string; to: string };
  cards: StoryCard[];
}

export interface RetrospectiveResultEmpty {
  status: "empty";
  character: RetrospectiveCharacter;
  range: { from: string; to: string };
}

export type RetrospectiveResult =
  | { status: "not_found" }
  | RetrospectiveResultEmpty
  | RetrospectiveResultReady;

interface CharacterRow {
  id: string;
  name: string;
  world: string;
  level: number;
  vocation: string | null;
  userId: string | null;
  verified: boolean | null;
  formerNames: string[];
  timelineHiddenTypes: CharacterEventType[];
  user: { showProfitOnHome: boolean } | null;
}

type PartySession = {
  id: string;
  partyId: string;
  huntName: string;
  huntDate: Date;
  duration: number | null;
  loot: bigint;
  supplies: bigint;
  balance: bigint;
  rawSessionData: string | null;
  playerMappings: unknown;
};

type PartyRow = {
  id: string;
  name: string;
  slug: string | null;
  isPublic: boolean;
  members: Array<{
    characterId: string;
    character: { name: string; formerNames: string[] };
  }>;
  huntSessions: PartySession[];
  drops: Array<{
    id: string;
    partyId: string;
    itemName: string;
    itemId: number | null;
    quantity: number;
    value: bigint;
    source: string | null;
    sold: boolean;
    droppedAt: Date;
    currency: "GOLD" | "TIBIA_COIN";
    characterName: string | null;
  }>;
};

/**
 * The slice of Prisma this loader uses. Tests pass a fake; the route uses
 * the shared client.
 */
export interface RetrospectiveDb {
  $queryRaw: typeof prisma.$queryRaw;
  character: {
    findUnique(args: {
      where: { id: string };
      select: Record<string, unknown>;
    }): Promise<CharacterRow | null>;
    findFirst(args: {
      where: { formerNames: { has: string } };
      orderBy: { updatedAt: "desc" };
      select: Record<string, unknown>;
    }): Promise<CharacterRow | null>;
  };
  dailyExperience: {
    findMany(args: {
      where: { characterId: string };
      select: Record<string, boolean>;
      orderBy: { date: "asc" };
    }): Promise<ExperienceSnapshotInput[]>;
  };
  characterEvent: {
    findMany(args: {
      where: {
        characterId: string;
        occurredAt: { gte: Date; lte: Date };
        type?: { notIn: CharacterEventType[] };
      };
      select: Record<string, boolean>;
    }): Promise<Array<{ type: string; name: string | null; occurredAt: Date }>>;
  };
  huntSession: {
    findMany(args: {
      where: Record<string, unknown>;
      select: Record<string, unknown>;
    }): Promise<
      Array<{
        huntName: string;
        huntDate: Date;
        duration: number | null;
        party: { name: string };
      }>
    >;
  };
  profitEntry: {
    findMany(args: {
      where: { characterId: string; huntDate: { gte: Date; lte: Date } };
      select: Record<string, boolean>;
    }): Promise<
      Array<{
        huntName: string;
        huntDate: Date;
        netProfit: bigint;
        huntDuration: number | null;
        xpGained: bigint | null;
      }>
    >;
  };
  party: {
    findMany(args: {
      where: Record<string, unknown>;
      select: Record<string, unknown>;
    }): Promise<PartyRow[]>;
  };
  characterAchievement: {
    findMany(args: {
      where: { characterId: string };
      select: Record<string, boolean>;
    }): Promise<
      Array<{ badgeId: string; tier: string; unlockedAt: Date | null }>
    >;
  };
}

const CHARACTER_SELECT = {
  id: true,
  name: true,
  world: true,
  level: true,
  vocation: true,
  userId: true,
  verified: true,
  formerNames: true,
  timelineHiddenTypes: true,
  user: { select: { showProfitOnHome: true } },
} as const;

async function findCharacter(
  db: RetrospectiveDb,
  name: string,
): Promise<CharacterRow | null> {
  const id = await findCharacterIdByName(db, name);
  if (id) {
    return db.character.findUnique({
      where: { id },
      select: CHARACTER_SELECT,
    });
  }
  return db.character.findFirst({
    where: { formerNames: { has: name } },
    orderBy: { updatedAt: "desc" },
    select: CHARACTER_SELECT,
  });
}

function huntFromSession(
  session: {
    huntName: string;
    huntDate: Date;
    duration: number | null;
  },
  partyName: string,
  isPublic: boolean,
): HuntInput {
  return {
    huntName: session.huntName,
    huntDate: session.huntDate.toISOString(),
    durationMinutes: session.duration,
    partyName,
    isPublic,
  };
}

/**
 * Reads one character's 2026 records and keeps every private series off the
 * result unless this viewer is allowed to see it. Hidden timeline types are
 * never selected.
 */
export async function loadRetrospective(
  name: string,
  options: { viewerUserId: string | null; now?: Date; db?: RetrospectiveDb },
): Promise<RetrospectiveResult> {
  const db = options.db ?? (prisma as unknown as RetrospectiveDb);
  const character = await findCharacter(db, name.trim());
  if (!character) return { status: "not_found" };

  const access = retrospectiveAccess({
    viewerUserId: options.viewerUserId,
    characterUserId: character.userId,
    verified: character.verified ?? false,
    showProfitOnHome: character.user?.showProfitOnHome ?? false,
  });
  const hidden = character.timelineHiddenTypes;

  const [snapshots, events, publicHunts, soloProfit, parties, badges] =
    await Promise.all([
      db.dailyExperience.findMany({
        where: { characterId: character.id },
        select: {
          dateKey: true,
          date: true,
          xpGained: true,
          spanDays: true,
          level: true,
          streak: true,
        },
        orderBy: { date: "asc" },
      }),
      db.characterEvent.findMany({
        where: {
          characterId: character.id,
          occurredAt: WINDOW,
          ...(hidden.length > 0 ? { type: { notIn: hidden } } : {}),
        },
        select: { type: true, name: true, occurredAt: true },
      }),
      access.includeProfit
        ? Promise.resolve([])
        : db.huntSession.findMany({
            where: {
              huntDate: WINDOW,
              party: {
                isPublic: true,
                isActive: true,
                members: { some: { characterId: character.id } },
              },
            },
            select: {
              huntName: true,
              huntDate: true,
              duration: true,
              party: { select: { name: true } },
            },
          }),
      access.includeProfit
        ? db.profitEntry.findMany({
            where: { characterId: character.id, huntDate: WINDOW },
            select: {
              huntName: true,
              huntDate: true,
              netProfit: true,
              huntDuration: true,
              xpGained: true,
            },
          })
        : Promise.resolve([]),
      access.includeProfit
        ? db.party.findMany({
            where: access.includePrivateHunts
              ? { members: { some: { characterId: character.id } } }
              : {
                  isPublic: true,
                  isActive: true,
                  members: { some: { characterId: character.id } },
                },
            select: {
              id: true,
              name: true,
              slug: true,
              isPublic: true,
              members: {
                select: {
                  characterId: true,
                  character: { select: { name: true, formerNames: true } },
                },
              },
              huntSessions: {
                where: { huntDate: WINDOW },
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
                where: {
                  sold: true,
                  currency: "GOLD",
                  droppedAt: WINDOW,
                },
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
          })
        : Promise.resolve([]),
      db.characterAchievement.findMany({
        where: { characterId: character.id },
        select: { badgeId: true, tier: true, unlockedAt: true },
      }),
    ]);

  const hunts: HuntInput[] = access.includeProfit
    ? parties.flatMap((party) =>
        party.huntSessions.map((session) =>
          huntFromSession(session, party.name, party.isPublic),
        ),
      )
    : publicHunts.map((session) =>
        huntFromSession(session, session.party.name, true),
      );

  const shares = access.includeProfit
    ? extractCharacterPartyShare({
        characterId: character.id,
        characterName: character.name,
        formerNames: character.formerNames,
        sessions: parties.flatMap((party) =>
          party.huntSessions.map((session) => ({
            ...session,
            party: {
              id: party.id,
              name: party.name,
              slug: party.slug,
              members: party.members,
            },
          })),
        ),
        drops: parties.flatMap((party) =>
          party.drops.map((drop) => ({
            ...drop,
            party: {
              id: party.id,
              name: party.name,
              slug: party.slug,
              members: party.members,
            },
          })),
        ),
      })
    : [];

  const profit: ProfitInput[] = [
    ...soloProfit.map((entry) => ({
      huntName: entry.huntName,
      huntDate: entry.huntDate.toISOString(),
      netProfit: Number(entry.netProfit),
      durationMinutes: entry.huntDuration ?? 0,
      source: "solo" as const,
      xpGained: entry.xpGained === null ? null : Number(entry.xpGained),
    })),
    ...shares.map((entry) => ({
      huntName: entry.huntName,
      huntDate: entry.huntDate,
      netProfit: entry.netProfit,
      durationMinutes: entry.huntDuration,
      source: entry.type === "drop" ? ("drop" as const) : ("party" as const),
      xpGained: entry.xpGained,
    })),
  ];

  const built = buildRetrospective({
    character,
    includeProfit: access.includeProfit,
    snapshots,
    events: events.map((event) => ({
      type: event.type,
      name: event.name,
      occurredAt: event.occurredAt.toISOString(),
    })),
    hunts,
    profit,
    badges: badges.map((badge) => ({
      badgeId: badge.badgeId,
      tier: badge.tier,
      unlockedAt: badge.unlockedAt?.toISOString() ?? null,
    })),
    now: options.now,
  });

  const range = { from: RETROSPECTIBIA_FROM, to: RETROSPECTIBIA_TO };
  if (built.cards.length === 0) {
    return { status: "empty", character: built.character, range };
  }
  return {
    status: "ready",
    character: built.character,
    range,
    cards: built.cards,
  };
}
