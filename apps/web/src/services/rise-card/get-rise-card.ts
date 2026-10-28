import {
  buildRiseCard,
  buildWeeklyRecap,
  type RiseCardData,
  type WeeklyRecap,
} from "@/domains/rise-card";
import type { CharacterProfileData } from "@/models/character-data.model";
import { getCharacterProfile } from "@/services/character/get-character-profile";

export type RiseCardBundle = {
  profile: CharacterProfileData;
  card: RiseCardData;
  recap: WeeklyRecap | null;
};

/** The card and the weekly recap, built from the cached public profile. */
export async function getRiseCard(
  name: string,
): Promise<RiseCardBundle | null> {
  const profile = await getCharacterProfile(name);
  if (!profile) return null;
  return {
    profile,
    card: buildRiseCard(profile),
    recap: buildWeeklyRecap(profile),
  };
}
