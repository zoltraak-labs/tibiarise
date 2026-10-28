"use client";

import { useLocale, useTranslations } from "next-intl";
import { CountUp } from "@/components/shared/count-up";
import {
  type AppLocale,
  formatCompact,
  formatDate,
  formatNumber,
} from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";

interface KpiProps {
  label: string;
  /** Headline number; the unit, when given, renders smaller beside it. */
  value: string;
  /** Raw number behind `value`; when given, the headline counts up to it. */
  count?: { to: number; format: (value: number) => string };
  unit?: string;
  /** Exact value or date, shown in mono under the headline. */
  sub: string;
  chip?: string;
  /** Tints the chip with the vocation colour instead of the soft fill. */
  chipAccent?: boolean;
}

function Kpi({ label, value, count, unit, sub, chip, chipAccent }: KpiProps) {
  return (
    <div className="flex flex-col gap-1 rounded-[24px] bg-paper-2 px-[22px] py-5 shadow-[var(--shadow)]">
      <div className="flex items-center justify-between">
        <span className="text-[13px] text-ink-3">{label}</span>
        {chip && (
          <span
            className={`rounded-full px-[9px] py-0.5 text-[12px] font-medium ${
              chipAccent ? "" : "bg-paper-3 text-ink-3"
            }`}
            style={
              chipAccent
                ? { background: "var(--voc-tint)", color: "var(--voc-text)" }
                : undefined
            }
          >
            {chip}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span
          className="font-display text-[42px] font-semibold leading-[1.05] tracking-[-0.02em] text-ink [font-variant-numeric:lining-nums]"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {count ? <CountUp value={count.to} format={count.format} /> : value}
        </span>
        {unit && (
          <span className="text-[15px] font-medium text-ink-3">{unit}</span>
        )}
      </div>
      <span className="font-mono text-[12px] text-ink-3">{sub}</span>
    </div>
  );
}

/** Splits "1,09 bi" into its number and unit; plain numbers have no unit. */
function splitCompact(text: string): { value: string; unit?: string } {
  const match = text.match(/^(.+) (mi|bi|M|B)$/);
  return match ? { value: match[1], unit: match[2] } : { value: text };
}

/**
 * Formats the in-between values of a count-up in the final value's unit, so
 * "1,09 bi" climbs through "0,5" and never flips to "mi" midway.
 */
function compactCounter(final: number, locale: AppLocale) {
  const abs = Math.abs(final);
  const scale =
    abs >= 1_000_000_000 ? 1_000_000_000 : abs >= 1_000_000 ? 1_000_000 : 1;
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  return {
    to: final,
    format: (value: number) =>
      value === final
        ? splitCompact(formatCompact(final, locale)).value
        : scale === 1
          ? formatNumber(value, locale)
          : decimal.format(value / scale),
  };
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
  const bestDay = last30.reduce((best, day) =>
    day.experience > best.experience ? day : best,
  );
  const activeDays = last30.filter((day) => day.experience > 0).length;
  const levelsGained = last30[0].level - last30[last30.length - 1].level;
  const streak = data.character.streak ?? 0;
  // Snapshot dates are the server save that closes the day before.
  const bestDate = new Date(bestDay.date);
  bestDate.setDate(bestDate.getDate() - 1);

  const xp30 = splitCompact(formatCompact(total, locale));
  const avg = splitCompact(formatCompact(average, locale));
  const best = splitCompact(formatCompact(bestDay.experience, locale));

  return (
    <section
      aria-label={t("title")}
      data-reveal=""
      className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4"
    >
      <Kpi
        label={t("xp30")}
        value={xp30.value}
        count={compactCounter(total, locale)}
        unit={xp30.unit}
        sub={formatNumber(total, locale)}
        chip={
          levelsGained > 0 ? t("levelsChip", { n: levelsGained }) : undefined
        }
        chipAccent
      />
      <Kpi
        label={t("avgDay")}
        value={avg.value}
        count={compactCounter(average, locale)}
        unit={avg.unit}
        sub={formatNumber(average, locale)}
        chip={t("avgChip")}
      />
      <Kpi
        label={t("bestDay")}
        value={best.value}
        count={compactCounter(bestDay.experience, locale)}
        unit={best.unit}
        sub={
          bestDay.experience > 0
            ? formatDate(bestDate, locale, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })
            : "—"
        }
        chip={bestDay.experience > 0 ? t("topChip") : undefined}
      />
      <Kpi
        label={t("activeDays")}
        value={formatNumber(activeDays, locale)}
        count={{
          to: activeDays,
          format: (value) => formatNumber(value, locale),
        }}
        unit={`/ ${last30.length}`}
        sub={t("ofPeriod", {
          pct: Math.round((activeDays / last30.length) * 100),
        })}
        chip={streak > 0 ? t("streakChip", { n: streak }) : undefined}
      />
    </section>
  );
}
