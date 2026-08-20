"use client";
import { ArrowDown, ArrowUp, Minus } from "@phosphor-icons/react";
import { gainDay } from "@tibiarise/shared";
import { Card, Skeleton } from "@tibiarise/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useProgressionMetrics } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";

/** Rendered wherever a figure the data cannot support would otherwise go. */
const NOT_AVAILABLE = "—";

function xp(value: number | null): string {
  return value === null ? NOT_AVAILABLE : formatNumberToLocale(value);
}

export const ProgressLog = () => {
  const t = useTranslations("CharacterPage.progressLog");
  const format = useFormatter();
  const { metrics, isLoading } = useProgressionMetrics();

  if (isLoading || !metrics) {
    return (
      <Card radius="md" padding="md">
        <div className="grid grid-cols-2 gap-3">
          {[...Array(8)].map((_, i) => (
            <Skeleton key={i} className="h-14 rounded-[var(--radius-sm)]" />
          ))}
        </div>
      </Card>
    );
  }

  const shortDate = (date: string) =>
    format.dateTime(gainDay(date), { day: "2-digit", month: "2-digit" });

  const stats = [
    {
      l: t("xpGained"),
      v: xp(metrics.totalXp),
      dir: Math.sign(metrics.totalXp),
    },
    {
      // Null below a week of coverage, where this would just restate the total.
      l: t("lastWeekXP"),
      v: xp(metrics.weeklyXp),
      dir: null,
    },
    {
      l: t("averageXPByDay"),
      v: xp(
        metrics.avgXpPerCalendarDay === null
          ? null
          : Math.round(metrics.avgXpPerCalendarDay),
      ),
      dir: null,
    },
    {
      l: t("averageXPByWeek"),
      v: xp(
        metrics.avgXpPerWeek === null ? null : Math.round(metrics.avgXpPerWeek),
      ),
      dir: null,
    },
    {
      l: t("bestXPMonth"),
      v: metrics.bestDayInWindow
        ? `+${formatNumberToLocale(metrics.bestDayInWindow.xp)}`
        : NOT_AVAILABLE,
      dir: metrics.bestDayInWindow ? 1 : null,
      sub: metrics.bestDayInWindow
        ? shortDate(metrics.bestDayInWindow.date)
        : undefined,
    },
    {
      l: t("levelsGained"),
      v:
        metrics.levelsGainedInWindow === null
          ? NOT_AVAILABLE
          : String(metrics.levelsGainedInWindow),
      dir:
        metrics.levelsGainedInWindow === null
          ? null
          : Math.sign(metrics.levelsGainedInWindow),
      isLevel: metrics.levelsGainedInWindow !== null,
    },
    // The all-time best is only worth its own tile when it differs from the
    // best inside the window; otherwise it restates the tile above it.
    ...(metrics.bestDayAllTime &&
    metrics.bestDayAllTime.xp !== metrics.bestDayInWindow?.xp
      ? [
          {
            l: t("bestXPTracked"),
            v: `+${formatNumberToLocale(metrics.bestDayAllTime.xp)}`,
            dir: 1,
            sub: shortDate(metrics.bestDayAllTime.date),
          },
        ]
      : []),
    {
      l: t("activeDays"),
      v: `${metrics.activeDays} / ${metrics.trackedDays}`,
      dir: null,
    },
  ];

  return (
    <Card radius="md" padding="md" className="flex flex-col gap-[14px]">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px] font-medium text-ink">{t("title")}</h2>
        <div className="font-mono text-[11px] bg-ink text-paper px-2.5 py-1 rounded-sm font-medium">
          {t("windowLabel", { days: metrics.spanDays })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div
            key={s.l}
            className="bg-paper-3 border border-border rounded-sm px-3 py-2.5"
          >
            <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3 mb-1.5">
              {s.l}
            </div>
            <div
              className={`font-mono text-[13px] font-medium flex items-center gap-1 ${
                s.dir === 1
                  ? "text-sage"
                  : s.dir === -1
                    ? "text-terra-text"
                    : "text-ink"
              }`}
            >
              {s.isLevel && s.dir === 1 && <ArrowUp size={11} weight="bold" />}
              {s.isLevel && s.dir === 0 && <Minus size={11} weight="bold" />}
              {s.isLevel && s.dir === -1 && (
                <ArrowDown size={11} weight="bold" />
              )}
              {s.v}
              {s.sub && (
                <span className="text-ink-3 text-[11px] font-normal ml-0.5">
                  ({s.sub})
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};
