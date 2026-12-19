import {
  asRecapLocale,
  isPetSpecies,
  MAX_VISIBLE_ACCESSORIES,
  type PetSpecies,
} from "@tibiarise/shared";

export const PET_NAME_MAX_LENGTH = 24;

/** A pet name: trimmed, single spaced, at most 24 characters, or null. */
export function normalizePetName(input: unknown): string | null | undefined {
  if (input === undefined) return undefined;
  if (typeof input !== "string") return null;
  const name = input.replace(/\s+/g, " ").trim().slice(0, PET_NAME_MAX_LENGTH);
  return name === "" ? null : name;
}

export function parseSpecies(input: unknown): PetSpecies | null {
  return isPetSpecies(input) ? input : null;
}

export const PET_STAGE_KEYS = ["baby", "young", "adult", "adult_aura"] as const;
export type PetStageKey = (typeof PET_STAGE_KEYS)[number];

/** Stage as stored in `Pet.lastStageSeen`: aura is its own step. */
export function stageKeyOf(stage: string, aura: boolean): PetStageKey | null {
  if (stage === "baby" || stage === "young") return stage;
  if (stage === "adult") return aura ? "adult_aura" : "adult";
  return null;
}

export function isStageKey(value: unknown): value is PetStageKey {
  return (PET_STAGE_KEYS as readonly unknown[]).includes(value);
}

/** The owner has not yet seen the pet's current stage. */
export function hasUnseenEvolution(
  current: PetStageKey | null,
  seen: string | null,
): boolean {
  if (!current || !isStageKey(seen)) return false;
  return PET_STAGE_KEYS.indexOf(current) > PET_STAGE_KEYS.indexOf(seen);
}

export const PET_MOTIONS = ["system", "always", "static"] as const;

export interface PetPreferencesInput {
  hidden?: boolean;
  name?: string | null;
  showOnProfile?: boolean;
  showOnRiseCard?: boolean;
  showOnOverlay?: boolean;
  showInParty?: boolean;
  showDeathMood?: boolean;
  weeklyRecap?: boolean;
  weeklyRecapLocale?: string;
  motion?: (typeof PET_MOTIONS)[number];
  accessories?: string[];
}

/** Keeps only the known preference fields, with the right types. */
export function parsePreferences(raw: unknown): PetPreferencesInput {
  if (typeof raw !== "object" || raw === null) return {};
  const input = raw as Record<string, unknown>;
  const out: PetPreferencesInput = {};
  for (const key of [
    "hidden",
    "showOnProfile",
    "showOnRiseCard",
    "showOnOverlay",
    "showInParty",
    "showDeathMood",
    "weeklyRecap",
  ] as const) {
    if (typeof input[key] === "boolean") out[key] = input[key];
  }
  if (typeof input.weeklyRecapLocale === "string") {
    out.weeklyRecapLocale = asRecapLocale(input.weeklyRecapLocale);
  }
  if ("name" in input) out.name = normalizePetName(input.name) ?? null;
  if (
    typeof input.motion === "string" &&
    (PET_MOTIONS as readonly string[]).includes(input.motion)
  ) {
    out.motion = input.motion as (typeof PET_MOTIONS)[number];
  }
  if (Array.isArray(input.accessories)) {
    out.accessories = input.accessories
      .filter((id): id is string => typeof id === "string")
      .slice(0, MAX_VISIBLE_ACCESSORIES * 4);
  }
  return out;
}
