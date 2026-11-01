"use client";

import type { PetSpecies } from "@tibiarise/shared";
import { useTranslations } from "next-intl";
import { useSaveTime } from "@/lib/riselings/use-save-time";
import { Riseling } from "./riseling";
import { usePetCopy } from "./use-pet-copy";

/** The egg beside the verification steps: one more crack per step. */
export function VerifyEggPanel({
  species,
  name,
  crack,
}: {
  species: PetSpecies;
  name: string | null;
  crack: 0 | 1 | 2 | 3;
}) {
  const t = useTranslations("Riselings.verify");
  const ta = useTranslations("Riselings.alt");
  const copy = usePetCopy();
  const label = name || copy.speciesName(species);
  return (
    <div className="flex items-center gap-3 rounded-[20px] bg-paper-3 p-3">
      <Riseling
        species={species}
        stage="egg"
        crack={crack}
        size={64}
        alt={ta("eggCracked", { name: label, cracks: crack })}
      />
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-ink">{t("intro")}</p>
        <p className="text-[12px] text-ink-2" aria-live="polite">
          {t(`caption.${crack}`)}
        </p>
      </div>
    </div>
  );
}

/** The hatch, played once, and what the pet starts with. */
export function HatchResult({
  species,
  name,
  character,
  onContinue,
}: {
  species: PetSpecies;
  name: string | null;
  character: string;
  onContinue: () => void;
}) {
  const t = useTranslations("Riselings.verify");
  const ta = useTranslations("Riselings.alt");
  const tl = useTranslations("Riselings");
  const copy = usePetCopy();
  const saveTime = useSaveTime();
  const label = name || copy.speciesName(species);
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <Riseling
        species={species}
        stage="egg"
        action="hatch"
        size={128}
        alt={ta("hatching", { name: label })}
      />
      <p className="text-[13px] font-medium text-brand-text">
        {t("hatched.title", { character })}
      </p>
      <h3 className="font-display text-[26px] font-semibold text-ink">
        {t("hatched.headline", { pet: label })}
      </h3>
      <p className="max-w-[420px] text-[14px] text-ink-2">
        {t("hatched.body", { character })}
      </p>
      <dl className="grid w-full grid-cols-3 gap-2">
        <div className="rounded-[16px] bg-paper-2 p-2">
          <dt className="text-[12px] text-ink-2">{t("hatched.level")}</dt>
          <dd className="font-semibold text-ink">
            {tl("level", { level: 1 })}
          </dd>
        </div>
        <div className="rounded-[16px] bg-paper-2 p-2">
          <dt className="text-[12px] text-ink-2">{t("hatched.sparks")}</dt>
          <dd className="font-semibold text-ink">
            {tl("sparksOf", { into: 0, span: 24 })}
          </dd>
        </div>
        <div className="rounded-[16px] bg-paper-2 p-2">
          <dt className="text-[12px] text-ink-2">{t("hatched.firstMeal")}</dt>
          <dd className="font-semibold text-ink">
            {t("hatched.firstMealAt", { time: saveTime })}
          </dd>
        </div>
      </dl>
      <button
        type="button"
        onClick={onContinue}
        className="inline-flex h-11 items-center rounded-full bg-brand px-5 text-[14px] font-semibold text-[#0d0e10]"
      >
        {t("hatched.toPanel")}
      </button>
    </div>
  );
}
