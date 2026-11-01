"use client";

import { PET_SPECIES, type PetSpecies } from "@tibiarise/shared";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Riseling } from "./riseling";
import { usePetCopy } from "./use-pet-copy";

interface EggPickerProps {
  value: PetSpecies;
  onChange: (species: PetSpecies) => void;
  /** Size of each egg button's sprite. */
  size?: 64 | 128;
  className?: string;
}

/** Five eggs as toggle buttons. Reused by the welcome, the dashboard and the home. */
export function EggPicker({
  value,
  onChange,
  size = 64,
  className,
}: EggPickerProps) {
  const t = useTranslations("Riselings");
  const copy = usePetCopy();
  return (
    <fieldset className={cn("m-0 min-w-0 border-0 p-0", className)}>
      <legend className="sr-only">{t("picker.label")}</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {PET_SPECIES.map((species) => {
          const selected = species === value;
          return (
            <button
              key={species}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(species)}
              className={cn(
                "flex min-h-11 cursor-pointer flex-col items-center gap-1 rounded-[18px] px-1 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                selected
                  ? "bg-brand-tint ring-2 ring-brand"
                  : "bg-paper-3 hover:bg-paper-4",
              )}
            >
              <Riseling
                species={species}
                stage="egg"
                crack={selected ? 1 : 0}
                size={size}
                alt={t("alt.egg", { name: copy.speciesName(species) })}
              />
              <span className="text-[13px] font-semibold text-ink">
                {copy.speciesName(species)}
              </span>
              <span className="text-[11px] text-ink-2">
                {copy.vocation(species)}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The silhouette and the story of the chosen egg. */
export function EggStory({ species }: { species: PetSpecies }) {
  const t = useTranslations("Riselings");
  const copy = usePetCopy();
  return (
    <div className="flex items-center gap-4 rounded-[20px] bg-paper-3 p-4">
      <Riseling
        species={species}
        stage="baby"
        size={64}
        alt={t("alt.silhouette")}
        className="opacity-90"
      />
      <div className="min-w-0">
        <p className="text-[11px] font-medium tracking-[0.06em] text-ink-2">
          {t("picker.who")}
        </p>
        <p className="text-[15px] font-semibold text-ink">
          {t("picker.chosen", {
            name: copy.speciesName(species),
            kind: copy.kind(species),
          })}
        </p>
        <p className="mt-1 text-[13px] text-ink-2">{copy.lore(species)}</p>
        <p className="mt-1 text-[12px] text-ink-3">
          {t("picker.affinity", { voc: copy.vocation(species) })}
        </p>
      </div>
    </div>
  );
}

export function useEggChoice(initial: PetSpecies = "brie") {
  const [species, setSpecies] = useState<PetSpecies>(initial);
  const [name, setName] = useState("");
  return { species, setSpecies, name, setName };
}
