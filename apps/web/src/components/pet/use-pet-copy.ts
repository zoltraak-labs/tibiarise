import type { PetSpecies, PetStage } from "@tibiarise/shared";
import { useTranslations } from "next-intl";

/** Names and descriptions of the species, from the dictionary only. */
export function usePetCopy() {
  const t = useTranslations("Riselings");
  return {
    speciesName: (species: PetSpecies) => t(`species.${species}.name`),
    kind: (species: PetSpecies) => t(`species.${species}.kind`),
    vocation: (species: PetSpecies) => t(`species.${species}.voc`),
    lore: (species: PetSpecies) => t(`species.${species}.lore`),
    /** Display name of a body: the owner's name wins, else the species line. */
    bodyName: (species: PetSpecies, stage: PetStage, name?: string | null) => {
      if (name) return name;
      if (stage === "young") return t(`species.${species}.young`);
      if (stage === "adult") return t(`species.${species}.adult`);
      return t(`species.${species}.name`);
    },
    stageName: (stage: PetStage | "aura") => t(`stage.${stage}`),
    mood: (mood: string) => t(`mood.${mood}`),
  };
}
