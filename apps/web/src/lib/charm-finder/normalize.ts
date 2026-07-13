import {
  type NormalizedCreature,
  parseHp,
  parseModPercent,
} from "@tibiarise/shared/charms";
import type { TibiaWikiCreature } from "@/models/tibia-data.model";

/**
 * Normalizes creature data from TibiaWiki API format to the engine format.
 * Ignores mitigation, since community tools standardize on pre-mitigation.
 */
export function normalizeCreature(
  c: TibiaWikiCreature,
  name: string,
  kills: number,
): NormalizedCreature {
  return {
    name: name || c.name || c.actualname || "",
    kills: kills || 0,
    maxHp: parseHp(c.hp),
    mods: {
      physical: parseModPercent(c.physicalDmgMod),
      fire: parseModPercent(c.fireDmgMod),
      earth: parseModPercent(c.earthDmgMod),
      ice: parseModPercent(c.iceDmgMod),
      energy: parseModPercent(c.energyDmgMod),
      death: parseModPercent(c.deathDmgMod),
      holy: parseModPercent(c.holyDmgMod),
    },
  };
}
