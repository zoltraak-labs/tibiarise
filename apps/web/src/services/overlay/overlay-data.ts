import type { CharacterData } from "@/models/character-data.model";
import {
  type BadgeTier,
  calculateBadges,
  frameTierOf,
} from "@/utils/calculate-badges";
import { levelExperience } from "@/utils/level-formulae";

export type OverlayPayload = {
  name: string;
  vocation: string;
  world: string;
  avatarUrl: string | null;
  /** Highest achievement tier the character holds; drives the frame. */
  frameTier: BadgeTier;
  level: number;
  /** Progress from the current level to the next, 0–100. */
  percentToNext: number;
  /** XP gained on the latest snapshot day. */
  lastDayXp: number | null;
  /** Next round level (1400 for 1367), with the XP progress from the previous round level. */
  goal: {
    level: number;
    remainingLevels: number;
    progress: number;
    days: number | null;
  };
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
export function buildOverlayPayload(profile: CharacterData): OverlayPayload {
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
  const goalLevel = Math.floor(character.level / 100) * 100 + 100;
  const goalFloor = levelExperience(goalLevel - 100);
  const goalExperience = levelExperience(goalLevel);
  const remaining = goalExperience - total;
  const days =
    average > 0 && remaining > 0 ? Math.ceil(remaining / average) : null;
  const goalProgress =
    goalExperience > goalFloor
      ? Math.min(
          Math.max((total - goalFloor) / (goalExperience - goalFloor), 0),
          1,
        ) * 100
      : 0;

  const allBadges = calculateBadges(profile);
  const badges = allBadges.filter((badge) => badge.tier !== "none");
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
    vocation: character.vocation,
    world: character.world,
    avatarUrl: character.images?.avatarUrl ?? null,
    frameTier: frameTierOf(allBadges),
    level: character.level,
    percentToNext,
    lastDayXp: latest ? latest.experience : null,
    goal: {
      level: goalLevel,
      remainingLevels: goalLevel - character.level,
      progress: goalProgress,
      days,
    },
    latestAchievement,
    personalRecord: bestDayEver
      ? { xp: bestDayEver.xp, date: String(bestDayEver.date) }
      : null,
  };
}
