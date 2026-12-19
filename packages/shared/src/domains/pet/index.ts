import type { BadgeId, BadgeTier } from "../achievements";

/**
 * Riselings: the pet each account raises with Sparks. Pure rules only. The
 * cron, the site and the Companion summary import from here; Prisma, routes
 * and rendering stay in adapters (ADR 0001).
 */

export const PET_SPECIES = ["brie", "pipo", "brasa", "musgo", "bo"] as const;
export type PetSpecies = (typeof PET_SPECIES)[number];

export const PET_STAGES = ["egg", "baby", "young", "adult"] as const;
export type PetStage = (typeof PET_STAGES)[number];

export const PET_MOODS = [
  "comendo",
  "trofeu",
  "radiante",
  "chamas",
  "curativo",
  "normal",
  "cochilando",
] as const;
export type PetMood = (typeof PET_MOODS)[number];

/** Moods a cycle can produce. `comendo` is a per-visit UI state. */
export type CycleMood = Exclude<PetMood, "comendo">;

export type PetAction = "idle" | "hatch" | "evolve" | "feed" | "walk" | "tray";

export const MAX_SPARKS_PER_CYCLE = 30;
export const MAX_COMPANION_SPARKS = 5;
export const MAX_STREAK_SPARKS = 5;
export const PRESENCE_SPARKS = 10;
export const PERFORMANCE_BASE = 5;
export const PERFORMANCE_RATIO_CAP = 2;
/** Snapshots a character needs before its 30-cycle average means anything. */
export const MIN_AVERAGE_SNAPSHOTS = 3;
export const STREAK_CYCLES_PER_SPARK = 7;
export const YOUNG_LEVEL = 10;
export const ADULT_LEVEL = 30;
export const AURA_LEVEL = 60;
export const MAX_VISIBLE_ACCESSORIES = 2;
/** Cycles with no sparks in a row before the welcome-back banner shows. */
export const WELCOME_BACK_CYCLES = 3;

export function isPetSpecies(value: unknown): value is PetSpecies {
  return (PET_SPECIES as readonly unknown[]).includes(value);
}

export interface CycleCharacterInput {
  /** Signed XP Gain of the closed cycle. */
  gain: number;
  /** Server-save cycles the gain covers. Above 1 means missing snapshots. */
  span: number;
  /** 30-cycle average gain per cycle, null when unknown. */
  average30: number | null;
  /** Snapshots behind the average. */
  snapshots: number;
  /** Progression Streak ending at the cycle. */
  streak: number;
}

export interface SparksForCycleInput {
  characters: CycleCharacterInput[];
  /** Live Companion events of the cycle (imported backfill excluded). */
  companion: { levelUps: number; bosses: number };
}

export interface SparksBreakdown {
  presence: number;
  performance: number;
  companion: number;
  streak: number;
}

export interface SparksForCycleResult {
  total: number;
  breakdown: SparksBreakdown;
  /** Index in `characters` of the best character, null when none gained. */
  characterIndex: number | null;
  /** Best character's ratio to its own average (1 without a valid average). */
  ratio: number | null;
}

function gainPerCycle(character: CycleCharacterInput): number {
  if (!Number.isFinite(character.gain) || character.gain <= 0) return 0;
  return character.gain / Math.max(1, character.span);
}

function ratioOf(character: CycleCharacterInput, perCycle: number): number {
  const average = character.average30;
  if (
    average === null ||
    !Number.isFinite(average) ||
    average <= 0 ||
    character.snapshots < MIN_AVERAGE_SNAPSHOTS
  ) {
    return 1;
  }
  return perCycle / average;
}

/**
 * Sparks one account earns for one closed Server-Save Cycle. The best
 * character counts, never the sum, and the ratio caps at 2x, so alts and
 * power leveling do not speed the pet up.
 */
export function sparksForCycle(
  input: SparksForCycleInput,
): SparksForCycleResult {
  let characterIndex: number | null = null;
  let bestRatio = -Infinity;
  input.characters.forEach((character, index) => {
    const perCycle = gainPerCycle(character);
    if (perCycle <= 0) return;
    const ratio = ratioOf(character, perCycle);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      characterIndex = index;
    }
  });

  const best =
    characterIndex === null ? null : input.characters[characterIndex];
  const presence = best ? PRESENCE_SPARKS : 0;
  const performance = best
    ? Math.round(PERFORMANCE_BASE * Math.min(PERFORMANCE_RATIO_CAP, bestRatio))
    : 0;
  const companion = Math.min(
    MAX_COMPANION_SPARKS,
    Math.max(0, input.companion.levelUps) +
      2 * Math.max(0, input.companion.bosses),
  );
  const streak = best
    ? Math.min(
        MAX_STREAK_SPARKS,
        Math.floor(Math.max(0, best.streak) / STREAK_CYCLES_PER_SPARK),
      )
    : 0;
  const breakdown = { presence, performance, companion, streak };
  return {
    total: Math.min(
      MAX_SPARKS_PER_CYCLE,
      presence + performance + companion + streak,
    ),
    breakdown,
    characterIndex,
    ratio: best ? bestRatio : null,
  };
}

