"use client";

import { MAX_VISIBLE_ACCESSORIES } from "@tibiarise/shared";
import { Switch } from "@tibiarise/ui";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updatePetAction } from "@/app/actions/pet";
import { SECONDARY_BUTTON } from "@/components/dashboard/onboarding/buttons";
import { ACCESSORY_ART_READY } from "@/domains/pet/accessories-flag";
import type { PetState } from "@/domains/pet/pet-state";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { Riseling } from "./riseling";
import { usePetCopy } from "./use-pet-copy";

type Place =
  | "showOnProfile"
  | "showOnRiseCard"
  | "showOnOverlay"
  | "showInParty";
const PLACES: Array<[Place, string]> = [
  ["showOnProfile", "settings.profile"],
  ["showOnRiseCard", "settings.riseCard"],
  ["showOnOverlay", "settings.overlay"],
  ["showInParty", "settings.party"],
];
const MOTIONS = ["system", "always", "static"] as const;

function Row({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <span className="block font-medium text-ink">{title}</span>
        {hint && <span className="block text-[13px] text-ink-3">{hint}</span>}
      </label>
      {children}
    </div>
  );
}

/** The "Pet" section of the account settings. */
export function PetSettings({ pet }: { pet: PetState | null }) {
  const t = useTranslations("Riselings");
  const copy = usePetCopy();
  const locale = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState(pet);

  if (!pet || !state) {
    return (
      <section className="rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]">
        <h2 className="text-lg font-semibold text-ink">
          {t("settings.title")}
        </h2>
        <p className="mt-1 text-[13px] text-ink-2">{t("settings.none")}</p>
      </section>
    );
  }

  const save = (
    setting: string,
    patch: Record<string, unknown>,
    apply: (s: PetState) => PetState,
  ) => {
    setState((current) => (current ? apply(current) : current));
    startTransition(async () => {
      const result = await updatePetAction(patch);
      if (!result.ok) {
        toast.error(t("petPage.saveFailed"));
        setState(pet);
        return;
      }
      track(
        setting === "hidden" ? "pet_hidden" : "pet_settings_changed",
        setting === "hidden" ? { hidden: Boolean(patch.hidden) } : { setting },
      );
      toast.success(t("settings.saved"));
      router.refresh();
    });
  };

  const name = copy.bodyName(state.species, state.stage, state.name);
  const visible = state.accessories.filter((item) => item.visible);

  return (
    <section
      aria-labelledby="settings-pet"
      className="flex flex-col rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex items-center gap-3">
        <Riseling
          species={state.species}
          stage={state.hatched ? state.stage : "egg"}
          aura={state.aura}
          size={64}
          motion={state.settings.motion}
        />
        <div>
          <h2 id="settings-pet" className="text-lg font-semibold text-ink">
            {t("settings.title")}
          </h2>
          <p className="text-[13px] text-ink-2">
            {name}
            {state.hatched ? ` · ${t("level", { level: state.level })}` : ""}
          </p>
        </div>
      </div>

      <div className="divide-y divide-paper-4">
        <Row
          id="pet-show"
          title={t("settings.show")}
          hint={t("settings.showHint")}
        >
          <Switch
            id="pet-show"
            checked={!state.hidden}
            disabled={pending}
            onCheckedChange={(on) =>
              save("hidden", { hidden: !on }, (s) => ({ ...s, hidden: !on }))
            }
          />
        </Row>

        <div className="py-3">
          <p className="font-medium text-ink">{t("settings.where")}</p>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {PLACES.map(([key, label]) => (
              <li key={key}>
                <Row id={`pet-${key}`} title={t(label)}>
                  <Switch
                    id={`pet-${key}`}
                    checked={state.settings[key]}
                    disabled={pending || state.hidden}
                    onCheckedChange={(on) =>
                      save(key, { [key]: on }, (s) => ({
                        ...s,
                        settings: { ...s.settings, [key]: on },
                      }))
                    }
                  />
                </Row>
              </li>
            ))}
          </ul>
        </div>

        {ACCESSORY_ART_READY && (
          <div className="py-3">
            <p className="font-medium text-ink">
              {t("settings.accessories")}{" "}
              <span className="text-[13px] font-normal text-ink-3">
                {t("settings.accessoriesMax")}
              </span>
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {state.accessories.length === 0 && (
                <li className="text-[13px] text-ink-3">
                  {t("settings.accessoriesPlaceholder")}
                </li>
              )}
              {state.accessories.map((item) => {
                const full =
                  visible.length >= MAX_VISIBLE_ACCESSORIES && !item.visible;
                return (
                  <li key={item.badgeId}>
                    <button
                      type="button"
                      aria-pressed={item.visible}
                      disabled={pending || full}
                      onClick={() => {
                        const next = item.visible
                          ? visible.filter((v) => v.badgeId !== item.badgeId)
                          : [...visible, item];
                        save(
                          "accessories",
                          { accessories: next.map((v) => v.badgeId) },
                          (s) => ({
                            ...s,
                            accessories: s.accessories.map((a) => ({
                              ...a,
                              visible: next.some(
                                (v) => v.badgeId === a.badgeId,
                              ),
                            })),
                          }),
                        );
                      }}
                      className={cn(
                        SECONDARY_BUTTON,
                        item.visible && "bg-brand-tint text-brand-text",
                      )}
                    >
                      {t(`accessory.${item.item}`)}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <Row
          id="pet-weekly-recap"
          title={t("settings.weeklyRecap")}
          hint={t("settings.weeklyRecapHint")}
        >
          <Switch
            id="pet-weekly-recap"
            checked={state.settings.weeklyRecap}
            disabled={pending || !state.hatched}
            onCheckedChange={(on) =>
              save(
                "weeklyRecap",
                { weeklyRecap: on, weeklyRecapLocale: locale },
                (s) => ({
                  ...s,
                  settings: { ...s.settings, weeklyRecap: on },
                }),
              )
            }
          />
        </Row>

        <Row
          id="pet-death"
          title={t("settings.death")}
          hint={t("settings.deathHint")}
        >
          <Switch
            id="pet-death"
            checked={state.settings.showDeathMood}
            disabled={pending}
            onCheckedChange={(on) =>
              save("showDeathMood", { showDeathMood: on }, (s) => ({
                ...s,
                settings: { ...s.settings, showDeathMood: on },
              }))
            }
          />
        </Row>

        <div className="py-3">
          <p className="font-medium text-ink">{t("settings.motion")}</p>
          <p className="text-[13px] text-ink-3">{t("settings.motionHint")}</p>
          <div
            role="radiogroup"
            aria-label={t("settings.motion")}
            className="mt-2 inline-flex flex-wrap gap-1 rounded-full bg-paper-3 p-1"
          >
            {MOTIONS.map((motion) => (
              <button
                key={motion}
                type="button"
                role="radio"
                aria-checked={state.settings.motion === motion}
                disabled={pending}
                onClick={() =>
                  save("motion", { motion }, (s) => ({
                    ...s,
                    settings: { ...s.settings, motion },
                  }))
                }
                className={cn(
                  "inline-flex h-11 items-center rounded-full px-4 text-[14px] sm:h-9",
                  state.settings.motion === motion
                    ? "bg-paper-2 font-semibold text-ink shadow-[var(--shadow)]"
                    : "text-ink-2",
                )}
              >
                {t(
                  motion === "system"
                    ? "settings.motionSystem"
                    : motion === "always"
                      ? "settings.motionAlways"
                      : "settings.motionStatic",
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-2 text-[12px] text-ink-3">{t("settings.never")}</p>
    </section>
  );
}
