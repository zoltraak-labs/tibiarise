import {
  type PetSpriteChoice,
  type PetSpriteInput,
  petSprite,
} from "@tibiarise/shared";
import { STRIPS, type StripInfo, type StripKey } from "./strips.generated";

export type { StripKey };

export function hasStrip(key: string): key is StripKey {
  return key in STRIPS;
}

export function stripUrl(key: StripKey): string {
  return `/riselings/${key}.png`;
}

export function stripInfo(key: StripKey): StripInfo {
  return STRIPS[key];
}

/** The strip to play for a pet, falling back to its idle when the art is missing. */
export function chooseStrip(input: PetSpriteInput): PetSpriteChoice & {
  key: StripKey;
  fellBack: boolean;
} {
  const choice = petSprite(input, hasStrip);
  const wanted = petSprite(input);
  return {
    ...choice,
    key: (hasStrip(choice.key) ? choice.key : "faisca_idle") as StripKey,
    fellBack: wanted.key !== choice.key,
  };
}

export type FaiscaKey = "faisca_idle" | "faisca_fala" | "faisca_save";
