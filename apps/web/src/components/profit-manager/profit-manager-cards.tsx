"use client";

import { useAtomValue } from "jotai";
import { useLocale, useTranslations } from "next-intl";
import { DISPLAY_FONT } from "@/components/dashboard/account-glyphs";
import { formatDuration, splitUnit } from "@/components/party/party-format";
import { CountUp } from "@/components/shared/count-up";
import { isHunt } from "@/domains/profit/unified-profit";
import { type AppLocale, formatGoldKk, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  type ProfitItem,
  profitHistoryStore,
} from "@/stores/profit-history.store";

/** Entries saved before the unified history have no type: they are hunts. */
const isHuntEntry = (entry: ProfitItem) => !("type" in entry) || isHunt(entry);

interface Kpi {
  label: string;
  value: string;
  /** Raw number behind `value`, so it can count up. */
  amount?: number;
  format?: (value: number) => string;
  unit?: string;
  full?: string;
  note: string;
  accent?: boolean;
}

function KpiTile({ kpi }: { kpi: Kpi }) {
  return (
    <div
      data-reveal=""
      className="min-w-0 rounded-[24px] bg-paper-2 px-[22px] py-5 shadow-[var(--shadow)]"
    >
      <div className="text-[13px] text-ink-2">{kpi.label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span
          className={cn(
            "font-display text-[38px] font-semibold leading-tight tracking-[-0.015em] [font-variant-numeric:lining-nums]",
            kpi.value === "—"
              ? "text-ink-3"
              : kpi.accent
                ? "text-brand-text"
                : "text-ink",
          )}
          style={DISPLAY_FONT}
        >
          {kpi.amount !== undefined && kpi.format ? (
            <CountUp value={kpi.amount} format={kpi.format} />
          ) : (
            kpi.value
          )}
        </span>
        {kpi.unit && (
          <span className="text-[15px] font-medium text-ink-2">{kpi.unit}</span>
        )}
      </div>
      {kpi.full && (
        <div className="truncate text-[13px] text-ink-2 [font-variant-numeric:tabular-nums]">
          {kpi.full}
        </div>
      )}
      <div className="truncate text-[13px] text-ink-2">{kpi.note}</div>
    </div>
  );
}

/**
 * The four Profit Manager KPIs. They read the hunts of the selected period
 * from the table's store and show "—" until the first hunt is registered.
 */
export const ProfitManagerCards = ({ empty }: { empty: boolean }) => {
  const t = useTranslations("Dashboard.ProfitManagerPage.profitCards");
  const locale = useLocale() as AppLocale;
  const { history } = useAtomValue(profitHistoryStore);
  const entries = empty ? [] : history;

  // Sold drops are part of the total, but they are not hunts.
  const hunts = entries.filter(isHuntEntry);
  const totalHunts = hunts.length;
  const totalProfit = entries.reduce(
    (acc, entry) => acc + (Number(entry.netProfit) || 0),
    0,
  );
  const best = hunts.reduce<(typeof entries)[number] | null>(
    (top, entry) =>
      !top || Number(entry.netProfit) > Number(top.netProfit) ? entry : top,
    null,
  );
  const huntProfit = hunts.reduce(
    (acc, entry) => acc + (Number(entry.netProfit) || 0),
    0,
  );
  const avgPerHunt = totalHunts > 0 ? Math.round(huntProfit / totalHunts) : 0;
  const totalMinutes = entries.reduce(
    (acc, entry) => acc + (Number(entry.huntDuration) || 0),
    0,
  );

  const goldValue = (value: number) =>
    splitUnit(formatGoldKk(value, locale)).value;
  const gold = (value: number) => ({
    ...splitUnit(formatGoldKk(value, locale)),
    amount: value,
    format: goldValue,
    full: `${formatNumber(value, locale)} gp`,
  });

  const kpis: Kpi[] =
    entries.length === 0
      ? [
          { label: t("totalProfit.title"), value: "—", note: t("noteEmpty") },
          {
            label: t("bestProfit.title"),
            value: "—",
            note: t("bestProfit.noteEmpty"),
          },
          {
            label: t("avgPerHunt.title"),
            value: "—",
            note: t("avgPerHunt.note"),
          },
          {
            label: t("timeHunted.title"),
            value: "—",
            note: t("timeHunted.noteEmpty"),
          },
        ]
      : [
          {
            label: t("totalProfit.title"),
            ...gold(totalProfit),
            note: t("totalProfit.note", { totalHunts }),
            accent: totalProfit > 0,
          },
          {
            label: t("bestProfit.title"),
            ...(best ? gold(Number(best.netProfit)) : { value: "—" }),
            note: best?.huntName
              ? t("bestProfit.note", { hunt: best.huntName })
              : t("bestProfit.noteEmpty"),
          },
          {
            label: t("avgPerHunt.title"),
            ...(totalHunts > 0 ? gold(avgPerHunt) : { value: "—" }),
            note: t("avgPerHunt.note"),
          },
          {
            label: t("timeHunted.title"),
            value: formatDuration(totalMinutes),
            amount: totalMinutes,
            format: formatDuration,
            note: t("timeHunted.note", { count: totalHunts }),
          },
        ];

  return (
    <section
      aria-label={t("label")}
      className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4"
    >
      {kpis.map((kpi) => (
        <KpiTile key={kpi.label} kpi={kpi} />
      ))}
    </section>
  );
};
