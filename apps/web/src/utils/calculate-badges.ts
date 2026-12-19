import {
  BADGE_ORDER,
  type BadgeCategory,
  type BadgeId,
  type BadgeTier,
  badgeCategory,
  COLLECTION_TIERS,
  type CollectionBadgeId,
  collectionProgress,
  type FrameBadge,
  GROUP_STRENGTH_TIERS,
  getFrameProgress,
  getFrameTier,
  percentileProgress,
  tierRank,
} from "@tibiarise/shared";
import type {
  CharacterData,
  PersistedAchievement,
} from "@/models/character-data.model";

export type { BadgeId, BadgeTier };
export { GROUP_STRENGTH_TIERS };

export type Badge = {
  id: BadgeId;
  category: BadgeCategory;
  tier: BadgeTier;
  /** Best mark: the value the tier was earned with. */
  current: number;
  /** Limit of the next tier (a top share, as 0.03, for performance). */
  threshold: number;
  /** 0..1 towards the next tier. */
  progress: number;
  /** Holds a tier (not "none"). */
  unlocked: boolean;
  /** No mark can be computed yet: too few characters to compare, or hunts. */
  locked: boolean;
  lock: PersistedAchievement["lock"];
  missing: number | null;
  bestAt: string | null;
  percentile: number | null;
  cohortSize: number | null;
  currentPercentile: number | null;
  widened: PersistedAchievement["widened"];
};

function toBadge(item: PersistedAchievement): Badge {
  const category = badgeCategory(item.id);
  const performance = category === "desempenho";
  const progress =
    performance && (item.percentile ?? item.currentPercentile) !== null
      ? percentileProgress(
          (item.percentile ?? item.currentPercentile) as number,
          item.tier,
        )
      : performance
        ? { threshold: 0.5, progress: 0 }
        : collectionProgress(
            item.bestValue,
            item.tier,
            COLLECTION_TIERS[item.id as CollectionBadgeId],
          );
  return {
    id: item.id,
    category,
    tier: item.tier,
    current: item.bestValue,
    threshold: progress.threshold,
    progress: progress.progress,
    unlocked: item.tier !== "none",
    locked: item.tier === "none" && item.lock !== null,
    lock: item.lock,
    missing: item.missing,
    bestAt: item.bestAt,
    percentile: item.percentile,
    cohortSize: item.cohortSize,
    currentPercentile: item.currentPercentile,
    widened: item.widened,
  };
}

/**
 * Badges of a character, read from what the cron persisted. A missing row is
 * an achievement with no mark yet (tier "none"); Caçador de Ouro is simply not
 * in the list while the owner keeps profit private.
 */
export function calculateBadges(data: CharacterData): Badge[] {
  const achievements = data.achievements;
  if (!achievements) return [];
  const byId = new Map(achievements.items.map((item) => [item.id, item]));
  return BADGE_ORDER.filter(
    (id) => !(id === "cacador_de_ouro" && achievements.profitHidden),
  ).map((id) =>
    toBadge(
      byId.get(id) ?? {
        id,
        tier: "none",
        bestValue: 0,
        bestAt: null,
        percentile: null,
        cohortSize: null,
        currentPercentile: null,
        lock: null,
        widened: null,
        missing: null,
      },
    ),
  );
}

function frameInput(badges: Badge[]): FrameBadge[] {
  return badges.map((badge) => ({
    id: badge.id,
    tier: badge.tier,
    category: badge.category,
    progress: badge.progress,
    locked: badge.locked,
  }));
}

/** Profile frame: the tier held in at least three achievements. */
export function frameTierOf(badges: Badge[]): BadgeTier {
  return getFrameTier(frameInput(badges));
}

export function frameProgressOf(badges: Badge[]) {
  return getFrameProgress(frameInput(badges));
}

/** Badges ordered best tier first, display order breaking ties. */
export function sortByTier(badges: Badge[]): Badge[] {
  return [...badges].sort(
    (a, b) =>
      tierRank(b.tier) - tierRank(a.tier) ||
      BADGE_ORDER.indexOf(a.id) - BADGE_ORDER.indexOf(b.id),
  );
}
