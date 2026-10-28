"use client";

import { ActiveIndicator } from "@tibiarise/ui";
import { motion, useInView, useReducedMotion } from "framer-motion";
import moment from "moment";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  type AppLocale,
  formatCompact,
  formatDate,
  formatNumber,
} from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { useCharacterHistory } from "./use-character-history";

const RANGES = [7, 30, 90, 365] as const;
type Range = (typeof RANGES)[number];

const CHART_HEIGHT = 200;
const MIN_BAR = 8;
const EASE = [0.16, 1, 0.3, 1] as const;
// Bars rise one after another; long ranges share the same total stagger.
const STAGGER_S = 0.012;
const MAX_STAGGER_S = 0.4;

/** Snapshots close the day before their stored date. */
const dayOf = (date: string) => moment(date).subtract(1, "day").toDate();

/** Bars for the last N days with the average and the best day. */
export function ProgressTimeline() {
  const t = useTranslations("CharacterPage.chart");
  const locale = useLocale() as AppLocale;
  const { data, isLoading } = useGetCharacterData();
  const [range, setRange] = useState<Range>(30);
  const [hovered, setHovered] = useState<number | null>(null);
  const history = useCharacterHistory(range);
  const reduce = useReducedMotion();
  const chartRef = useRef<HTMLDivElement>(null);
  const inView = useInView(chartRef, { once: true, amount: 0.3 });
  // Bars grow only on the first view; later range changes swap in place.
  const grown = useRef(false);
  useEffect(() => {
    if (!inView) return;
    const id = window.setTimeout(() => {
      grown.current = true;
    }, 0);
    return () => window.clearTimeout(id);
  }, [inView]);

  const points = useMemo(
    () =>
      history.rows
        .slice()
        .reverse()
        .map((row) => ({ date: dayOf(row.date), xp: row.experience })),
    [history.rows],
  );

  if (isLoading || !data || points.length === 0) return null;

  const max = Math.max(...points.map((point) => point.xp), 0);
  const average =
    points.reduce((sum, point) => sum + point.xp, 0) / points.length;
  const bestIndex =
    max > 0 ? points.findIndex((point) => point.xp === max) : -1;
  const activeDays = points.filter((point) => point.xp > 0).length;
  const avgPx = max > 0 ? Math.round((average / max) * CHART_HEIGHT) : 0;
  const first = points[0].date;
  const last = points[points.length - 1].date;
  const dense = points.length > 31;
  // 90 and 365 bars cannot afford the 6px gap of the 30-day view.
  const gapClass =
    points.length > 120 ? "gap-0" : dense ? "gap-px" : "gap-[3px] sm:gap-1.5";
  const position = (index: number) => (index + 0.5) / points.length;
  // Keep the floating labels inside the card near either edge.
  const shift = (index: number) =>
    position(index) < 0.15 ? "-10%" : position(index) > 0.8 ? "-90%" : "-50%";
  const short = { day: "numeric", month: "short" } as const;
  const bestLabel =
    bestIndex >= 0
      ? `${formatDate(points[bestIndex].date, locale, short)} · +${formatCompact(max, locale)}`
      : "";
  const total = data.pagination.total;
  const step = Math.min(STAGGER_S, MAX_STAGGER_S / points.length);

  const labelFor = (date: Date, index: number) => {
    if (!dense) return String(date.getDate());
    return date.getDate() === 1 || index === 0
      ? formatDate(date, locale, { month: "short" })
      : "";
  };

  return (
    <section
      aria-labelledby="xp-per-day"
      data-reveal=""
      className="rounded-[32px] bg-paper-2 px-6 pb-5 pt-6 shadow-[var(--shadow)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="xp-per-day"
            className="font-display text-[24px] font-semibold tracking-[-0.015em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("title")}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-3">
            {t("closes", {
              start: formatDate(first, locale, short),
              end: formatDate(last, locale, short),
            })}
          </p>
        </div>
        <div
          role="group"
          aria-label={t("rangeLabel")}
          className="relative flex gap-0.5 rounded-full bg-paper-3 p-1"
        >
          <ActiveIndicator className="bg-paper-2" />
          {RANGES.map((value, index) => {
            const previous = RANGES[index - 1] ?? 0;
            const available = value <= 30 || total > previous;
            return (
              <button
                key={value}
                type="button"
                disabled={!available}
                aria-pressed={range === value}
                onClick={() => {
                  setHovered(null);
                  setRange(value);
                }}
                className={`press relative h-[30px] min-w-11 rounded-full px-3 text-[13px] disabled:opacity-40 ${
                  range === value ? "font-medium text-ink" : "text-ink-3"
                }`}
              >
                {value === 365
                  ? t("rangeYear")
                  : t("rangeOption", { days: value })}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="img"
        aria-label={t("ariaLabel", {
          days: points.length,
          active: activeDays,
          best: bestLabel || "—",
        })}
        ref={chartRef}
        className={`relative mt-7 flex items-end ${gapClass}`}
        style={{ height: CHART_HEIGHT + 30 }}
      >
        {avgPx > 0 && (
          <>
            <div
              aria-hidden="true"
              className="absolute inset-x-0 border-t-[1.5px] border-dashed border-ink-4"
              style={{ bottom: avgPx }}
            />
            <div
              aria-hidden="true"
              className="absolute right-0 bg-paper-2 pl-1.5 text-[11px] text-ink-3"
              style={{ bottom: avgPx + 4 }}
            >
              {t("averageLabel", {
                value: formatCompact(Math.round(average), locale),
              })}
            </div>
          </>
        )}
        {bestIndex >= 0 && hovered === null && (
          <div
            aria-hidden="true"
            className="absolute -top-3.5 whitespace-nowrap rounded-full bg-ink px-2.5 py-[5px] text-[12px] font-medium text-paper"
            style={{
              left: `${position(bestIndex) * 100}%`,
              transform: `translateX(${shift(bestIndex)})`,
            }}
          >
            {bestLabel}
          </div>
        )}
        {hovered !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-3.5 z-10 whitespace-nowrap rounded-[14px] bg-ink px-3 py-1.5 text-[12px] text-paper"
            style={{
              left: `${position(hovered) * 100}%`,
              transform: `translateX(${shift(hovered)})`,
            }}
          >
            {formatDate(points[hovered].date, locale, short)} ·{" "}
            {points[hovered].xp > 0
              ? `+${formatNumber(points[hovered].xp, locale)} XP`
              : t("noHunt")}
          </div>
        )}
        {points.map((point, index) => (
          <div
            key={point.date.toISOString()}
            aria-hidden="true"
            onMouseEnter={() => setHovered(index)}
            onMouseLeave={() => setHovered(null)}
            className="flex h-full min-w-0 flex-1 items-end"
          >
            <motion.div
              initial={reduce || grown.current ? false : { scaleY: 0 }}
              animate={inView ? { scaleY: 1 } : undefined}
              transition={{
                duration: 0.6,
                ease: EASE,
                delay: index * step,
              }}
              className={`w-full origin-bottom ${points.length > 120 ? "rounded-[1px]" : dense ? "rounded-[3px]" : "rounded-lg"} ${point.xp > 0 ? "" : "bg-ink-4"}`}
              style={{
                height:
                  point.xp > 0
                    ? Math.max(
                        MIN_BAR,
                        Math.round((point.xp / max) * CHART_HEIGHT),
                      )
                    : MIN_BAR,
                background: point.xp > 0 ? "var(--voc)" : undefined,
              }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className={`mt-2.5 flex ${gapClass}`}>
        {points.map((point, index) => (
          <span
            key={point.date.toISOString()}
            className={`min-w-0 flex-1 overflow-visible whitespace-nowrap text-center font-mono text-[10px] text-ink-3 ${
              // On phones a 30-day axis only fits every fifth day, counted back from today.
              !dense && (points.length - 1 - index) % 5 !== 0
                ? "max-sm:invisible"
                : ""
            }`}
          >
            {labelFor(point.date, index)}
          </span>
        ))}
      </div>
    </section>
  );
}
