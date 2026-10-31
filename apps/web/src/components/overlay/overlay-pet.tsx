"use client";

import type { PetMood, PetSpecies, PetStage } from "@tibiarise/shared";
import type { PetMotionPreference } from "@tibiarise/ui";
import { useEffect, useRef, useState } from "react";
import { Riseling } from "@/components/pet/riseling";

/** The pet as the overlay payload carries it. */
export interface OverlayPetData {
  species: PetSpecies;
  stage: PetStage;
  aura: boolean;
  name: string | null;
  level: number;
  motion: PetMotionPreference;
}

export const ALERT_EVENT = "riseling-alert";
const REACTION_MS = 6000;

/** Companion alert types the pet reacts to, and how. */
const REACTION: Record<string, PetMood> = {
  LEVEL_UP: "radiante",
  BOSS_DEFEATED: "trofeu",
};

/**
 * The pet on the live overlay: walks its 14 s routine above the character
 * widget, cheers on a level up or a boss, then walks again.
 */
export function OverlayPet({
  pet,
  alt = "",
}: {
  pet: OverlayPetData;
  alt?: string;
}) {
  const [reaction, setReaction] = useState<PetMood | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onAlert = (event: Event) => {
      const mood =
        REACTION[(event as CustomEvent<{ type: string }>).detail.type];
      if (!mood) return;
      setReaction(mood);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setReaction(null), REACTION_MS);
    };
    window.addEventListener(ALERT_EVENT, onAlert);
    return () => {
      window.removeEventListener(ALERT_EVENT, onAlert);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  return (
    <div
      className={reaction ? undefined : "rl-walk-route"}
      data-motion={pet.motion}
      style={{ width: 128, height: 128 }}
    >
      <Riseling
        species={pet.species}
        stage={pet.stage}
        aura={pet.aura}
        action={reaction ? "idle" : "walk"}
        mood={reaction ?? undefined}
        size={128}
        motion={pet.motion}
        alt={alt}
      />
    </div>
  );
}
