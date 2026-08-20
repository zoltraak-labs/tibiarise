"use client";

import { gainDay } from "@tibiarise/shared";
import { Card } from "@tibiarise/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useProgressionMetrics } from "@/queries/character-data.queries";
import { useLocalizedNumber } from "@/utils/use-localized-number";

const MS_PER_DAY = 86_400_000;
/** "all" spans every day the character has data for, capped so the axis stays readable. */
const RANGES = [7, 30, "all"] as const;
const ALL_RANGE_CAP_DAYS = 120;
type Range = (typeof RANGES)[number];

type Slot = {
  date: string;
  xp: number;
  level: number;
  tracked: boolean;
  /** Non-zero only for slots needing a visible stub: untracked, or a real zero. */
  marker: number;
  isNegative: boolean;
  isBest: boolean;
  clipped: boolean;
};

function dayKey(value: string | Date): string {
  return new Date(value).toISOString().slice(0, 10);
}

/**
 * One slot per calendar day, whether or not we tracked it.
 *
 * The chart used to map only the rows that existed onto evenly spaced bars, so
 * the x-axis was row index wearing date labels: a five-week gap rendered as one
 * bar-width, and three rows spread evenly across a "30 day" plot.
 */
function buildSlots(
  days: { date: string; experience: number; level: number }[],
  dayCount: number,
): { slots: Slot[]; softMax: number; clippedBest: Slot | null } {
  if (days.length === 0) return { slots: [], softMax: 1, clippedBest: null };

  const byDay = new Map(days.map((d) => [dayKey(gainDay(d.date)), d]));
  const end = gainDay(days[0].date).getTime();

  const raw: Omit<Slot, "marker" | "isBest" | "clipped">[] = [];
  for (let i = dayCount - 1; i >= 0; i--) {
    const at = new Date(end - i * MS_PER_DAY);
    const hit = byDay.get(dayKey(at));
    raw.push({
      date: at.toISOString(),
      xp: hit?.experience ?? 0,
      level: hit?.level ?? 0,
      tracked: Boolean(hit),
      isNegative: (hit?.experience ?? 0) < 0,
    });
  }

  // A single huge day used to flatten every other bar to 2-4px. Cap the axis at
  // a typical maximum and clip the outlier instead of rescaling everything to
  // it; the exact value stays in the tooltip and in the caption below.
  const positives = raw
    .filter((slot) => slot.tracked && slot.xp > 0)
    .map((slot) => slot.xp)
    .sort((a, b) => a - b);
  const max = positives.at(-1) ?? 0;
  const median = positives.length
    ? positives[Math.floor(positives.length / 2)]
    : 0;
  const softMax = median > 0 ? Math.min(max, Math.max(median * 4, 1)) : max;

  const slots: Slot[] = raw.map((slot) => ({
    ...slot,
    isBest: slot.tracked && slot.xp === max && max > 0,
    clipped: slot.xp > softMax,
    // Untracked days and genuine zero days both need to be visible, and
    // distinguishable from each other.
    marker:
      !slot.tracked || slot.xp === 0 ? Math.max((softMax || 1) * 0.02, 1) : 0,
  }));

  return {
    slots,
    softMax: softMax || 1,
    clippedBest: slots.find((slot) => slot.clipped && slot.isBest) ?? null,
  };
}

