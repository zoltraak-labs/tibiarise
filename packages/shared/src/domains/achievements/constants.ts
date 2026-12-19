export const BADGE_TIER_ORDER = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
] as const;

export type BadgeTier = (typeof BADGE_TIER_ORDER)[number];
export type RankedTier = Exclude<BadgeTier, "none">;

export const PERFORMANCE_BADGE_IDS = ["predador", "ascensao", "elite"] as const;
export const COLLECTION_BADGE_IDS = [
  "a_grande_conta",
  "presenca",
  "sem_intervalo",
  "cacador_de_ouro",
  "forca_do_grupo",
] as const;

export type PerformanceBadgeId = (typeof PERFORMANCE_BADGE_IDS)[number];
export type CollectionBadgeId = (typeof COLLECTION_BADGE_IDS)[number];
export type BadgeId = PerformanceBadgeId | CollectionBadgeId;
export type BadgeCategory = "desempenho" | "colecao";

/** Display order of the eight achievements. */
export const BADGE_ORDER: readonly BadgeId[] = [
  ...PERFORMANCE_BADGE_IDS,
  ...COLLECTION_BADGE_IDS,
];

export function badgeCategory(id: BadgeId): BadgeCategory {
  return (PERFORMANCE_BADGE_IDS as readonly string[]).includes(id)
    ? "desempenho"
    : "colecao";
}

export type TierLimits = Record<RankedTier, number>;

/** Party hunts per Força do Grupo tier, shared with the party panel. */
export const GROUP_STRENGTH_TIERS: TierLimits = {
  novato: 5,
  cacador: 25,
  veterano: 100,
  mestre: 250,
  lendario: 500,
};

/** Absolute thresholds of the five collection achievements. */
export const COLLECTION_TIERS: Record<CollectionBadgeId, TierLimits> = {
  a_grande_conta: {
    novato: 100_000_000,
    cacador: 2_000_000_000,
    veterano: 15_000_000_000,
    mestre: 50_000_000_000,
    lendario: 150_000_000_000,
  },
  presenca: {
    novato: 30,
    cacador: 90,
    veterano: 200,
    mestre: 400,
    lendario: 800,
  },
  sem_intervalo: {
    novato: 7,
    cacador: 30,
    veterano: 90,
    mestre: 180,
    lendario: 365,
  },
  cacador_de_ouro: {
    novato: 10_000_000,
    cacador: 100_000_000,
    veterano: 1_000_000_000,
    mestre: 5_000_000_000,
    lendario: 20_000_000_000,
  },
  forca_do_grupo: GROUP_STRENGTH_TIERS,
};

/** Top share of the cohort needed for each performance tier. */
export const PERCENTILE_TIERS: TierLimits = {
  novato: 0.5,
  cacador: 0.25,
  veterano: 0.1,
  mestre: 0.03,
  lendario: 0.01,
};

export const MIN_COHORT_SIZE = 100;
/** Level band of a cohort: the character's level ±10%. */
export const COHORT_LEVEL_BAND = 0.1;

/**
 * A cohort that has fewer than MIN_COHORT_SIZE characters is widened step by
 * step until it has enough: first the level band (±20%, ±35%, ±50%) inside
 * the vocation, then every vocation of the same PvP family. The first step
 * that reaches the minimum wins.
 */
export const COHORT_WIDEN_STEPS: readonly {
  /** Level band as a whole percent (10 = ±10%). */
  bandPct: number;
  anyVocation: boolean;
}[] = [
  { bandPct: 10, anyVocation: false },
  { bandPct: 20, anyVocation: false },
  { bandPct: 35, anyVocation: false },
  { bandPct: 50, anyVocation: false },
  { bandPct: 10, anyVocation: true },
  { bandPct: 20, anyVocation: true },
];

/** Tracked server saves needed before Mestre / Lendário can be saved. */
export const MIN_TRACKED_DAYS: Record<"mestre" | "lendario", number> = {
  mestre: 30,
  lendario: 90,
};

export const HARDCORE_OUTLIER_FACTOR = 3;
export const OUTLIER_WINDOW_DAYS = 30;
export const OUTLIER_MIN_XP_DAYS = 7;
export const ELITE_WINDOW = 10;
export const ASCENSAO_WINDOW_DAYS = 7;
export const PREDADOR_HARDCORE_TOP_DAYS = 3;

export type PvpFamily = "hardcore" | "regular";
export type VocationFamily =
  | "knight"
  | "paladin"
  | "sorcerer"
  | "druid"
  | "monk";

/** Hardcore PvP and Retro Hardcore PvP are `hardcore`; every other world is `regular`. */
export function pvpFamilyOf(pvpType: string | null | undefined): PvpFamily {
  return /hardcore/i.test(pvpType ?? "") ? "hardcore" : "regular";
}

/** Base and promoted vocations share a family ("Elite Knight" is `knight`). */
export function vocationFamilyOf(
  vocation: string | null | undefined,
): VocationFamily | null {
  const value = (vocation ?? "").toLowerCase();
  if (value.includes("knight")) return "knight";
  if (value.includes("paladin")) return "paladin";
  if (value.includes("sorcerer")) return "sorcerer";
  if (value.includes("druid")) return "druid";
  if (value.includes("monk")) return "monk";
  return null;
}

/** Level range of a cohort, with the current level on both sides. */
export function cohortLevelRange(
  level: number,
  band: number = COHORT_LEVEL_BAND,
): { min: number; max: number } {
  return {
    min: level * (1 - band),
    max: level * (1 + band),
  };
}
