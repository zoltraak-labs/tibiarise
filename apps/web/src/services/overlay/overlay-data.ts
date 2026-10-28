import type { CharacterProfileData } from "@/models/character-data.model";
import { type BadgeTier, calculateBadges } from "@/utils/calculate-badges";
import { levelExperience } from "@/utils/level-formulae";

export type OverlayPayload = {
  name: string;
  level: number;
  /** Progress from the current level to the next, 0–100. */
  percentToNext: number;
  /** XP gained on the latest snapshot day. */
  lastDayXp: number | null;
  goal: { level: number; days: number | null };
  latestAchievement: { id: string; tier: BadgeTier } | null;
  personalRecord: { xp: number; date: string } | null;
};

const TIER_ORDER: BadgeTier[] = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];

/** Builds the overlay numbers from the public character profile. Nothing is estimated beyond the goal's day count. */
export function buildOverlayPayload(
  profile: CharacterProfileData,
): OverlayPayload {
  const { character, experienceTable, bestDayEver } = profile;
  const latest = experienceTable[0];
  const current = levelExperience(character.level);
  const next = levelExperience(character.level + 1);
  const total = latest?.totalExperience ?? 0;
  const percentToNext =
    next > current
      ? Math.min(Math.max(((total - current) / (next - current)) * 100, 0), 100)
      : 0;

  const last30 = experienceTable.slice(0, 30);
  const average = last30.length
    ? last30.reduce((sum, day) => sum + day.experience, 0) / last30.length
    : 0;
  const remaining = next - total;
  const days =
    average > 0 && remaining > 0 ? Math.ceil(remaining / average) : null;

  const badges = calculateBadges(profile).filter(
    (badge) => badge.tier !== "none",
  );
  const latestAchievement = badges.reduce<{
    id: string;
    tier: BadgeTier;
  } | null>(
    (best, badge) =>
      !best || TIER_ORDER.indexOf(badge.tier) > TIER_ORDER.indexOf(best.tier)
        ? { id: badge.id, tier: badge.tier }
        : best,
    null,
  );

  return {
    name: character.name,
    level: character.level,
    percentToNext,
    lastDayXp: latest ? latest.experience : null,
    goal: { level: character.level + 1, days },
    latestAchievement,
    personalRecord: bestDayEver
      ? { xp: bestDayEver.xp, date: String(bestDayEver.date) }
      : null,
  };
}
