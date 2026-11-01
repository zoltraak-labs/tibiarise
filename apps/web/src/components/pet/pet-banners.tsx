"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ProgressBar,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import {
  markPetMealSeenAction,
  markPetStageSeenAction,
} from "@/app/actions/pet";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import {
  PRIMARY_BUTTON,
  RAISED_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/dashboard/onboarding/buttons";
import type { PetState } from "@/domains/pet/pet-state";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { evolutionCardUrl } from "@/lib/riselings/links";
import { useSaveTime } from "@/lib/riselings/use-save-time";
import { Riseling } from "./riseling";
import { usePetCopy } from "./use-pet-copy";

/** The breakdown rows, in the order the design shows them. */
export function MealBreakdown({ pet }: { pet: PetState }) {
  const t = useTranslations("Riselings.meal");
  const feed = pet.lastFeed;
  if (!feed) return null;
  const { breakdown } = feed;
  const rows = [
    [
      "presence",
      breakdown.presence,
      t("presenceHint", { character: "" }).trim(),
    ],
    [
      "performance",
      breakdown.performance,
      breakdown.performance === 5 ? t("performanceFixed") : "",
    ],
    [
      "companion",
      breakdown.companion,
      breakdown.companion === 0 ? t("companionNone") : "",
    ],
    ["streak", breakdown.streak, t("streakHint")],
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {rows.map(([key, value, hint]) => (
        <div key={key} className="rounded-[18px] bg-paper-3 px-3.5 py-3">
          <dt className="text-xs text-ink-2">{t(key)}</dt>
          <dd className="text-[20px] font-semibold text-ink">+{value}</dd>
          {hint && <p className="text-[11px] text-ink-3">{hint}</p>}
        </div>
      ))}
    </dl>
  );
}

/** The first visit after a server save: the meal plays once. */
export function MealBanner({
  pet,
  onSeen,
}: {
  pet: PetState;
  onSeen: () => void;
}) {
  const t = useTranslations("Riselings.meal");
  const copy = usePetCopy();
  const saveTime = useSaveTime();
  const marked = useRef(false);
  const feed = pet.lastFeed;

  useEffect(() => {
    if (!feed || marked.current) return;
    marked.current = true;
    track("pet_meal_seen", { sparks: feed.sparks, level: pet.level });
    void markPetMealSeenAction(feed.cycleDate);
  }, [feed, pet.level]);

  if (!feed) return null;
  const name = copy.bodyName(pet.species, pet.stage, pet.name);
  return (
    <section
      aria-labelledby="pet-meal-title"
      className="flex flex-col gap-4 rounded-[32px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:flex-row sm:p-6"
    >
      <Riseling
        species={pet.species}
        stage={pet.stage}
        aura={pet.aura}
        action="feed"
        size={128}
        alt=""
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <p className="text-[13px] font-medium text-brand-text">
            {t("eyebrowNext", { time: saveTime })}
          </p>
          <h2
            id="pet-meal-title"
            className="font-display text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink"
            style={DISPLAY_FONT}
          >
            {t("title", { name, sparks: feed.sparks })}
          </h2>
        </div>
        <MealBreakdown pet={pet} />
        <div>
          <p className="text-[13px] text-ink-2">
            {t("levelLine", {
              into: pet.into,
              span: pet.span,
              next: pet.level + 1,
            })}
          </p>
          <ProgressBar
            value={pet.progress}
            label={t("levelLine", {
              into: pet.into,
              span: pet.span,
              next: pet.level + 1,
            })}
            color="var(--brand)"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/pet" className={PRIMARY_BUTTON}>
            {t("viewPet", { name })}
          </Link>
          <button type="button" onClick={onSeen} className={SECONDARY_BUTTON}>
            {t("ok")}
          </button>
        </div>
      </div>
    </section>
  );
}

/** Modal that plays the evolution once when the stage changes. */
export function EvolutionModal({
  pet,
  character,
  onClose,
}: {
  pet: PetState;
  character: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("Riselings.evolution");
  const copy = usePetCopy();
  const locale = useLocale();
  const [open, setOpen] = useState(true);
  const key = pet.stageKey;
  const step = key === "adult_aura" ? 2 : key === "adult" ? 1 : 0;
  const from = copy.bodyName(
    pet.species,
    step === 0 ? "baby" : step === 1 ? "young" : "adult",
  );
  const to = copy.bodyName(pet.species, pet.stage);
  // The name the owner gave wins over the form's name.
  const who = pet.name || from;

  useEffect(() => {
    if (key) track("pet_evolved", { species: pet.species, stage: key });
  }, [key, pet.species]);

  const close = () => {
    setOpen(false);
    if (key) void markPetStageSeenAction(key);
    onClose();
  };
  if (!key) return null;
  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent closeLabel={t("close")} className="sm:max-w-[520px]">
        <DialogHeader className="pr-10 text-left sm:text-left">
          <p className="text-[13px] font-medium text-brand-text">
            {t("eyebrow", {
              level: pet.level,
              date: pet.lastFeed
                ? new Date(
                    `${pet.lastFeed.cycleDate}T12:00:00Z`,
                  ).toLocaleDateString(locale, {
                    day: "numeric",
                    month: "short",
                    timeZone: "UTC",
                  })
                : "",
            })}
          </p>
          <DialogTitle
            className="font-display text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink"
            style={DISPLAY_FONT}
          >
            {key === "adult_aura"
              ? t("titleAura", { name: pet.name || to })
              : t("title", { from: who, to })}
          </DialogTitle>
          <DialogDescription className="text-[14px] text-ink-2">
            {t(`body.${key === "baby" ? "young" : key}`, {
              days: Math.max(1, pet.fedDays),
              active: pet.activeDays,
              character: character ?? "",
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-center rounded-[20px] bg-paper-3 py-4">
          <Riseling
            species={pet.species}
            stage={pet.stage}
            aura={pet.aura}
            action="evolve"
            evolution={step}
            size={128}
            alt={t("title", { from: who, to })}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {character && (
            <a
              href={evolutionCardUrl(character, locale)}
              target="_blank"
              rel="noreferrer"
              className={PRIMARY_BUTTON}
            >
              {t("discord")}
            </a>
          )}
          <Link href="/dashboard/pet" onClick={close} className={RAISED_BUTTON}>
            {t("view")}
          </Link>
          <button type="button" onClick={close} className={SECONDARY_BUTTON}>
            {t("close")}
          </button>
        </div>
        <p className="text-[12px] text-ink-3">{t("once")}</p>
      </DialogContent>
    </Dialog>
  );
}

/** The pet asleep, and nothing lost, after days away. */
export function WelcomeBackBanner({
  pet,
  onSeen,
}: {
  pet: PetState;
  onSeen: () => void;
}) {
  const t = useTranslations("Riselings.welcomeBack");
  const copy = usePetCopy();
  const name = copy.bodyName(pet.species, pet.stage, pet.name);
  return (
    <section
      aria-labelledby="pet-back-title"
      className="flex flex-col gap-4 rounded-[32px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:flex-row sm:p-6"
    >
      <Riseling
        species={pet.species}
        stage={pet.stage}
        aura={pet.aura}
        mood="cochilando"
        size={128}
        alt=""
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <p className="text-[13px] font-medium text-brand-text">
          {t("eyebrow")}
        </p>
        <h2
          id="pet-back-title"
          className="font-display text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink"
          style={DISPLAY_FONT}
        >
          {t("title", { name })}
        </h2>
        <p className="text-[14px] text-ink-2">
          {t("body", {
            cycles: pet.recent.filter((r) => r.sparks === 0).length,
            level: pet.level,
            sparks: pet.sparks,
          })}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/pet" className={PRIMARY_BUTTON}>
            {t("view", { name })}
          </Link>
          <button type="button" onClick={onSeen} className={SECONDARY_BUTTON}>
            {t("ok")}
          </button>
        </div>
      </div>
    </section>
  );
}
