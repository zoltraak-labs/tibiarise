"use client";

import { useLocale, useTranslations } from "next-intl";
import { type AppLocale, formatCompact, formatNumber } from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";

interface KpiProps {
  label: string;
  value: number;
  compact?: boolean;
  caption?: string;
  locale: AppLocale;
}

function Kpi({ label, value, compact = true, caption, locale }: KpiProps) {
  const display = compact
    ? formatCompact(value, locale)
    : formatNumber(value, locale);
  return (
    <div
      className="flex flex-col gap-2 rounded-[24px] p-6"
      style={{ background: "var(--paper-2)" }}
    >
      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">
        {label}
      </span>
      <span
        className="font-display text-[34px] font-medium leading-none tracking-[-0.01em] text-ink tabular-nums sm:text-[44px]"
        style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
      >
        {display}
      </span>
      <span className="font-mono text-[12px] text-ink-3">
        {formatNumber(value, locale)}
        {caption ? ` · ${caption}` : ""}
      </span>
    </div>
  );
}

/**
 * Four headline numbers for the last 30 days. Computed from the same
 * experience table the rest of the page uses.
 */
export function CharacterKpis() {
  const t = useTranslations("CharacterPage.kpis");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();

  if (!data || data.experienceTable.length === 0) return null;

  const last30 = data.experienceTable.slice(0, 30);
  const total = last30.reduce((sum, day) => sum + day.experience, 0);
  const average = Math.round(total / (last30.length || 1));
  const best = Math.max(...last30.map((day) => day.experience));
  const activeDays = last30.filter((day) => day.experience > 0).length;

  return (
    <section
      aria-label={t("title")}
      className="grid grid-cols-2 gap-4 px-6 sm:px-8 xl:grid-cols-4"
    >
      <Kpi label={t("xp30")} value={total} locale={locale} />
      <Kpi label={t("avgDay")} value={average} locale={locale} />
      <Kpi label={t("bestDay")} value={best} locale={locale} />
      <Kpi
        label={t("activeDays")}
        value={activeDays}
        compact={false}
        caption={t("ofDays", { n: last30.length })}
        locale={locale}
      />
    </section>
  );
}
