import {
  BADGE_TIER_ORDER,
  type BadgeTier,
  MIN_TRACKED_DAYS,
  PERCENTILE_TIERS,
  type RankedTier,
  type TierLimits,
} from "./constants";

export function tierRank(tier: BadgeTier): number {
  return BADGE_TIER_ORDER.indexOf(tier);
}

export function maxTier(a: BadgeTier, b: BadgeTier): BadgeTier {
  return tierRank(a) >= tierRank(b) ? a : b;
}

export function nextTierOf(tier: BadgeTier): RankedTier | null {
  const next = BADGE_TIER_ORDER[tierRank(tier) + 1];
  return next && next !== "none" ? next : null;
}

/** Highest tier whose limit the value reaches (inclusive). */
export function tierForValue(value: number, limits: TierLimits): BadgeTier {
  let result: BadgeTier = "none";
  for (const tier of BADGE_TIER_ORDER) {
    if (tier !== "none" && value >= limits[tier]) result = tier;
  }
  return result;
}

/**
 * Tier of a "top X%" position. `percentile` is the top share of the cohort:
 * 0.021 is the top 2.1%, which is Mestre (top 3%) but not yet Lendário.
 */
export function tierForPercentile(percentile: number): BadgeTier {
  let result: BadgeTier = "none";
  for (const tier of BADGE_TIER_ORDER) {
    if (tier !== "none" && percentile <= PERCENTILE_TIERS[tier]) result = tier;
  }
  return result;
}

/** Mestre needs 30 tracked server saves and Lendário 90. */
export function capTierByTrackedDays(
  tier: BadgeTier,
  trackedDays: number,
): BadgeTier {
  if (tier === "lendario" && trackedDays < MIN_TRACKED_DAYS.lendario) {
    return trackedDays >= MIN_TRACKED_DAYS.mestre ? "mestre" : "veterano";
  }
  if (tier === "mestre" && trackedDays < MIN_TRACKED_DAYS.mestre) {
    return "veterano";
  }
  return tier;
}

export interface TierProgress {
  next: RankedTier | null;
  /** Limit of the next tier; the current tier's limit when it is the top. */
  threshold: number;
  /** 0..1 towards the next tier. */
  progress: number;
}

export function collectionProgress(
  value: number,
  tier: BadgeTier,
  limits: TierLimits,
): TierProgress {
  const next = nextTierOf(tier);
  if (!next) return { next: null, threshold: limits.lendario, progress: 1 };
  const floor = tier === "none" ? 0 : limits[tier as RankedTier];
  const span = Math.max(limits[next] - floor, 1);
  return {
    next,
    threshold: limits[next],
    progress: Math.max(0, Math.min(1, (value - floor) / span)),
  };
}

/** Progress on a log scale between two percentile limits. */
export function percentileProgress(
  percentile: number,
  tier: BadgeTier,
): TierProgress {
  const next = nextTierOf(tier);
  if (!next)
    return { next: null, threshold: PERCENTILE_TIERS.lendario, progress: 1 };
  const target = PERCENTILE_TIERS[next];
  const from = tier === "none" ? 1 : PERCENTILE_TIERS[tier as RankedTier];
  const p = Math.max(percentile, 1e-9);
  const progress = Math.log(from / p) / Math.log(from / target);
  return {
    next,
    threshold: target,
    progress: Math.max(0, Math.min(1, progress)),
  };
}
