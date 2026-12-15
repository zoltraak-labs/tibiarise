import type { CharacterEventType } from "@prisma/client";
import { extractCharacterPartyShare } from "@/domains/profit/unified-profit";
import {
  buildRetrospective,
  consolidateSnapshots,
  type ExperienceSnapshotInput,
  type HuntInput,
  type LineageRow,
  type ProfitInput,
  pickCanonicalId,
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
      where: { characterId: { in: string[] } };
      select: Record<string, boolean>;
      orderBy: { date: "asc" };
    }): Promise<Array<ExperienceSnapshotInput & { characterId: string }>>;
  };
  characterEvent: {
    findMany(args: {
      where: {
        characterId: { in: string[] };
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
      where: {
        characterId: { in: string[] };
        huntDate: { gte: Date; lte: Date };
      };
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
      where: { characterId: { in: string[] } };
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

interface RelativeRow extends LineageRow {
  timelineHiddenTypes: CharacterEventType[];
}

/**
 * Other rows of the same person: the name is one of this character's former
 * names, or this name is one of theirs. Same world only, since a rename keeps
 * the world.
 */
async function findRelatives(
  db: RetrospectiveDb,
  character: CharacterRow,
): Promise<RelativeRow[]> {
  const former = character.formerNames.map((name) => name.trim().toLowerCase());
  const rows = await db.$queryRaw<RelativeRow[]>`
    SELECT c."id", c."name", c."userId", c."formerNames",
      c."timelineHiddenTypes"::text[] AS "timelineHiddenTypes"
    FROM "Character" c
    WHERE c."id" <> ${character.id}
      AND lower(c."world") = lower(${character.world})
      AND (
        lower(c."name") = ANY(${former}::text[])
        OR EXISTS (
          SELECT 1 FROM unnest(c."formerNames") f
          WHERE lower(f) = lower(${character.name})
        )
      )`;
  return Array.isArray(rows)
    ? rows.filter((row) => row.id && row.id !== character.id)
    : [];
}

/** Members of the group count as the one character the story is about. */
function asLineageMembers(
  members: PartyRow["members"],
  ownerIds: string[],
  canonicalId: string,
) {
  return members.map((member) =>
    ownerIds.includes(member.characterId)
      ? { ...member, characterId: canonicalId }
      : member,
  );
}

/** Both rows can hold the same badge; keep it once, at its earliest date. */
function dedupeBadges<
  T extends { badgeId: string; tier: string; unlockedAt: Date | null },
>(rows: T[]): T[] {
  const byKey = new Map<string, T>();
  for (const row of rows) {
    const key = `${row.badgeId}:${row.tier}`;
    const current = byKey.get(key);
    if (
      !current ||
      (row.unlockedAt &&
        (!current.unlockedAt || row.unlockedAt < current.unlockedAt))
    ) {
      byKey.set(key, row);
    }
  }
  return [...byKey.values()];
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
  const searched = await findCharacter(db, name.trim());
  if (!searched) return { status: "not_found" };

  // A rename can leave the old name as a row of its own. Join them and show
  // the newest name.
  const relatives = await findRelatives(db, searched);
  const group: LineageRow[] = [searched, ...relatives];
  const canonicalId = pickCanonicalId(group, searched.id);
  const character =
    canonicalId === searched.id
      ? searched
      : ((await db.character.findUnique({
          where: { id: canonicalId },
          select: CHARACTER_SELECT,
        })) ?? searched);

  const snapshotRows = await db.dailyExperience.findMany({
    where: { characterId: { in: group.map((row) => row.id) } },
    select: {
      characterId: true,
      dateKey: true,
      date: true,
      xpGained: true,
      spanDays: true,
      level: true,
      streak: true,
    },
    orderBy: { date: "asc" },
  });
  const lineage = consolidateSnapshots(character.id, snapshotRows);
  const keptIds = lineage.keptIds;
  const snapshots: ExperienceSnapshotInput[] = lineage.snapshots.map(
    ({ characterId: _characterId, ...snapshot }) => snapshot,
  );
  const kept = group.filter((row) => keptIds.includes(row.id));
  // Private series follow the owner: a row of someone else stays public-only.
  const ownerIds = kept
    .filter(
      (row) =>
        row.id === character.id ||
        row.userId === null ||
        row.userId === character.userId,
    )
    .map((row) => row.id);
  const hidden = [
    ...new Set([
      ...character.timelineHiddenTypes,
      ...relatives
        .filter((row) => keptIds.includes(row.id))
        .flatMap((row) => row.timelineHiddenTypes ?? []),
    ]),
  ];
  const lineageNames = [
    ...new Set(kept.flatMap((row) => [row.name, ...row.formerNames])),
  ].filter((value) => value !== character.name);

  const access = retrospectiveAccess({
    viewerUserId: options.viewerUserId,
    characterUserId: character.userId,
    verified: character.verified ?? false,
    showProfitOnHome: character.user?.showProfitOnHome ?? false,
  });

  const [events, publicHunts, soloProfit, parties, badgeRows] =
    await Promise.all([
      db.characterEvent.findMany({
        where: {
          characterId: { in: keptIds },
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
                members: { some: { characterId: { in: keptIds } } },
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
            where: { characterId: { in: ownerIds }, huntDate: WINDOW },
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
              ? { members: { some: { characterId: { in: ownerIds } } } }
              : {
                  isPublic: true,
                  isActive: true,
                  members: { some: { characterId: { in: keptIds } } },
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
        where: { characterId: { in: keptIds } },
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
        formerNames: lineageNames,
        sessions: parties.flatMap((party) =>
          party.huntSessions.map((session) => ({
            ...session,
            party: {
              id: party.id,
              name: party.name,
              slug: party.slug,
              members: asLineageMembers(party.members, ownerIds, character.id),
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
              members: asLineageMembers(party.members, ownerIds, character.id),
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

  const badges = dedupeBadges(badgeRows);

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