/**
 * Sparks gathered to reach level `n`: n² + 10n. Level 1 is the hatch, so it
 * starts at 0 sparks and level 2 at 24, instead of the 11 the formula gives.
 */
export function sparksForLevel(level: number): number {
  if (level <= 1) return 0;
  return level * level + 10 * level;
}

export function levelFromSparks(sparks: number): number {
  const total = Math.max(0, Math.floor(sparks));
  let level = Math.max(1, Math.floor(-5 + Math.sqrt(25 + total)));
  while (sparksForLevel(level + 1) <= total) level += 1;
  while (level > 1 && sparksForLevel(level) > total) level -= 1;
  return level;
}

export function sparksToNextLevel(sparks: number): number {
  const total = Math.max(0, Math.floor(sparks));
  return sparksForLevel(levelFromSparks(total) + 1) - total;
}

export interface LevelProgress {
  level: number;
  /** Sparks inside the current level. */
  into: number;
  /** Sparks the current level costs. */
  span: number;
  /** 0 to 1. */
  ratio: number;
}

export function levelProgress(sparks: number): LevelProgress {
  const total = Math.max(0, Math.floor(sparks));
  const level = levelFromSparks(total);
  const floor = sparksForLevel(level);
  const span = sparksForLevel(level + 1) - floor;
  const into = total - floor;
  return { level, into, span, ratio: span > 0 ? into / span : 0 };
}

export function stageFor(
  level: number,
  hasLegendary: boolean,
  hatched = true,
): { stage: PetStage; aura: boolean } {
  if (!hatched) return { stage: "egg", aura: false };
  const stage: PetStage =
    level >= ADULT_LEVEL ? "adult" : level >= YOUNG_LEVEL ? "young" : "baby";
  return { stage, aura: level >= AURA_LEVEL || hasLegendary };
}

export interface MoodInput {
  gain: number;
  /** Best character ratio to its own average, null when unknown. */
  ratio: number | null;
  bossDefeated: boolean;
  streak: number;
  died: boolean;
  /** The owner chose to show deaths on the pet. */
  showDeathMood: boolean;
}

/**
 * Mood of a closed cycle. `comendo` is decided by the UI on the first visit
 * after the save and sits above all of these.
 */
export function moodFor(input: MoodInput): CycleMood {
  if (input.bossDefeated) return "trofeu";
  if (input.ratio !== null && input.gain > 0 && input.ratio > 1) {
    return "radiante";
  }
  if (input.streak >= STREAK_CYCLES_PER_SPARK && input.gain > 0)
    return "chamas";
  if (input.died && input.showDeathMood) return "curativo";
  return input.gain > 0 ? "normal" : "cochilando";
}

/** Egg crack stage, 0 to 3, following the verification flow. */
export function crackLevel(input: {
  hasPendingVerification: boolean;
  codeCopied?: boolean;
  pasted?: boolean;
}): 0 | 1 | 2 | 3 {
  if (!input.hasPendingVerification) return 0;
  if (input.pasted) return 3;
  if (input.codeCopied) return 2;
  return 1;
}

export type AccessoryMaterial = "wood" | "iron" | "silver" | "gold" | "crystal";

const MATERIAL_BY_TIER: Record<
  Exclude<BadgeTier, "none">,
  AccessoryMaterial
> = {
  novato: "wood",
  cacador: "iron",
  veterano: "silver",
  mestre: "gold",
  lendario: "crystal",
};

export function accessoryMaterial(tier: BadgeTier): AccessoryMaterial | null {
  return tier === "none" ? null : MATERIAL_BY_TIER[tier];
}

export const ACCESSORY_BY_BADGE: Record<BadgeId, string> = {
  predador: "fang-necklace",
  ascensao: "tiny-wings",
  elite: "champion-sash",
  a_grande_conta: "record-scroll",
  presenca: "pocket-watch",
  sem_intervalo: "growing-scarf",
  cacador_de_ouro: "gold-pouch",
  forca_do_grupo: "party-pennant",
};

export function accessoryForBadge(badgeId: BadgeId): string {
  return ACCESSORY_BY_BADGE[badgeId];
}

/** Keeps the visible accessories valid: known badges, no repeats, at most two. */
export function sanitizeAccessories(
  requested: readonly string[],
  unlocked: readonly string[],
): string[] {
  const allowed = new Set(unlocked);
  const result: string[] = [];
  for (const id of requested) {
    if (allowed.has(id) && !result.includes(id)) result.push(id);
    if (result.length === MAX_VISIBLE_ACCESSORIES) break;
  }
  return result;
}

export const STAGE_INDEX: Record<PetStage, number> = {
  egg: 0,
  baby: 0,
  young: 1,
  adult: 2,
};

