"use client";

import { ProgressBar } from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import type { PetState } from "@/domains/pet/pet-state";
import { Link } from "@/i18n/routing";
import { Riseling } from "./riseling";
import { usePetCopy } from "./use-pet-copy";

/**
 * The pet sitting on top of the main character's card: sprite, name, level
 * and the bar. Links to the Pet page.
 */
export function PetLine({ pet }: { pet: PetState }) {
  const t = useTranslations("Riselings");
  const copy = usePetCopy();
  const name = copy.bodyName(pet.species, pet.stage, pet.name);
  const alt = t("alt.pet", {
    name,
    kind: copy.kind(pet.species),
    level: pet.level,
  });
  return (
    <Link
      href="/dashboard/pet"
      className="flex items-center gap-3 rounded-[24px] bg-paper-2 px-4 py-3 shadow-[var(--shadow)] transition-colors hover:bg-paper-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      {pet.hatched ? (
        <Riseling
          species={pet.species}
          stage={pet.stage}
          aura={pet.aura}
          mood={pet.mood}
          size={64}
          alt={alt}
        />
      ) : (
        <Riseling
          species={pet.species}
          stage="egg"
          crack={pet.crack}
          size={64}
          alt={t("alt.eggCracked", {
            name: copy.speciesName(pet.species),
            cracks: pet.crack,
          })}
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-ink">
          {pet.hatched ? t("dashboard.pet", { name, level: pet.level }) : name}
        </p>
        {pet.hatched ? (
          <>
            <p className="text-[12px] text-ink-2">
              {t("sparksOf", { into: pet.into, span: pet.span })}
            </p>
            <ProgressBar
              value={pet.progress}
              label={t("sparksOf", { into: pet.into, span: pet.span })}
              color="var(--brand)"
            />
          </>
        ) : (
          <p className="text-[12px] text-ink-2">{t("petPage.eggWaiting")}</p>
        )}
      </div>
    </Link>
  );
}
