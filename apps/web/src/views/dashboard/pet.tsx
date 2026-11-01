"use client";

import { CheckIcon } from "@phosphor-icons/react";
import {
  ADULT_LEVEL,
  AURA_LEVEL,
  accessoryMaterial,
  MAX_SPARKS_PER_CYCLE,
  MAX_VISIBLE_ACCESSORIES,
  sparksForLevel,
  YOUNG_LEVEL,
} from "@tibiarise/shared";
import { ProgressBar } from "@tibiarise/ui";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updatePetAction } from "@/app/actions/pet";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import {
  PRIMARY_BUTTON,
  RAISED_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/dashboard/onboarding/buttons";
import { EggOffer } from "@/components/pet/egg-offer";
import { MealBreakdown } from "@/components/pet/pet-banners";
import { PetMotionProvider, Riseling } from "@/components/pet/riseling";
import { usePetCopy } from "@/components/pet/use-pet-copy";
import { ACCESSORY_ART_READY } from "@/domains/pet/accessories-flag";
import type { PetState } from "@/domains/pet/pet-state";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

const display = DISPLAY_FONT;

function shortDate(day: string, locale: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** Days to a level at the pace of the last cycles, null without a pace. */
function daysTo(pet: PetState, level: number): number | null {
  const fed = pet.recent.filter((cycle) => cycle.sparks > 0);
  if (fed.length === 0) return null;
  const pace =
    pet.recent.reduce((sum, cycle) => sum + cycle.sparks, 0) /
    pet.recent.length;
  if (pace <= 0) return null;
  return Math.max(1, Math.ceil((sparksForLevel(level) - pet.sparks) / pace));
}

function Stages({ pet }: { pet: PetState }) {
  const t = useTranslations("Riselings");
  const copy = usePetCopy();
  const steps = [
    { id: "egg", level: 0, stage: "egg" },
    { id: "baby", level: 1, stage: "baby" },
    { id: "young", level: YOUNG_LEVEL, stage: "young" },
    { id: "adult", level: ADULT_LEVEL, stage: "adult" },
    { id: "aura", level: AURA_LEVEL, stage: "adult" },
  ] as const;
  const days = daysTo(pet, ADULT_LEVEL);
  return (
    <section
      aria-labelledby="pet-stages"
      className="flex flex-col gap-3 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <h2 id="pet-stages" className="text-lg font-semibold text-ink">
        {t("petPage.stagesTitle")}
      </h2>
      <p className="text-[13px] text-ink-2">
        {days !== null && pet.level < ADULT_LEVEL
          ? t("petPage.stagesPace", { days })
          : t("petPage.stagesAura")}
      </p>
      <ol className="grid grid-cols-5 gap-2">
        {steps.map((step) => {
          const reached =
            step.id === "aura"
              ? pet.aura
              : pet.level >= step.level && pet.hatched;
          return (
            <li
              key={step.id}
              className="flex flex-col items-center gap-1 rounded-[18px] bg-paper-3 p-2 text-center"
            >
              <div className={cn(!reached && "opacity-30 brightness-0")}>
                <Riseling
                  species={pet.species}
                  stage={step.stage}
                  aura={step.id === "aura"}
                  crack={0}
                  size={64}
                  alt={reached ? "" : t("alt.silhouette")}
                />
              </div>
              <span className="text-[12px] font-semibold text-ink">
                {copy.stageName(step.id)}
              </span>
              <span className="text-[11px] text-ink-2">
                {t("level", { level: step.level })}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Accessories({ pet }: { pet: PetState }) {
  const t = useTranslations("Riselings");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const visible = pet.accessories.filter((item) => item.visible);
  const toggle = (badgeId: string, on: boolean) =>
    startTransition(async () => {
      const next = on
        ? [...visible.map((item) => item.badgeId), badgeId]
        : visible.map((item) => item.badgeId).filter((id) => id !== badgeId);
      const result = await updatePetAction({ accessories: next });
      if (!result.ok) toast.error(t("petPage.saveFailed"));
      router.refresh();
    });
  return (
    <section
      aria-labelledby="pet-accessories"
      className="flex flex-col gap-3 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="pet-accessories" className="text-lg font-semibold text-ink">
          {t("petPage.accessoriesTitle")}
        </h2>
        <span
          aria-live="polite"
          className="rounded-full bg-paper-3 px-3 py-1 text-[12px] font-medium text-ink-2"
        >
          {t("petPage.accessoryCount", {
            count: visible.length,
            max: MAX_VISIBLE_ACCESSORIES,
          })}
        </span>
      </div>
      <p className="text-[13px] text-ink-2">{t("petPage.accessoriesBody")}</p>
      {visible.length >= MAX_VISIBLE_ACCESSORIES && (
        <p className="text-[12px] text-ink-3">
          {t("petPage.accessoryFull", { max: MAX_VISIBLE_ACCESSORIES })}
        </p>
      )}
      <ul className="grid gap-2 sm:grid-cols-2">
        {pet.accessories.map((item) => {
          const material = accessoryMaterial(item.tier);
          const full =
            visible.length >= MAX_VISIBLE_ACCESSORIES && !item.visible;
          return (
            <li
              key={item.badgeId}
              className={cn(
                "flex items-center gap-3 rounded-[18px] p-3 transition-colors",
                item.visible ? "bg-brand-tint ring-2 ring-brand" : "bg-paper-3",
                full && "opacity-50",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "inline-flex size-10 items-center justify-center rounded-[12px]",
                  item.visible
                    ? "bg-brand text-[#0d0e10]"
                    : "bg-paper-2 text-ink-3",
                )}
              >
                {item.visible ? (
                  <CheckIcon className="size-4" weight="bold" />
                ) : (
                  "·"
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium text-ink">
                  {t(`accessory.${item.item}`)}
                  {material ? ` · ${t(`material.${material}`)}` : ""}
                </p>
                <p className="text-[12px] text-ink-2">
                  {t(`achievement.${item.badgeId}`)}
                </p>
              </div>
              <button
                type="button"
                disabled={pending || full}
                title={full ? t("petPage.accessoryMax") : undefined}
                onClick={() => toggle(item.badgeId, !item.visible)}
                className={cn(
                  RAISED_BUTTON,
                  "h-11 min-w-[104px]",
                  item.visible && "bg-brand text-[#0d0e10] hover:bg-brand",
                )}
              >
                {item.visible
                  ? t("petPage.accessoryHide")
                  : t("petPage.accessoryShow")}
              </button>
            </li>
          );
        })}
        {pet.accessories.length === 0 && (
          <li className="text-[13px] text-ink-2">
            {t("settings.accessoriesPlaceholder")}
          </li>
        )}
      </ul>
    </section>
  );
}

function RenameForm({ pet }: { pet: PetState }) {
  const t = useTranslations("Riselings");
  const router = useRouter();
  const [name, setName] = useState(pet.name ?? "");
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await updatePetAction({ name });
          if (!result.ok) toast.error(t("petPage.saveFailed"));
          router.refresh();
        });
      }}
    >
      <label className="flex min-w-[200px] flex-1 flex-col gap-1">
        <span className="text-[12px] text-ink-2">
          {t("petPage.renameLabel")}
        </span>
        <input
          value={name}
          maxLength={24}
          onChange={(event) => setName(event.target.value)}
          className="h-11 rounded-[14px] bg-paper-3 px-3 text-[14px] text-ink"
        />
      </label>
      <button type="submit" disabled={pending} className={SECONDARY_BUTTON}>
        {t("petPage.renameSave")}
      </button>
    </form>
  );
}

export function PetView({
  pet,
  hasVerified,
  character,
}: {
  pet: PetState | null;
  hasVerified: boolean;
  character: string | null;
}) {
  const t = useTranslations("Riselings");
  const copy = usePetCopy();
  const locale = useLocale();
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!pet) {
    return (
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
        <h1
          className="font-display text-[40px] font-semibold text-ink"
          style={display}
        >
          {t("petPage.title")}
        </h1>
        <p className="text-ink-2">{t("petPage.noPet")}</p>
        {hasVerified ? (
          <EggOffer place="pet_page" />
        ) : (
          <Link
            href={{ pathname: "/dashboard/characters", query: { verify: "1" } }}
            className={cn(PRIMARY_BUTTON, "self-start")}
          >
            {t("petPage.verifyCta")}
          </Link>
        )}
      </div>
    );
  }

  const name = copy.bodyName(pet.species, pet.stage, pet.name);
  const hide = () =>
    startTransition(async () => {
      const result = await updatePetAction({ hidden: !pet.hidden });
      if (result.ok) track("pet_hidden", { hidden: !pet.hidden });
      else toast.error(t("petPage.saveFailed"));
      router.refresh();
    });
  const max = Math.max(
    MAX_SPARKS_PER_CYCLE,
    ...pet.recent.map((c) => c.sparks),
  );
  const zero = pet.recent.find((cycle) => cycle.sparks === 0);

  return (
    <PetMotionProvider motion={pet.settings.motion}>
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-16 sm:px-8">
        <section className="flex flex-col gap-5 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)] sm:flex-row sm:items-center">
          {pet.hatched ? (
            <Riseling
              species={pet.species}
              stage={pet.stage}
              aura={pet.aura}
              mood={pet.mood}
              size={256}
              alt={t("alt.pet", {
                name,
                kind: copy.kind(pet.species),
                level: pet.level,
              })}
            />
          ) : (
            <Riseling
              species={pet.species}
              stage="egg"
              crack={pet.crack}
              size={256}
              alt={t("alt.eggCracked", {
                name: copy.speciesName(pet.species),
                cracks: pet.crack,
              })}
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <p className="text-[13px] font-medium text-brand-text">
              {pet.hatched
                ? t("petPage.moodOfDay", { mood: copy.mood(pet.mood) })
                : t("petPage.eggWaiting")}
              {" · "}
              {t("petPage.affinity", { voc: copy.vocation(pet.species) })}
            </p>
            <h1
              className="font-display text-[44px] font-semibold leading-none tracking-[-0.025em] text-ink"
              style={display}
            >
              {name}
              {pet.hatched && (
                <span className="ml-3 text-[24px] text-ink-2">
                  {t("level", { level: pet.level })}
                </span>
              )}
            </h1>
            <p className="text-[14px] text-ink-2">
              {copy.kind(pet.species)} · {copy.stageName(pet.stage)}
            </p>
            {pet.hatched && (
              <div>
                <p className="text-[13px] text-ink">
                  {t("sparksToLevel", {
                    into: pet.into,
                    span: pet.span,
                    next: pet.level + 1,
                  })}
                  {" · "}
                  {t("sparksTotal", { count: pet.sparks })}
                </p>
                <ProgressBar
                  value={pet.progress}
                  label={t("sparksOf", { into: pet.into, span: pet.span })}
                  color="var(--brand)"
                />
              </div>
            )}
            <p className="text-[14px] italic text-ink-2">
              “{copy.lore(pet.species)}”
            </p>
            {pet.hidden && (
              <p className="text-[13px] text-ink-2">
                {t("petPage.hiddenNote")}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {character && pet.hatched && (
                <a
                  href={`/${locale}/character/${encodeURIComponent(character)}/rise-card`}
                  className={PRIMARY_BUTTON}
                >
                  {t("petPage.share")}
                </a>
              )}
              <button
                type="button"
                onClick={() => setRenaming((value) => !value)}
                className={SECONDARY_BUTTON}
              >
                {t("petPage.rename")}
              </button>
              <button
                type="button"
                onClick={hide}
                disabled={pending}
                className={SECONDARY_BUTTON}
              >
                {pet.hidden ? t("petPage.show") : t("petPage.hide")}
              </button>
            </div>
            {renaming && <RenameForm pet={pet} />}
          </div>
        </section>

        {pet.hatched && (
          <div className="grid gap-4 lg:grid-cols-2">
            <section
              aria-labelledby="pet-recent"
              className="flex flex-col gap-3 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
            >
              <div className="flex items-baseline justify-between">
                <h2 id="pet-recent" className="text-lg font-semibold text-ink">
                  {t("petPage.recentTitle")}
                </h2>
                <span className="text-[12px] text-ink-3">
                  {t("petPage.recentCap", { cap: MAX_SPARKS_PER_CYCLE })}
                </span>
              </div>
              {pet.recent.length === 0 ? (
                <p className="text-[13px] text-ink-2">
                  {t("petPage.recentEmpty")}
                </p>
              ) : (
                <ol className="flex h-36 items-end gap-2">
                  {[...pet.recent].reverse().map((cycle) => (
                    <li
                      key={cycle.cycleDate}
                      className="flex flex-1 flex-col items-center justify-end gap-1"
                    >
                      <span className="text-[12px] font-semibold text-ink">
                        {cycle.sparks}
                      </span>
                      <div
                        className="w-full rounded-t-[8px] bg-brand"
                        style={{
                          height: `${Math.max(4, (cycle.sparks / max) * 96)}px`,
                        }}
                      />
                      <span className="text-[11px] text-ink-3">
                        {shortDate(cycle.cycleDate, locale)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              {zero && (
                <p className="text-[13px] text-ink-2">
                  {t("petPage.zeroNote", {
                    date: shortDate(zero.cycleDate, locale),
                    name,
                  })}
                </p>
              )}
            </section>
            <section
              aria-labelledby="pet-today"
              className="flex flex-col gap-3 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
            >
              <h2 id="pet-today" className="text-lg font-semibold text-ink">
                {t("petPage.todayTitle")}
              </h2>
              {pet.lastFeed ? (
                <>
                  <MealBreakdown pet={pet} />
                  <p className="text-[15px] font-semibold text-ink">
                    {t("meal.total")} +{pet.lastFeed.sparks}
                  </p>
                </>
              ) : (
                <p className="text-[13px] text-ink-2">
                  {t("petPage.recentEmpty")}
                </p>
              )}
            </section>
          </div>
        )}

        <Stages pet={pet} />
        {ACCESSORY_ART_READY && <Accessories pet={pet} />}
      </div>
    </PetMotionProvider>
  );
}
