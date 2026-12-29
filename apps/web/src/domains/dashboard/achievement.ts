import {
  BADGE_ORDER,
  type BadgeId,
  type BadgeTier,
  badgeCategory,
  COLLECTION_TIERS,
  type CollectionBadgeId,
  collectionProgress,
  type NextAchievement,
  nextTierOf,
  percentileProgress,
  type RankedTier,
} from "@tibiarise/shared";

export type AchievementRow = {
  badgeId: string;
  tier: string;
  bestValue: number;
  percentile: number | null;
};

/** The achievement closest to its next tier, for the suggestion cards. */
export function closestAchievement(
  rows: readonly AchievementRow[],
): (NextAchievement & { progress: number }) | null {
  let closest: (NextAchievement & { progress: number }) | null = null;
  for (const row of rows) {
    const badgeId = row.badgeId as BadgeId;
    // The streak has its own suggestion.
    if (!BADGE_ORDER.includes(badgeId) || badgeId === "sem_intervalo") continue;
    const tier = nextTierOf(row.tier as BadgeTier) as RankedTier | null;
    if (!tier) continue;
    const performance = badgeCategory(badgeId) === "desempenho";
    if (performance && row.percentile === null) continue;
    const { threshold, progress } = performance
      ? percentileProgress(row.percentile as number, row.tier as BadgeTier)
      : collectionProgress(
          row.bestValue,
          row.tier as BadgeTier,
          COLLECTION_TIERS[badgeId as CollectionBadgeId],
        );
    if (progress >= 1 || (closest && progress <= closest.progress)) continue;
    closest = {
      badgeId,
      tier,
      progress,
      threshold,
      current: performance ? (row.percentile as number) : row.bestValue,
      // Only total XP turns into hunting time.
      xpMissing:
        badgeId === "a_grande_conta"
          ? COLLECTION_TIERS.a_grande_conta[tier] - row.bestValue
          : null,
    };
  }
  return closest;
}
