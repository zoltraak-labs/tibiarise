"use client";

import { Card } from "@tibiarise/ui";
import moment from "moment";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { type AppLocale, formatNumber } from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";

const RANGES = [7, 30] as const;
type Range = (typeof RANGES)[number];

type ChartPoint = {
  date: string;
  xp: number;
  level: number;
  isBest: boolean;
};

/** Bars for the last N days, oldest first, with the best day flagged. */
function buildPoints(
  table: { date: string; experience: number; level: number }[],
  range: Range,
): ChartPoint[] {
  const slice = table.slice(0, range).reverse();
  const max = Math.max(...slice.map((day) => day.experience), 0);
  return slice.map((day) => ({
    date: moment(day.date).subtract(1, "day").toISOString(),
    xp: day.experience,
    level: day.level,
    isBest: max > 0 && day.experience === max,
  }));
}

export function ProgressTimeline() {
  const t = useTranslations("CharacterPage.chart");
  const locale = useLocale() as AppLocale;
  const { data, isLoading } = useGetCharacterData();
  const [range, setRange] = useState<Range>(30);

  const points = useMemo(
    () => (data ? buildPoints(data.experienceTable, range) : []),
    [data, range],
  );

  if (isLoading || !data || points.length === 0) return null;

  const average =
    points.reduce((sum, point) => sum + point.xp, 0) / points.length;

  return (
    <Card radius="md" padding="md">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-medium text-ink">{t("title")}</h2>
        <div
          role="group"
          aria-label={t("rangeLabel")}
          className="flex gap-1 rounded-full bg-paper-3 p-1"
        >
          {RANGES.map((value) => {
            const available = data.experienceTable.length >= value;
            return (
              <button
                key={value}
                type="button"
                disabled={!available}
                aria-pressed={range === value}
                onClick={() => setRange(value)}
                className={`h-8 rounded-full px-3 font-mono text-[12px] transition-colors disabled:opacity-40 ${
                  range === value ? "bg-paper-2 text-ink" : "text-ink-3"
                }`}
              >
                {t("rangeOption", { days: value })}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto">
        <div style={{ minWidth: 560 }}>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart
              data={points}
              barSize={range === 7 ? 28 : 14}
              margin={{ top: 16, right: 8, left: 8, bottom: 4 }}
            >
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) =>
                  new Intl.DateTimeFormat(locale, { day: "2-digit" }).format(
                    new Date(value),
                  )
                }
                tick={{
                  fontSize: 10,
                  fontFamily: "var(--font-mono)",
                  fill: "var(--ink-3)",
                }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{
                  fill: "color-mix(in srgb, var(--ink) 4%, transparent)",
                }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const point = payload[0].payload as ChartPoint;
                  return (
                    <div className="rounded-[14px] bg-paper-2 px-3 py-2 text-[12px] shadow-[var(--shadow)]">
                      <p className="font-mono text-ink">
                        {new Intl.DateTimeFormat(locale, {
                          day: "2-digit",
                          month: "short",
                        }).format(new Date(point.date))}
                      </p>
                      <p className="font-mono text-ink-2">
                        {formatNumber(point.xp, locale)} XP
                      </p>
                    </div>
                  );
                }}
              />
              <ReferenceLine
                y={average}
                stroke="var(--ink-3)"
                strokeDasharray="4 4"
              />
              <Bar dataKey="xp" radius={[8, 8, 0, 0]}>
                {points.map((point) => (
                  <Cell
                    key={point.date}
                    fill={
                      point.isBest
                        ? "var(--brand)"
                        : point.xp > 0
                          ? "var(--voc, var(--brand-text))"
                          : "var(--paper-4)"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <p className="mt-2 font-mono text-[11px] text-ink-3">
        {t("averageLine", { value: formatNumber(Math.round(average), locale) })}
      </p>
    </Card>
  );
}
