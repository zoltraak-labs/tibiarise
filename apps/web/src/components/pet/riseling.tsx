"use client";

import type { PetSpriteInput } from "@tibiarise/shared";
import { type PetMotionPreference, PetSprite } from "@tibiarise/ui";
import { createContext, useContext } from "react";
import {
  chooseStrip,
  type FaiscaKey,
  stripInfo,
  stripUrl,
} from "@/lib/riselings/sprites";

const PetMotionContext = createContext<PetMotionPreference>("system");

/** The owner's animation setting, for every sprite below. */
export function PetMotionProvider({
  motion,
  children,
}: {
  motion: PetMotionPreference;
  children: React.ReactNode;
}) {
  return (
    <PetMotionContext.Provider value={motion}>
      {children}
    </PetMotionContext.Provider>
  );
}

export function usePetMotion(): PetMotionPreference {
  return useContext(PetMotionContext);
}

type Size = 32 | 64 | 128 | 256;

interface RiselingProps extends PetSpriteInput {
  size?: Size;
  /** Describes the pet when it is content. Leave empty when decorative. */
  alt?: string;
  className?: string;
  motion?: PetMotionPreference;
}

/** A pet, drawn at a whole multiple of 32 px. */
export function Riseling({
  size = 128,
  alt = "",
  className,
  motion,
  ...input
}: RiselingProps) {
  const fromContext = usePetMotion();
  const choice = chooseStrip(input);
  const info = stripInfo(choice.key);
  return (
    <PetSprite
      src={stripUrl(choice.key)}
      frames={info.frames}
      tick={info.tick}
      cellsWide={info.cellsWide}
      cellsHigh={info.cellsHigh}
      size={size}
      once={choice.once}
      motion={motion ?? fromContext}
      alt={alt}
      className={className}
    />
  );
}

/** The Faísca, the brand's mascot. Narrates until the egg hatches. */
export function Faisca({
  variant = "faisca_idle",
  size = 64,
  alt = "",
  className,
  motion,
}: {
  variant?: FaiscaKey;
  size?: Size;
  alt?: string;
  className?: string;
  motion?: PetMotionPreference;
}) {
  const fromContext = usePetMotion();
  const info = stripInfo(variant);
  return (
    <PetSprite
      src={stripUrl(variant)}
      frames={info.frames}
      tick={info.tick}
      cellsWide={info.cellsWide}
      cellsHigh={info.cellsHigh}
      size={size}
      motion={motion ?? fromContext}
      alt={alt}
      className={className}
    />
  );
}
