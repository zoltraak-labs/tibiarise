import { applyPlayerMappings } from "@/services/loot-split/aggregate-players";
import {
  type CalculatorTransfer,
  calculateTransfers,
} from "@/services/loot-split/calculate-transfer";
import {
  type PlayerData,
  parseSessionData,
} from "@/services/loot-split/parse-players-data";

export const UNASSIGNED_PLAYER_MAPPING = "__unassigned__";

const normalizeName = (name: string) => name.trim().toLocaleLowerCase();

/**
 * A party member as the hunt log sees it. Tibia logs name characters as they
 * were called on the day of the hunt, so a member renamed since then is found
 * through formerNames. Plain strings are accepted for rosters that only know
 * current names.
 */
export interface PartyRosterMember {
  characterId?: string;
  name: string;
  formerNames?: string[] | null;
}

type RosterInput = Array<string | PartyRosterMember>;

/**
 * What HuntSession.playerMappings stores per guest. New mappings point at the
 * character id (plus the name at the time, for readers without a roster);
 * older rows hold the member's name as a plain string.
 */
export type StoredPlayerMapping =
  | string
  | { characterId: string; name: string };
export type StoredPlayerMappings = Record<string, StoredPlayerMapping>;

const toRoster = (members: RosterInput): PartyRosterMember[] =>
  members.map((member) =>
    typeof member === "string" ? { name: member } : member,
  );

function indexRoster(members: RosterInput) {
  const roster = toRoster(members);
  const byName = new Map<string, PartyRosterMember>();
  const byId = new Map<string, PartyRosterMember>();

  // Current names win over former ones: a name freed by a rename and taken by
  // another member belongs to that member now.
  for (const member of roster) {
    byName.set(normalizeName(member.name), member);
    if (member.characterId) byId.set(member.characterId, member);
  }
  for (const member of roster) {
    for (const former of member.formerNames ?? []) {
      const key = normalizeName(former);
      if (!byName.has(key)) byName.set(key, member);
    }
  }

  return { roster, byName, byId };
}

type RosterIndex = ReturnType<typeof indexRoster>;

function resolveStoredDestination(
  value: unknown,
  index: RosterIndex,
): string | undefined {
  if (typeof value === "string") {
    if (!value) return undefined;
    return (
      index.byId.get(value)?.name ??
      index.byName.get(normalizeName(value))?.name ??
      value
    );
  }
  if (typeof value === "object" && value !== null) {
    const { characterId, name } = value as {
      characterId?: unknown;
      name?: unknown;
    };
    const byId =
      typeof characterId === "string"
        ? index.byId.get(characterId)?.name
        : undefined;
    if (byId) return byId;
    if (typeof name === "string" && name) {
      return index.byName.get(normalizeName(name))?.name ?? name;
    }
  }
  return undefined;
}

/**
 * Turns stored mappings plus renames into the plain source -> current name
 * map applyPlayerMappings works with.
 */
function currentNameMappings(
  players: PlayerData[],
  mappings: unknown,
  index: RosterIndex,
) {
  const stored = new Map<string, unknown>(
    typeof mappings === "object" && mappings !== null
      ? Object.entries(mappings).map(([source, destination]) => [
          normalizeName(source),
          destination,
        ])
      : [],
  );
  const resolved: Record<string, string> = {};

  for (const player of players) {
    const key = normalizeName(player.name);
    const destination = stored.has(key)
      ? resolveStoredDestination(stored.get(key), index)
      : index.byName.get(key)?.name;
    if (destination && destination !== player.name) {
      resolved[player.name] = destination;
    }
  }

  return resolved;
}

export function findUnrecognizedPlayerNames(
  players: PlayerData[],
  partyMembers: RosterInput,
  partyPlayerMappings?: StoredPlayerMappings | null,
) {
  const { byName } = indexRoster(partyMembers);
  const known = new Set(
    Object.keys(partyPlayerMappings ?? {}).map(normalizeName),
  );

  return players
    .map((player) => player.name)
    .filter(
      (name) =>
        !byName.has(normalizeName(name)) && !known.has(normalizeName(name)),
    );
}

export function getPlayerMappingOptions(
  partyMembers: RosterInput,
  guestLabel: string,
) {
  return [
    { value: UNASSIGNED_PLAYER_MAPPING, label: guestLabel },
    ...toRoster(partyMembers).map((member) => ({
      value: member.characterId ?? member.name,
      label: member.name,
    })),
  ];
}

/**
 * Checks client mappings against the parsed log and the party. A destination
 * may be a character id or a (current or former) member name. Members with an
 * id are stored by id so the mapping survives later renames.
 */
