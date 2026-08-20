import type { ProgressionMetrics } from "@tibiarise/shared";

export type BadgeId =
  | "sem_intervalo"
  | "presenca"
  | "ascensao"
  | "a_grande_conta"
  | "predador";

export type BadgeRarity = "common" | "rare" | "epic" | "legendary";
export type BadgeTier =
  | "none"
  | "novato"
  | "cacador"
  | "veterano"
  | "mestre"
  | "lendario";

export type Badge = {
  id: BadgeId;
  rarity: BadgeRarity;
  tier: BadgeTier;
  current: number;
  threshold: number;
  progress: number;
  unlocked: boolean;
  /**
   * The data cannot support this badge yet, so no tier is claimed and no
   * progress is implied. Distinct from "locked": locked means measured and
   * short of the first threshold, this means not measurable.
   */
  insufficientData: boolean;
};

/**
 * Coverage a ratio-of-average badge needs before it can claim a tier.
 *
 * Without this, one active day beside 29 idle ones produced a ratio of exactly
 * 30 and awarded the top tier for inactivity — the loudest possible way for a
 * progression tracker to contradict itself.
 */
const RATIO_MIN_ACTIVE_DAYS = 7;
const RATIO_MIN_SPAN_DAYS = 14;

/**
 * Achievement tiers, derived from `ProgressionMetrics` and nothing else.
 *
 * This module used to take the raw `CharacterData` and do its own arithmetic
 * over the experience table: dividing by row count instead of calendar span,
 * treating `pagination.total` as days, treating `slice(0, 7)` as a week, and
 * trusting a stored experience total that `progressionMetrics` explicitly
 * refuses to trust. Every one of those is a figure the shared derivation
 * already computes correctly, so the arithmetic here is now only threshold
 * comparison.
 *
 * A metric that comes back null yields `insufficientData`, never a zero
 * dressed up as a measurement.
 */
export function calculateBadges(metrics: ProgressionMetrics): Badge[] {
  // Sem Intervalo — consecutive days of positive gain.
  const streakInfo = getTierInfo(
    metrics.streak,
    { novato: 7, cacador: 30, veterano: 90, mestre: 180, lendario: 365 },
    "epic",
    "sem_intervalo",
  );

  // Presença — days we actually hold a gain for, across the whole history.
  const daysInfo = getTierInfo(
    metrics.totalTrackedDays,
    { novato: 15, cacador: 60, veterano: 150, mestre: 365, lendario: 730 },
    "common",
    "presenca",
  );

  // Ascensão — levels gained over the last seven calendar days.
  const ascensaoInfo = getTierInfo(
    metrics.weeklyLevelsGained,
    { novato: 1, cacador: 2, veterano: 3, mestre: 5, lendario: 10 },
    "rare",
    "ascensao",
  );

  // A Grande Conta — accumulated experience. This reads `stored` rather than
  // `trusted` on purpose: lifetime XP only increases, so a stored total that
  // predates the live level understates the tier but never overstates it, and
  // these thresholds are decades of play apart. The trusted total is for
  // differences, not thresholds.
  const grandAccountInfo = getTierInfo(
    metrics.storedTotalExperience,
    {
      novato: 100_000_000,
      cacador: 1_000_000_000,
      veterano: 10_000_000_000,
      mestre: 50_000_000_000,
      lendario: 100_000_000_000,
    },
    "legendary",
    "a_grande_conta",
  );

  // Predador — best day against the window's daily average. Gated behind real
  // coverage so a single spike cannot tier on its own.
  const hasRatioCoverage =
    metrics.activeDays >= RATIO_MIN_ACTIVE_DAYS &&
    metrics.spanDays >= RATIO_MIN_SPAN_DAYS;
  const hunterInfo = getTierInfo(
    hasRatioCoverage ? metrics.bestDayRatio : null,
    { novato: 2, cacador: 4, veterano: 8, mestre: 15, lendario: 30 },
    "epic",
    "predador",
  );

  return [streakInfo, daysInfo, ascensaoInfo, grandAccountInfo, hunterInfo];
}

function getTierInfo(
  current: number | null,
  tiers: {
    novato: number;
    cacador: number;
    veterano: number;
    mestre: number;
    lendario: number;
  },
  rarity: BadgeRarity,
  id: BadgeId,
): Badge {
  if (current === null) {
    return {
      id,
      rarity,
      tier: "none",
      current: 0,
      threshold: tiers.novato,
      progress: 0,
      unlocked: false,
      insufficientData: true,
    };
  }

  let tier: BadgeTier = "none";
  let threshold = tiers.novato;
  let progress = 0;
  let unlocked = false;

  if (current >= tiers.lendario) {
    tier = "lendario";
    threshold = tiers.lendario;
    progress = 1.0;
    unlocked = true;
  } else if (current >= tiers.mestre) {
    tier = "mestre";
    threshold = tiers.lendario;
    progress =
      (current - tiers.mestre) / Math.max(tiers.lendario - tiers.mestre, 1);
    unlocked = true;
  } else if (current >= tiers.veterano) {
    tier = "veterano";
    threshold = tiers.mestre;
    progress =
      (current - tiers.veterano) / Math.max(tiers.mestre - tiers.veterano, 1);
    unlocked = true;
  } else if (current >= tiers.cacador) {
    tier = "cacador";
    threshold = tiers.veterano;
    progress =
      (current - tiers.cacador) / Math.max(tiers.veterano - tiers.cacador, 1);
    unlocked = true;
  } else if (current >= tiers.novato) {
    tier = "novato";
    threshold = tiers.cacador;
    progress =
      (current - tiers.novato) / Math.max(tiers.cacador - tiers.novato, 1);
    unlocked = true;
  } else {
    threshold = tiers.novato;
    progress = tiers.novato > 0 ? current / tiers.novato : 0;
  }

  return {
    id,
    rarity,
    tier,
    current: Math.round(current * 100) / 100,
    threshold,
    progress: Math.max(0, Math.min(1, progress)),
    unlocked,
    insufficientData: false,
  };
}
