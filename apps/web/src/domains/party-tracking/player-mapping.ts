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

export function findUnrecognizedPlayerNames(
  players: PlayerData[],
  partyMemberNames: string[],
) {
  const memberNames = new Set(partyMemberNames.map(normalizeName));

  return players
    .map((player) => player.name)
    .filter((name) => !memberNames.has(normalizeName(name)));
}

export function getPlayerMappingOptions(
  partyMemberNames: string[],
  guestLabel: string,
) {
  return [
    { value: UNASSIGNED_PLAYER_MAPPING, label: guestLabel },
    ...partyMemberNames.map((name) => ({ value: name, label: name })),
  ];
}

export function validatePartyPlayerMappings(
  players: PlayerData[],
  partyMemberNames: string[],
  mappings: Record<string, string> | undefined,
) {
  if (!mappings) return undefined;

  const playersByName = new Map(
    players.map((player) => [normalizeName(player.name), player.name]),
  );
  const membersByName = new Map(
    partyMemberNames.map((name) => [normalizeName(name), name]),
  );
  const validatedMappings: Record<string, string> = {};

  for (const [source, destination] of Object.entries(mappings)) {
    if (!destination) continue;

    const sourceName = playersByName.get(normalizeName(source));
    const destinationName = membersByName.get(normalizeName(destination));

    if (!sourceName || membersByName.has(normalizeName(source))) {
      throw new Error(`Invalid player mapping source: ${source}`);
    }
    if (!destinationName) {
      throw new Error(`Invalid player mapping destination: ${destination}`);
    }

    validatedMappings[sourceName] = destinationName;
  }

  return Object.keys(validatedMappings).length > 0
    ? validatedMappings
    : undefined;
}

export function applyPartyPlayerMappings(
  players: PlayerData[],
  mappings: Record<string, string> | null | undefined,
) {
  const destinationsBySource = new Map(
    Object.entries(mappings ?? {}).map(([source, destination]) => [
      normalizeName(source),
      destination,
    ]),
  );
  const playersByName = new Map<string, PlayerData>();

  for (const player of players) {
    const mappedName =
      destinationsBySource.get(normalizeName(player.name)) || player.name;
    const key = normalizeName(mappedName);
    const existing = playersByName.get(key);

    if (!existing) {
      playersByName.set(key, { ...player, name: mappedName });
      continue;
    }

    existing.loot += player.loot;
    existing.supplies += player.supplies;
    existing.balance += player.balance;
    existing.damage += player.damage;
    existing.healing += player.healing;
    existing.enabled = existing.enabled || player.enabled;
  }

  return [...playersByName.values()];
}

type HuntSessionWithRawData = {
  rawSessionData: string | null;
  playerMappings: Record<string, string> | null;
};

export function prepareMappedHuntSessions<T extends HuntSessionWithRawData>(
  sessions: T[],
) {
  const preparedSessions = sessions.flatMap((session) => {
    if (!session.rawSessionData) return [];
    const parsed = parseSessionData(session.rawSessionData);
    if (typeof parsed === "string") return [];

    const players = applyPartyPlayerMappings(
      parsed.players,
      session.playerMappings,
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
