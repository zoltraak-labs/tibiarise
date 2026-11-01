"use client";

import { ADULT_LEVEL, YOUNG_LEVEL } from "@tibiarise/shared";
import { useTranslations } from "next-intl";
import { ACCESSORY_ART_READY } from "@/domains/pet/accessories-flag";
import type { PublicPet } from "@/domains/pet/pet-state";
import { cn } from "@/lib/utils";
import { PetMotionProvider, Riseling } from "./riseling";
import { usePetCopy } from "./use-pet-copy";

/** The owner's pet on their main character's public profile. Never in the numbers. */
export function ProfilePet({ pet }: { pet: PublicPet }) {
  const t = useTranslations("Riselings");
  const copy = usePetCopy();
  const name = copy.bodyName(pet.species, pet.stage, pet.name);
  const trail = [
    { level: 1, stage: "baby" },
    { level: YOUNG_LEVEL, stage: "young" },
    { level: ADULT_LEVEL, stage: "adult" },
  ] as const;
  const toAdult = Math.max(0, ADULT_LEVEL - pet.level);
  const worn = ACCESSORY_ART_READY
    ? pet.accessories.map((id) => t(`accessory.${id}`))
    : [];
  return (
    <PetMotionProvider motion={pet.motion}>
      <section
        aria-labelledby="profile-pet-title"
        className="flex flex-col gap-3 rounded-[28px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:flex-row sm:items-center"
      >
        <Riseling
          species={pet.species}
          stage={pet.stage}
          aura={pet.aura}
          mood={pet.mood}
          size={128}
          alt={t("alt.pet", {
            name,
            kind: copy.kind(pet.species),
            level: pet.level,
          })}
        />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-medium text-brand-text">
            {t("profile.chip", { name, level: pet.level })}
          </p>
          <h2
            id="profile-pet-title"
            className="text-[18px] font-semibold text-ink"
          >
            {t("profile.line", { name, level: pet.level })}
          </h2>
          <p className="text-[13px] text-ink-2">
            {toAdult > 0
              ? t("profile.untilAdult", {
                  kind: copy.kind(pet.species),
                  levels: toAdult,
                })
              : t("profile.adult", { kind: copy.kind(pet.species) })}
          </p>
          {worn.length > 0 && (
            <p className="text-[12px] text-ink-3">
              {t("profile.accessories", { list: worn.join(", ") })}
            </p>
          )}
          <ol className="mt-2 flex gap-2">
            {trail.map((step) => (
              <li
                key={step.level}
                className={cn(
                  "flex flex-col items-center rounded-[14px] bg-paper-3 px-2 py-1",
                  pet.level < step.level && "opacity-40",
                )}
              >
                <span className="text-[11px] text-ink-2">
                  {t("level", { level: step.level })}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </PetMotionProvider>
  );
}
