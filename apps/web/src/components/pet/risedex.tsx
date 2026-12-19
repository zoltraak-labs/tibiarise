"use client";

import { RISEDEX_SIZE, risedexEntries } from "@tibiarise/shared";
import { useTranslations } from "next-intl";
import type { PetState } from "@/domains/pet/pet-state";
import { cn } from "@/lib/utils";
import { Riseling } from "./riseling";
import { usePetCopy } from "./use-pet-copy";

/** Read-only collection: every species at each body, locked ones as silhouettes. */
export function Risedex({ pet }: { pet: PetState }) {
  const t = useTranslations("Riselings");
  const copy = usePetCopy();
  const entries = risedexEntries(
    pet.hatched ? { species: pet.species, stage: pet.stage } : null,
  );
  const found = entries.filter((entry) => entry.found).length;
  return (
    <section
      aria-labelledby="pet-risedex"
      className="flex flex-col gap-3 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <h2 id="pet-risedex" className="text-lg font-semibold text-ink">
        {t("petPage.risedexTitle")}
      </h2>
      <p className="text-[13px] text-ink-2">
        {t("petPage.risedexBody", { found, total: RISEDEX_SIZE })}
      </p>
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {entries.map((entry) => {
          const number = String(entry.number).padStart(3, "0");
          return (
            <li
              key={entry.number}
              className="flex flex-col items-center gap-1 rounded-[18px] bg-paper-3 p-2 text-center"
            >
              <div className={cn(!entry.found && "opacity-30 brightness-0")}>
                <Riseling
                  species={entry.species}
                  stage={entry.stage}
                  size={64}
                  alt={entry.found ? "" : t("alt.silhouette")}
                />
              </div>
              <span className="text-[11px] text-ink-2 tabular-nums">
                {t("petPage.risedexNumber", { number })}
              </span>
              <span className="text-[12px] font-semibold text-ink">
                {entry.found
                  ? copy.bodyName(entry.species, entry.stage)
                  : t("petPage.risedexLocked")}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