export function ProgressTimeline() {
  const { metrics, isLoading } = useProgressionMetrics();
  const t = useTranslations("CharacterPage.timeline");
  const format = useFormatter();
  const fmtNumber = useLocalizedNumber();
  const [range, setRange] = useState<Range | null>(null);

  const days = metrics?.window ?? [];
  const spanDays = metrics?.spanDays ?? 0;

  // Days covered by each option, and the default. A sparse or stale character
  // has almost nothing inside the last 30 calendar days, so defaulting to 30
  // there would show an almost empty chart; fall back to the full span.
  const allDays = Math.min(Math.max(spanDays, 1), ALL_RANGE_CAP_DAYS);
  const trackedInLast30 = useMemo(
    () => buildSlots(days, 30).slots.filter((slot) => slot.tracked).length,
    [days],
  );
  // Only offer the span option when it shows something 30d does not.
  const spanAddsDays = allDays > 30;
  const offeredRanges: Range[] = spanAddsDays ? [7, 30, "all"] : [7, 30];
  const fallbackRange: Range =
    trackedInLast30 >= 3 ? 30 : spanAddsDays ? "all" : 30;
  const requested = range && offeredRanges.includes(range) ? range : null;
  const effectiveRange: Range = requested ?? fallbackRange;
  const dayCount = effectiveRange === "all" ? allDays : effectiveRange;

  const built = useMemo(() => buildSlots(days, dayCount), [days, dayCount]);

  if (isLoading || !metrics) return null;

  const dateLabel = (iso: string) =>
    format.dateTime(new Date(iso), { day: "2-digit", month: "2-digit" });

  return (
    <Card radius="md" padding="md">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[15px] font-medium text-ink">{t("title")}</h2>
        <div
          role="group"
          aria-label={t("rangeLabel")}
          className="flex overflow-hidden rounded-sm border border-border"
        >
          {offeredRanges.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={effectiveRange === option}
              onClick={() => setRange(option)}
              className={`min-h-11 min-w-11 px-3.5 font-mono text-[11px] transition-colors ${
                effectiveRange === option
                  ? "bg-ink text-paper"
                  : "bg-transparent text-ink-3 hover:text-ink"
              }`}
            >
              {option === "all"
                ? t("rangeOption", { days: allDays })
                : t("rangeOption", { days: option })}
            </button>
          ))}
        </div>
      </div>

      {/* Decorative: every value here is also in the table below, which is the
          accessible reading of the same data. */}
      <div aria-hidden="true" tabIndex={-1}>
        <ResponsiveContainer width="100%" height={140}>
          <BarChart
            accessibilityLayer={false}
            data={built.slots}
            margin={{ top: 6, right: 2, left: 2, bottom: 4 }}
          >
            <XAxis
              dataKey="date"
              interval="preserveStartEnd"
              minTickGap={30}
              tickFormatter={(d: string) => {
                const at = new Date(d);
                // Name the month when the window crosses into a new one,
                // otherwise the axis reads "29 31 02 04" with no anchor.
                return at.getUTCDate() <= 2
                  ? format.dateTime(at, { day: "2-digit", month: "2-digit" })
                  : format.dateTime(at, { day: "2-digit" });
              }}
              tick={{
                fontSize: 11,
                fontFamily: "var(--font-mono)",
                fill: "var(--color-ink-3)",
              }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis hide domain={[0, built.softMax]} allowDataOverflow />
            <Tooltip
              cursor={{ fill: "rgba(0,0,0,0.04)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const slot = payload[0].payload as Slot;
                return (
                  <div className="rounded-sm border border-border bg-paper-2 px-3 py-2 text-[12px]">
                    <p className="mb-0.5 font-mono font-medium text-ink">
                      {dateLabel(slot.date)}
                    </p>
                    {slot.tracked ? (
                      <>
                        <p
                          className={`font-mono ${slot.isNegative ? "text-terra-text" : "text-sage"}`}
                        >
                          {slot.xp === 0
                            ? t("zero")
                            : `${fmtNumber(slot.xp)} XP`}
                        </p>
                        {slot.level > 0 && (
                          <p className="mt-0.5 font-mono text-[11px] text-ink-3">
                            lv. {slot.level}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="font-mono text-ink-3">{t("untracked")}</p>
                    )}
                  </div>
                );
              }}
            />
            <ReferenceLine y={0} stroke="var(--border)" strokeWidth={1} />

            <Bar dataKey="marker" radius={[1, 1, 0, 0]} barSize={10}>
              {built.slots.map((slot) => (
                <Cell
                  key={`m-${slot.date}`}
                  fill={
                    slot.tracked ? "var(--color-ink-2)" : "var(--color-ink-4)"
                  }
                />
              ))}
            </Bar>

            <Bar dataKey="xp" radius={[2, 2, 0, 0]} barSize={10}>
              {built.slots.map((slot) => (
                <Cell
                  key={`x-${slot.date}`}
                  fill={
                    slot.isNegative
                      ? "var(--color-terra)"
                      : slot.clipped
                        ? "var(--color-sage-dark)"
                        : "var(--color-sage-mid)"
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px] text-ink-3">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[1px] bg-sage-mid" />
          {t("legendGained")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[1px] bg-ink-2" />
          {t("zero")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-[1px] border border-dashed border-ink-3 bg-transparent" />
          {t("untracked")}
        </span>
      </div>

      {metrics.totalTrackedDays > metrics.trackedDays && (
        <p className="mt-2 font-mono text-[11px] leading-relaxed text-ink-3">
          {t("coverageNote", {
            shown: metrics.trackedDays,
            total: metrics.totalTrackedDays,
          })}
        </p>
      )}

      {built.clippedBest && (
        <p className="mt-2 font-mono text-[11px] leading-relaxed text-ink-3">
          {t("clippedNote", {
            xp: fmtNumber(built.clippedBest.xp),
            date: dateLabel(built.clippedBest.date),
          })}
        </p>
      )}
    </Card>
  );
}
