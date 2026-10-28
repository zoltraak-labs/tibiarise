import { getCharacterProfile } from "@/services/character/get-character-profile";
import { type BadgeTier, calculateBadges } from "@/utils/calculate-badges";

const TIER_ORDER: BadgeTier[] = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];

/**
 * Highest achievement tier of each character, which drives its profile frame.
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
      const best = calculateBadges(profile).reduce<BadgeTier>(
        (top, badge) =>
          TIER_ORDER.indexOf(badge.tier) > TIER_ORDER.indexOf(top)
            ? badge.tier
            : top,
        "none",
      );
      return [name, best];
    }),
  );
  return new Map(entries);
}
