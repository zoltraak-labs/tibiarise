import type { CharacterEventType } from "@prisma/client";
import {
  type BadgeTier,
  isProvisionalSnapshot,
  playedDay,
  snapshotKeyOf,
  tierRank,
} from "@tibiarise/shared";
import { extractCharacterPartyShare } from "@/domains/profit/unified-profit";
import {
  buildRetrospective,
  consolidateSnapshots,
  type ExperienceSnapshotInput,
  type HuntInput,
  inRetrospective,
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
  withKnownNames,
} from "@/domains/retrospectibia";
import { findCharacterIdByName } from "@/lib/character-name";
import { prisma } from "@/lib/db";
import type { KnownNames } from "./known-names";
import { rankInWorld, type WorldYearRow } from "./world-year";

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
    }): Promise<
      Array<ExperienceSnapshotInput & { characterId: string; value: bigint }>
    >;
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
  // The exact spelling has an index; any other casing needs the scan.
  const exact = await db.character.findFirst({
    where: { formerNames: { has: name } },
    orderBy: { updatedAt: "desc" },
    select: CHARACTER_SELECT,
  });
  if (exact) return exact;
  const [row] = await db.$queryRaw<{ id: string }[]>`
    SELECT c."id" FROM "Character" c
    WHERE EXISTS (
      SELECT 1 FROM unnest(c."formerNames") f WHERE lower(f) = lower(${name})
    )
    ORDER BY c."updatedAt" DESC
    LIMIT 1`;
  return row
    ? db.character.findUnique({
        where: { id: row.id },
        select: CHARACTER_SELECT,
      })
    : null;
}

interface RelativeRow extends LineageRow {
  timelineHiddenTypes: CharacterEventType[];
}

/**
 * Other rows of the same person: the name is one of this character's former
 * names, or this name is one of theirs. `known` adds the names tibia.com links
 * to it, for renames our rows have not been told about. Only worlds the
 * character has lived on, since a freed name can be taken by someone else.
 */
