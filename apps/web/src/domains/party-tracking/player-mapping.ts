import type { PlayerData } from "@/services/loot-split/parse-players-data";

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