export interface PetSpriteInput {
  species: PetSpecies;
  stage: PetStage;
  aura?: boolean;
  mood?: PetMood;
  action?: PetAction;
  /** Egg cracks, 0 to 3, when the stage is egg. */
  crack?: number;
  /** Evolution step, 0 baby to young, 1 young to adult, 2 adult to aura. */
  evolution?: 0 | 1 | 2;
}

export interface PetSpriteChoice {
  /** Key of the strip to play. */
  key: string;
  /** The idle strip of the same body, used when `key` has no strip. */
  fallback: string;
  /** Plays once and stops on the last frame. */
  once: boolean;
}

function bodyIndex(stage: PetStage, aura: boolean): number {
  if (stage === "egg") return 0;
  if (aura) return 3;
  return STAGE_INDEX[stage];
}

/**
 * Picks the strip for a pet. `has` tells which strips exist; without it every
 * combination is assumed to exist. A missing combination falls back to the
 * idle strip of the same body.
 */
export function petSprite(
  input: PetSpriteInput,
  has: (key: string) => boolean = () => true,
): PetSpriteChoice {
  const { species, stage } = input;
  const aura = input.aura ?? false;
  const body = bodyIndex(stage, aura);
  const idle =
    stage === "egg"
      ? `egg_${species}_${Math.min(3, Math.max(0, input.crack ?? 0))}`
      : `idle_${species}_${body}`;
  const action = input.action ?? "idle";

  let key = idle;
  let once = false;
  if (stage === "egg") {
    if (action === "hatch") {
      key = `hatch_${species}`;
      once = true;
    }
  } else if (action === "evolve") {
    key = `evo_${species}_${input.evolution ?? Math.max(0, body - 1)}`;
    once = true;
  } else if (action === "feed") {
    key = `feed_${species}_${body}`;
    once = true;
  } else if (action === "walk") {
    key = `walk_${species}_${body}`;
  } else if (action === "tray") {
    key = `tray_${species}_${body}_32`;
  } else if (input.mood && input.mood !== "normal") {
    key = `mood_${input.mood}_${species}_${body}`;
  }

  if (has(key)) return { key, fallback: idle, once };
  return { key: idle, fallback: idle, once: false };
}

export interface FeedForWelcomeBack {
  cycleDate: string;
  sparks: number;
}

/**
 * The banner shows when the closed cycles since the last visit are at least
 * three in a row, all with zero sparks. `feeds` are the cycles after the visit.
 */
export function shouldWelcomeBack(
  feeds: readonly FeedForWelcomeBack[],
): boolean {
  if (feeds.length < WELCOME_BACK_CYCLES) return false;
  return feeds.every((feed) => feed.sparks === 0);
}

export interface SnapshotRow {
  dateKey: string;
  /** Signed XP Gain of the row. */
  xpGained: number;
  spanDays: number;
  /** Progression Streak stored on the row, null on legacy rows. */
  streak: number | null;
}

export const AVERAGE_WINDOW = 30;

/**
 * One character's input for the cycle closed by `cycleDate`. The average is
 * the per-cycle gain over up to 30 snapshots before the cycle, so a big day
 * compares against the player's own baseline, not against itself. A cycle
 * with no snapshot row counts as no gain.
 */
export function characterCycleInput(
  rows: readonly SnapshotRow[],
  cycleDate: string,
): CycleCharacterInput {
  const sorted = [...rows].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const current = sorted.find((row) => row.dateKey === cycleDate);
  const prior = sorted.filter((row) => row.dateKey < cycleDate);
  const window = prior.slice(-AVERAGE_WINDOW);
  const average =
    window.length === 0
      ? null
      : window.reduce(
          (sum, row) => sum + row.xpGained / Math.max(1, row.spanDays),
          0,
        ) / window.length;
  return {
    gain: current?.xpGained ?? 0,
    span: current?.spanDays ?? 1,
    average30: average,
    snapshots: window.length,
    streak: current?.streak ?? 0,
  };
}

export * from "./weekly-recap";

/**
 * The Risedex: a numbered collection of every species at each of its three
 * bodies (baby, young, adult), No. 001 to 015. An account raises one pet, so
 * an entry is found when that pet reached the body; the rest stay silhouettes.
 */
export const RISEDEX_STAGES = ["baby", "young", "adult"] as const;
export type RisedexStage = (typeof RISEDEX_STAGES)[number];

export interface RisedexEntry {
  /** 1 to 15. */
  number: number;
  species: PetSpecies;
  stage: RisedexStage;
  found: boolean;
}

export const RISEDEX_SIZE = PET_SPECIES.length * RISEDEX_STAGES.length;

export function risedexEntries(
  pet: { species: PetSpecies; stage: PetStage } | null,
): RisedexEntry[] {
  const reached =
    pet === null || pet.stage === "egg"
      ? -1
      : RISEDEX_STAGES.indexOf(pet.stage as RisedexStage);
  return PET_SPECIES.flatMap((species, s) =>
    RISEDEX_STAGES.map((stage, i) => ({
      number: s * RISEDEX_STAGES.length + i + 1,
      species,
      stage,
      found: pet?.species === species && i <= reached,
    })),
  );
}
