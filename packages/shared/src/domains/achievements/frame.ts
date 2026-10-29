import {
  BADGE_TIER_ORDER,
  type BadgeCategory,
  type BadgeId,
  type BadgeTier,
  type RankedTier,
} from "./constants";
import { tierRank } from "./tiers";

export interface FrameBadge {
  id: BadgeId;
  tier: BadgeTier;
  category: BadgeCategory;
  /** 0..1 towards the badge's own next tier. */
  progress?: number;
  /** Locked and hidden (private profit) achievements never count. */
  locked?: boolean;
  hidden?: boolean;
}

/** Achievements a frame tier needs at or above that tier. */
export const FRAME_REQUIRED: Record<RankedTier, number> = {
  novato: 1,
  cacador: 3,
  veterano: 3,
  mestre: 3,
  lendario: 3,
};

function counted(badges: FrameBadge[]): FrameBadge[] {
  return badges.filter((badge) => !badge.locked && !badge.hidden);
}

function countAtOrAbove(badges: FrameBadge[], tier: BadgeTier): number {
  return badges.filter((badge) => tierRank(badge.tier) >= tierRank(tier))
    .length;
}

function hasPerformanceAt(badges: FrameBadge[], tier: BadgeTier): boolean {
  return badges.some(
    (badge) =>
      badge.category === "desempenho" && tierRank(badge.tier) >= tierRank(tier),
  );
}

function meetsTier(badges: FrameBadge[], tier: RankedTier): boolean {
  if (countAtOrAbove(badges, tier) < FRAME_REQUIRED[tier]) return false;
  return tier !== "lendario" || hasPerformanceAt(badges, "lendario");
}

/**
 * Frame of a character: the highest tier held in at least three achievements
 * (one is enough for Novato). Lendário also needs a performance achievement
 * at Lendário; without it the frame falls back to Mestre.
 */
export function getFrameTier(badges: FrameBadge[]): BadgeTier {
  const list = counted(badges);
  for (let i = BADGE_TIER_ORDER.length - 1; i >= 1; i--) {
    const tier = BADGE_TIER_ORDER[i] as RankedTier;
    if (meetsTier(list, tier)) return tier;
  }
  return "none";
}

export interface FrameProgress {
  current: BadgeTier;
  next: RankedTier | null;
  needed: number;
  /** Achievements already at or above the next frame tier. */
  have: number;
  /** Lendário also needs a performance achievement and none is there yet. */
  needsPerformance: boolean;
  /** Achievements below the next tier, closest first. */
  closest: { id: BadgeId; tier: BadgeTier; progress: number }[];
}

export function getFrameProgress(badges: FrameBadge[]): FrameProgress {
  const list = counted(badges);
  const current = getFrameTier(badges);
  const next = BADGE_TIER_ORDER[tierRank(current) + 1] as
    | RankedTier
    | undefined;
  if (!next) {
    return {
      current,
      next: null,
      needed: 0,
      have: 0,
      needsPerformance: false,
      closest: [],
    };
  }
  const closest = list
    .filter((badge) => tierRank(badge.tier) < tierRank(next))
    .map((badge) => ({
      id: badge.id,
      tier: badge.tier,
      progress: badge.progress ?? 0,
      score: tierRank(badge.tier) + (badge.progress ?? 0),
    }))
    .sort((a, b) => b.score - a.score)
    .map(({ id, tier, progress }) => ({ id, tier, progress }));
  return {
    current,
    next,
    needed: FRAME_REQUIRED[next],
    have: countAtOrAbove(list, next),
    needsPerformance:
      next === "lendario" && !hasPerformanceAt(list, "lendario"),
    closest,
  };
}
