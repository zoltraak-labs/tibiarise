"use client";

import { useTranslations } from "next-intl";
import type { DayValue } from "@/domains/dashboard/series";
import { cn } from "@/lib/utils";
import { useFormat } from "./shared";

/**
 * Bars of daily gains around a shared baseline: losses hang below it and a
 * day without an observation is a stub.
 */
function Bars({
  days,
  height,
  color,
  label,
  target,
}: {
  days: readonly DayValue[];
  height: number;
  color: (day: DayValue, index: number) => string;
  label?: (day: DayValue) => string | null;
  /** Today's bar drawn as the XP still to make. */
  target?: { day: string; value: number } | null;
}) {
  const values = days.map((d) =>
    d.day === target?.day ? target.value : (d.value ?? 0),
  );
  const up = Math.max(0, ...values);
  const down = Math.max(0, ...values.map((v) => -v));
  const scale = height / Math.max(up + down, 1);

  return (
    <div className="flex items-stretch gap-[3px] sm:gap-2">
      {days.map((day, index) => {
        const value = values[index];
        const dashed = day.day === target?.day;
        const text = label?.({ day: day.day, value });
        return (
          <div key={day.day} className="flex min-w-0 flex-1 flex-col">
            <div
              className="flex flex-col justify-end"
              style={{ height: up * scale + (label ? 18 : 0) }}
            >
              {value >= 0 && (
                <>
                  {text && (
                    <span className="mb-1 truncate text-center text-[11px] text-ink-2">
                      {text}
                    </span>
                  )}
                  <span
                    className={cn(
                      "block rounded-[6px] sm:rounded-[10px]",
                      dashed
                        ? "border-[1.5px] border-dashed border-brand bg-brand-tint"
                        : value === 0
                          ? "bg-paper-4"
                          : color(day, index),
                    )}
                    style={{ height: Math.max(value * scale, 3) }}
                  />
                </>
              )}
            </div>
            {down > 0 && (
              <div style={{ height: down * scale + (label ? 18 : 0) }}>
                {value < 0 && (
                  <>
                    <span
                      className="block rounded-[6px] bg-danger sm:rounded-[10px]"
                      style={{ height: Math.max(-value * scale, 3) }}
                    />
                    {text && (
                      <span className="mt-1 block truncate text-center text-[11px] text-danger">
                        {text}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function WeekChart({
  days,
  today,
  record,
  missing,
}: {
  days: readonly DayValue[];
  today: string;
  record: number | null;
  /** XP the current suggestion asks for today, if it asks for XP. */
  missing: number | null;
}) {
  const t = useTranslations("Dashboard.Personal.week");
  const format = useFormat();
  const total = days.reduce((sum, d) => sum + (d.value ?? 0), 0);

  return (
    <figure className="min-w-0">
      <figcaption className="mb-3 flex justify-between gap-3 text-[13px]">
        <span className="text-ink-2">{t("title")}</span>
        <span className={cn("font-medium", total < 0 && "text-danger")}>
          {record
            ? t("of", { value: format.xp(total), record: format.xp(record) })
            : t("total", { value: format.xp(total) })}
        </span>
      </figcaption>
      <Bars
        days={days}
        height={150}
        color={() => "bg-brand"}
        label={(d) =>
          d.value && (d.day <= today || d.value !== 0)
            ? format.millions(d.value)
            : null
        }
        target={missing ? { day: today, value: missing } : null}
      />
      <div className="mt-2 flex gap-[3px] text-center text-[11px] text-ink-2 sm:gap-2">
        {days.map((d) => (
          <span
            key={d.day}
            className={cn(
              "min-w-0 flex-1 truncate",
              d.day === today && "font-semibold text-ink",
            )}
          >
            {d.day === today ? t("today") : format.weekday(d.day)}
          </span>
        ))}
      </div>
    </figure>
  );
}

export function MonthChart({
  days,
  weekStart,
}: {
  days: readonly DayValue[];
  weekStart: string;
}) {
  const format = useFormat();
  return (
    <figure className="min-w-0">
      <Bars
        days={days}
        height={190}
        color={(d) => (d.day >= weekStart ? "bg-brand" : "bg-brand/45")}
      />
      <figcaption className="mt-2 flex justify-between text-[11px] text-ink-2">
        {[0, 7, 14, 21, days.length - 1].map((index) =>
          days[index] ? (
            <span key={days[index].day}>{format.day(days[index].day)}</span>
          ) : null,
        )}
      </figcaption>
    </figure>
  );
}

export function LevelChart({
  days,
  goal,
  onGoal,
}: {
  days: readonly DayValue[];
  goal: number;
  onGoal: () => void;
}) {
  const t = useTranslations("Dashboard.Personal.levels");
  const format = useFormat();
  const known = days.filter(
    (d): d is { day: string; value: number } => d.value !== null,
  );
  const first = known[0];
  const last = known[known.length - 1];
  if (!first || !last) return null;

  const low = first.value;
  // A far goal would flatten the line, so it stays pinned near the top.
  const top = Math.min(goal, last.value + Math.max(last.value - low, 4));
  const span = Math.max(top - low, 1);
  const x = (index: number) => (index / Math.max(days.length, 1)) * 100;
  const y = (level: number) => 90 - ((level - low) / span) * 80;
  const line = days
    .map((d, i) =>
      d.value === null ? "" : `${x(i)},${y(d.value)} ${x(i + 1)},${y(d.value)}`,
    )
    .filter(Boolean)
    .join(" ");

  return (
    <figure className="min-w-0">
      <figcaption className="mb-3 flex items-center justify-between gap-3 text-[13px] text-ink-2">
        <span>{t("title")}</span>
        <button
          type="button"
          onClick={onGoal}
          className="min-h-9 cursor-pointer rounded-full underline-offset-2 hover:text-ink hover:underline"
        >
          {t("goal", { level: format.number(goal) })}
        </button>
      </figcaption>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="h-[170px] w-full overflow-visible"
        aria-hidden="true"
      >
        <line
          x1="0"
          x2="100"
          y1={y(top)}
          y2={y(top)}
          className="stroke-ink-2"
          strokeDasharray="2 3"
          vectorEffect="non-scaling-stroke"
        />
        <polygon
          points={`${x(days.findIndex((d) => d.value !== null))},100 ${line} ${x(days.length)},100`}
          className="fill-brand-tint"
        />
        <polyline
          points={line}
          fill="none"
          className="stroke-brand"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="mt-2 flex justify-between text-[11px] text-ink-2">
        <span>
          {t("from", {
            level: format.number(first.value),
            date: format.day(first.day),
          })}
        </span>
        <span className="text-ink">
          {t("now", { level: format.number(last.value) })}
        </span>
      </div>
    </figure>
  );
}
