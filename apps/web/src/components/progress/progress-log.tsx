"use client";
import { ArrowDown, ArrowUp } from "@phosphor-icons/react";
import { gainDay } from "@tibiarise/shared";
import { Card, Skeleton } from "@tibiarise/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useProgressionMetrics } from "@/queries/character-data.queries";
import { useLocalizedNumber } from "@/utils/use-localized-number";

/** Rendered wherever a figure the data cannot support would otherwise go. */
const NOT_AVAILABLE = "—";

export const ProgressLog = () => {
  const t = useTranslations("CharacterPage.progressLog");
  const format = useFormatter();
  const fmtNumber = useLocalizedNumber();
  const { metrics, isLoading } = useProgressionMetrics();

  const xp = (value: number | null): string =>
    value === null ? NOT_AVAILABLE : fmtNumber(value);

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
      // Null below a week of coverage, where this would just restate the total.
      l: t("lastWeekXP"),
      v: xp(metrics.weeklyXp),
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
            v: `+${fmtNumber(metrics.bestDayAllTime.xp)}`,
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
          {metrics.lastObservedAt
            ? t("windowLabelTo", {
                days: metrics.spanDays,
                date: shortDate(metrics.lastObservedAt),
              })
            : t("windowLabel", { days: metrics.spanDays })}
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
              className={`flex min-w-0 flex-wrap items-baseline gap-x-1 font-mono text-[13px] font-medium ${
                s.dir === 1
                  ? "text-sage"
                  : s.dir === -1
                    ? "text-terra-text"
                    : "text-ink"
              }`}
            >
              {s.isLevel && s.dir === 1 && <ArrowUp size={11} weight="bold" />}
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
