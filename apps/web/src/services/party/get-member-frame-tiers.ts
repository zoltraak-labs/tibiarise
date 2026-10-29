import { getCharacterProfile } from "@/services/character/get-character-profile";
import {
  type BadgeTier,
  calculateBadges,
  frameTierOf,
} from "@/utils/calculate-badges";

/**
 * Profile frame of each character: the tier it holds in three achievements.
 * Uses the same cached profile as the character page; a character whose
 * profile can't be loaded falls back to "none" (plain frame).
 */
export async function getMemberFrameTiers(
  names: string[],
): Promise<Map<string, BadgeTier>> {
  const entries = await Promise.all(
    names.map(async (name): Promise<[string, BadgeTier]> => {
      const profile = await getCharacterProfile(name).catch(() => null);
      if (!profile) return [name, "none"];
      const best = frameTierOf(calculateBadges(profile));
      return [name, best];
    }),
  );
  return new Map(entries);
}
