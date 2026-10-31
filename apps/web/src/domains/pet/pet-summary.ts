import { petSprite } from "@tibiarise/shared";
import type { PetState } from "./pet-state";

/** The pet as the Companion shows it, or null when it has nothing to show. */
export interface PetSummary {
  species: string;
  name: string | null;
  level: number;
  stage: string;
  aura: boolean;
  mood: string;
  /** Strip key of the idle body, the same keys the app bundles. */
  sprite: string;
}

export function toPetSummary(state: PetState | null): PetSummary | null {
  if (!state || !state.hatched || state.hidden) return null;
  return {
    species: state.species,
    name: state.name,
    level: state.level,
    stage: state.stage,
    aura: state.aura,
    mood: state.mood,
    sprite: petSprite({
      species: state.species,
      stage: state.stage,
      aura: state.aura,
    }).key,
  };
}
