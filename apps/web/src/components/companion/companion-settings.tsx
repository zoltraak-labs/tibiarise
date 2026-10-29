"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { CHARACTER_EVENT_TYPES } from "@/domains/companion/accept-events";
import { Link } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type EventType = (typeof CHARACTER_EVENT_TYPES)[number];

interface Settings {
  characters: { id: string; name: string; timelineHiddenTypes: EventType[] }[];
  overlay: { alertsEnabled: boolean; alertTypes: EventType[] } | null;
}

const CARD = "rounded-[32px] bg-paper-2 px-6 py-2 shadow-[var(--shadow)]";
const SETTINGS_KEY = ["companion-settings"];

function TypeSwitch({
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-pointer items-center justify-between gap-3 border-b border-border py-3 last:border-b-0"
    >
      <span className="font-medium text-ink">{label}</span>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </label>
  );
}

/** Which companion events show on the profile and pop up on stream. */
export function CompanionSettings() {
  const t = useTranslations("Dashboard.Companion");
  const tTypes = useTranslations("CompanionEvents.types");
  const queryClient = useQueryClient();
  const [characterId, setCharacterId] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async (): Promise<Settings> => {
      const response = await fetch("/api/companion/settings");
      if (!response.ok) throw new Error("failed");
      return response.json();
    },
  });

  const save = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const response = await fetch("/api/companion/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error("failed");
    },
    onMutate: async (body) => {
      // Flip the switch at once; the refetch below settles the real state.
      await queryClient.cancelQueries({ queryKey: SETTINGS_KEY });
      queryClient.setQueryData<Settings>(SETTINGS_KEY, (current) => {
        if (!current) return current;
        return {
          characters: current.characters.map((character) =>
            character.id === body.characterId
              ? {
                  ...character,
                  timelineHiddenTypes: body.timelineHiddenTypes as EventType[],
                }
              : character,
          ),
          overlay: current.overlay && {
            alertsEnabled:
              (body.alertsEnabled as boolean | undefined) ??
              current.overlay.alertsEnabled,
            alertTypes:
              (body.alertTypes as EventType[] | undefined) ??
              current.overlay.alertTypes,
          },
        };
      });
    },
    onError: () => toast.error(t("errors.failed")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: SETTINGS_KEY }),
  });

  const character =
    data?.characters.find((item) => item.id === characterId) ??
    data?.characters[0];
  const hidden = new Set(character?.timelineHiddenTypes ?? []);
  const alertTypes = new Set(data?.overlay?.alertTypes ?? []);

  return (
    <>
      <section aria-labelledby="companion-timeline" className={CARD}>
        <h2
          id="companion-timeline"
          className="mt-4 text-[18px] font-semibold tracking-[-0.02em] text-ink"
        >
          {t("timelineTitle")}
        </h2>
        <p className="mb-2 mt-0.5 text-[13px] text-ink-3">
          {t("timelineHint")}
        </p>
        {data && data.characters.length === 0 && (
          <p className="pb-4 text-[13px] text-ink-3">{t("noCharacters")}</p>
        )}
        {data && data.characters.length > 1 && character && (
          <Select value={character.id} onValueChange={setCharacterId}>
            <SelectTrigger
              aria-label={t("character")}
              className="mb-1 h-11 w-full rounded-full border-0 bg-paper-3 px-4 text-ink"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {data.characters.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {character &&
          CHARACTER_EVENT_TYPES.map((type) => (
            <TypeSwitch
              key={type}
              id={`timeline-${type}`}
              label={tTypes(type)}
              checked={!hidden.has(type)}
              onChange={(visible) =>
                save.mutate({
                  characterId: character.id,
                  timelineHiddenTypes: visible
                    ? [...hidden].filter((value) => value !== type)
                    : [...hidden, type],
                })
              }
            />
          ))}
        <div className="h-2" />
      </section>

      <section aria-labelledby="companion-alerts" className={CARD}>
        <div className="mt-4 flex items-baseline justify-between gap-3">
          <h2
            id="companion-alerts"
            className="text-[18px] font-semibold tracking-[-0.02em] text-ink"
          >
            {t("alertsTitle")}
          </h2>
          <Link
            href="/dashboard/overlay"
            className="text-[13px] text-ink-3 hover:text-ink"
          >
            {t("goToOverlay")}
          </Link>
        </div>
        <p className="mb-2 mt-0.5 text-[13px] text-ink-3">{t("alertsHint")}</p>
        {data && !data.overlay && (
          <p className="pb-4 text-[13px] text-ink-3">{t("noOverlay")}</p>
        )}
        {data?.overlay && (
          <>
            <TypeSwitch
              id="alerts-enabled"
              label={t("alertsEnabled")}
              checked={data.overlay.alertsEnabled}
              onChange={(enabled) => save.mutate({ alertsEnabled: enabled })}
            />
            <div
              className={cn(!data.overlay.alertsEnabled && "opacity-50")}
              aria-disabled={!data.overlay.alertsEnabled}
            >
              {CHARACTER_EVENT_TYPES.map((type) => (
                <TypeSwitch
                  key={type}
                  id={`alert-${type}`}
                  label={tTypes(type)}
                  checked={alertTypes.has(type)}
                  disabled={!data.overlay?.alertsEnabled}
                  onChange={(on) =>
                    save.mutate({
                      alertTypes: on
                        ? [...alertTypes, type]
                        : [...alertTypes].filter((value) => value !== type),
                    })
                  }
                />
              ))}
            </div>
          </>
        )}
        <div className="h-2" />
      </section>
    </>
  );
}
