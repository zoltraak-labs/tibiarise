"use client";

import { useLocale, useTranslations } from "next-intl";
import { daysWithoutXp } from "@/domains/characters/inactivity";
import {
  type AppLocale,
  calendarDay,
  formatCompact,
  formatDate,
} from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";

/**
 * Takes the place of the 30-day numbers and the chart when there is nothing
 * in them: how long it has been quiet and what the last active stretch was.
 */
export function InactiveCard() {
  const t = useTranslations("CharacterPage.inactive");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  if (!data) return null;

  const { lastActive } = data;
  const day = (value: string) =>
    formatDate(calendarDay(value), locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <section
      aria-labelledby="inactive-title"
      data-reveal=""
      className="flex flex-col gap-1.5 rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <h2
        id="inactive-title"
        className="font-display text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink"
        style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
      >
        {t("title", { days: daysWithoutXp(data) })}
      </h2>
      <p className="text-[15px] text-ink-2">
        {lastActive
          ? t("lastPeriod", {
              from: day(lastActive.from),
              to: day(lastActive.to),
              xp: formatCompact(lastActive.xp, locale),
              days: lastActive.activeDays,
            })
          : t("noPeriod")}
      </p>
    </section>
  );
}