async function findRelatives(
  db: RetrospectiveDb,
  character: CharacterRow,
  known: KnownNames | null,
): Promise<RelativeRow[]> {
  const lower = (value: string) => value.trim().toLowerCase();
  const former = [
    ...character.formerNames,
    ...(known ? [known.name, ...known.formerNames] : []),
  ].map(lower);
  const worlds = [character.world, ...(known?.worlds ?? [])].map(lower);
  const rows = await db.$queryRaw<RelativeRow[]>`
    SELECT c."id", c."name", c."userId", c."formerNames",
      c."timelineHiddenTypes"::text[] AS "timelineHiddenTypes"
    FROM "Character" c
    WHERE c."id" <> ${character.id}
      AND lower(c."world") = ANY(${worlds}::text[])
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

const sameWorld = (known: KnownNames | null, world: string) =>
  Boolean(
    known?.worlds.some((other) => other.toLowerCase() === world.toLowerCase()),
  );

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

/** Both rows can hold the same badge, at different tiers. Keep the best one. */
function dedupeBadges<
  T extends { badgeId: string; tier: string; unlockedAt: Date | null },
>(rows: T[]): T[] {
  const byKey = new Map<string, T>();
  for (const row of rows) {
    const current = byKey.get(row.badgeId);
    const gain = current
      ? tierRank(row.tier as BadgeTier) - tierRank(current.tier as BadgeTier)
      : 1;
    if (
      !current ||
      gain > 0 ||
      (gain === 0 &&
        row.unlockedAt &&
        (!current.unlockedAt || row.unlockedAt < current.unlockedAt))
    ) {
      byKey.set(row.badgeId, row);
    }
  }
  return [...byKey.values()];
}

/**
 * Reads one character's 2026 records and keeps every private series off the
 * result unless this viewer is allowed to see it. Hidden timeline types are
 * never selected.
 */
export async function loadRetrospective(
  name: string,
  options: {
    viewerUserId: string | null;
    now?: Date;
    db?: RetrospectiveDb;
    /** XP of the year for everyone in a world. Without it there is no rank. */
    worldYear?: (world: string) => Promise<WorldYearRow[]>;
    /** Names tibia.com links to the character. Without it only our rows count. */
    knownNames?: (name: string) => Promise<KnownNames | null>;
  },
): Promise<RetrospectiveResult> {
  const db = options.db ?? (prisma as unknown as RetrospectiveDb);
  const known = (await options.knownNames?.(name.trim())) ?? null;
  let searched = await findCharacter(db, name.trim());
  // We may know the character only under a name they no longer use.
  for (const other of known ? [known.name, ...known.formerNames] : []) {
    if (searched) break;
    const found = await findCharacter(db, other);
    if (found && sameWorld(known, found.world)) searched = found;
  }
  if (!searched) return { status: "not_found" };

  // A rename can leave the old name as a row of its own. Join them and show
  // the newest name.
  const relatives = await findRelatives(db, searched, known);
  const group: LineageRow[] = withKnownNames([searched, ...relatives], known);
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
      value: true,
      xpGained: true,
      spanDays: true,
      level: true,
      streak: true,
    },
    orderBy: { date: "asc" },
  });
  const lineage = consolidateSnapshots(character.id, snapshotRows, options.now);
  const keptIds = lineage.keptIds;
  const snapshots: ExperienceSnapshotInput[] = lineage.snapshots.map(
    ({ characterId: _characterId, value: _value, ...snapshot }) => snapshot,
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

  const [events, soloProfit, parties, badgeRows] = await Promise.all([
    db.characterEvent.findMany({
      where: {
        characterId: { in: keptIds },
        occurredAt: WINDOW,
        ...(hidden.length > 0 ? { type: { notIn: hidden } } : {}),
      },
      select: { type: true, name: true, occurredAt: true },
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
    db.party.findMany({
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
    }),
    db.characterAchievement.findMany({
      where: { characterId: { in: keptIds } },
      select: { badgeId: true, tier: true, unlockedAt: true },
    }),
  ]);

  // Shares exist only for hunts the character took part in, so they decide the
  // hunts too. Their gold leaves this function only when profit is visible.
  const memberIds = access.includeProfit ? ownerIds : keptIds;
  const withParty = <T>(party: PartyRow, row: T) => ({
    ...row,
    party: {
      id: party.id,
      name: party.name,
      slug: party.slug,
      members: asLineageMembers(party.members, memberIds, character.id),
    },
  });
  const shares = extractCharacterPartyShare({
    characterId: character.id,
    characterName: character.name,
    formerNames: lineageNames,
    sessions: parties.flatMap((party) =>
      party.huntSessions.map((session) => withParty(party, session)),
    ),
    drops: parties.flatMap((party) =>
      party.drops.map((drop) => withParty(party, drop)),
    ),
  });
  const publicParties = new Set(
    parties.filter((party) => party.isPublic).map((party) => party.id),
  );

  const hunts: HuntInput[] = [
    ...shares
      .filter((entry) => entry.type === "party")
      .map((entry) => ({
        huntName: entry.huntName,
        huntDate: entry.huntDate,
        durationMinutes: entry.huntDuration,
        source: "party" as const,
        isPublic: publicParties.has(entry.meta.partyId ?? ""),
      })),
    ...soloProfit.map((entry) => ({
      huntName: entry.huntName,
      huntDate: entry.huntDate.toISOString(),
      durationMinutes: entry.huntDuration,
      source: "solo" as const,
      isPublic: false,
    })),
  ];

  const profit: ProfitInput[] = access.includeProfit
    ? [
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
          source:
            entry.type === "drop" ? ("drop" as const) : ("party" as const),
          xpGained: entry.xpGained,
        })),
      ]
    : [];

  const yearXp = snapshots.reduce(
    (sum, row) =>
      inRetrospective(playedDay(snapshotKeyOf(row))) &&
      !isProvisionalSnapshot(snapshotKeyOf(row), options.now)
        ? sum + Number(row.xpGained)
        : sum,
    0,
  );
  const rank =
    options.worldYear && yearXp > 0
      ? rankInWorld(await options.worldYear(character.world), {
          ids: keptIds,
          vocation: character.vocation,
          gained: yearXp,
        })
      : null;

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
    rank,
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