export function validatePartyPlayerMappings(
  players: PlayerData[],
  partyMembers: RosterInput,
  mappings: Record<string, string> | undefined,
): StoredPlayerMappings | undefined {
  if (!mappings) return undefined;

  const index = indexRoster(partyMembers);
  const playersByName = new Map(
    players.map((player) => [normalizeName(player.name), player.name]),
  );
  const validatedMappings: StoredPlayerMappings = {};

  for (const [source, destination] of Object.entries(mappings)) {
    if (!destination) continue;

    const sourceName = playersByName.get(normalizeName(source));
    const member =
      index.byId.get(destination) ??
      index.byName.get(normalizeName(destination));

    if (!sourceName || index.byName.has(normalizeName(source))) {
      throw new Error(`Invalid player mapping source: ${source}`);
    }
    if (!member) {
      throw new Error(`Invalid player mapping destination: ${destination}`);
    }

    validatedMappings[sourceName] = member.characterId
      ? { characterId: member.characterId, name: member.name }
      : member.name;
  }

  return Object.keys(validatedMappings).length > 0
    ? validatedMappings
    : undefined;
}

export const applyPartyPlayerMappings = applyPlayerMappings;

type HuntSessionWithRawData = {
  rawSessionData: string | null;
  playerMappings: StoredPlayerMappings | null;
};

/**
 * Parses each session log and attributes its players to party members. Pass
 * the party roster so renamed members and id-based mappings resolve to the
 * character's current name; without it, stored names are used as they are.
 */
export function prepareMappedHuntSessions<T extends HuntSessionWithRawData>(
  sessions: T[],
  partyMembers: RosterInput = [],
  partyPlayerMappings?: StoredPlayerMappings | null,
) {
  const index = indexRoster(partyMembers);

  // Inherit explicit mappings across sessions within the same party as fallback,
  // so mapping a player or former name in any hunt session applies to other
  // sessions in the same party that do not have their own explicit mapping.
  const inheritedSessionMappings: Record<string, unknown> = {};
  for (const session of sessions) {
    if (session.playerMappings && typeof session.playerMappings === "object") {
      for (const [source, destination] of Object.entries(
        session.playerMappings,
      )) {
        const key = normalizeName(source);
        if (destination && !inheritedSessionMappings[key]) {
          inheritedSessionMappings[key] = destination;
        }
      }
    }
  }

  const effectivePartyMappings: Record<string, unknown> = {
    ...inheritedSessionMappings,
    ...(partyPlayerMappings && typeof partyPlayerMappings === "object"
      ? Object.fromEntries(
          Object.entries(partyPlayerMappings).map(([k, v]) => [
            normalizeName(k),
            v,
          ]),
        )
      : {}),
  };

  const preparedSessions = sessions.flatMap((session) => {
    if (!session.rawSessionData) return [];
    const parsed = parseSessionData(session.rawSessionData);
    if (typeof parsed === "string") return [];

    const sessionSpecific =
      session.playerMappings && typeof session.playerMappings === "object"
        ? session.playerMappings
        : {};

    const mergedMappings = {
      ...effectivePartyMappings,
      ...Object.fromEntries(
        Object.entries(sessionSpecific).map(([k, v]) => [normalizeName(k), v]),
      ),
    };

    const players = applyPartyPlayerMappings(
      parsed.players,
      currentNameMappings(parsed.players, mergedMappings, index),
    );

    return [
      {
        ...session,
        players,
        transfersData: calculateTransfers(players),
      },
    ];
  });

  return {
    sessions: preparedSessions,
    aggregatePlayers: applyPartyPlayerMappings(
      preparedSessions.flatMap((session) => session.players),
      undefined,
    ),
  };
}

export function calculateSessionSplitState(
  players: PlayerData[],
  removedNames: string[],
  expenses: Record<string, number>,
) {
  const activePlayers = players
    .filter((player) => !removedNames.includes(player.name))
    .map((player) => ({
      ...player,
      enabled: true,
      balance: player.balance - (expenses[player.name] || 0),
    }));
  const removedPlayers = players
    .filter((player) => removedNames.includes(player.name))
    .map((player) => ({ ...player, enabled: false }));

  let transfersData: CalculatorTransfer = { transfers: [], profitEach: 0 };
  if (activePlayers.length > 0) {
    transfersData = calculateTransfers(
      players.map((player) => {
        const isRemoved = removedNames.includes(player.name);
        return {
          ...player,
          enabled: !isRemoved,
          balance:
            player.balance - (isRemoved ? 0 : expenses[player.name] || 0),
        };
      }),
    );
  }

  return {
    activePlayers,
    removedPlayers,
    transfersData,
    fairShare:
      activePlayers.length > 0 ? Math.round(transfersData.profitEach) : 0,
  };
}
