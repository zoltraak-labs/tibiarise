import type { PlayerData } from "./parse-players-data";

const normalizeName = (name: string) => name.trim().toLocaleLowerCase();

export function applyPlayerMappings(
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
