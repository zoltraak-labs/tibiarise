"use client";

import { SegmentedControl } from "@tibiarise/ui";
import { useLocale } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { formatDuration } from "@/components/party/party-format";
import {
  isHunt,
  type ProfitMetric,
  type ProfitModality,
  type UnifiedProfitDay,
  type UnifiedProfitEntry,
} from "@/domains/profit/unified-profit";
import { type AppLocale, formatGoldKk } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ProfitTimelineChartProps {
  days: UnifiedProfitDay[];
  entries: UnifiedProfitEntry[];
  modality: ProfitModality;
  granularity: "day" | "hunt";
}

interface ChartPoint {
  index: number;
  label: string;
  dateKey: string;
  netProfit: number;
  rate: number;
  duration: number;
  partyProfit: number;
  soloProfit: number;
  partyCount: number;
  soloCount: number;
  totalCount: number;
}

const CHART_WIDTH = 640;
const CHART_HEIGHT = 136;
const PADDING_X = 24;

export function ProfitTimelineChart({
  days,
  entries,
  modality,
  granularity,
}: ProfitTimelineChartProps) {
  const locale = useLocale() as AppLocale;
  const [metric, setMetric] = useState<ProfitMetric>("total");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const strokeColor =
    modality === "party" ? "var(--brand)" : "var(--voc, #4fd18b)";
  const fillGradientId =
    modality === "party" ? "profit-grad-brand" : "profit-grad-voc";

  // Build points in chronological order (oldest to newest for the timeline left-to-right)
  const points: ChartPoint[] = useMemo(() => {
    if (granularity === "day") {
      return days
        .slice()
        .reverse()
        .map((day, index) => ({
          index,
          label: day.dateLabel,
          dateKey: day.dateKey,
          netProfit: day.totalNetProfit,
          rate: day.hourlyRate,
          duration: day.totalDurationMinutes,
          partyProfit: day.partyNetProfit,
          soloProfit: day.soloNetProfit,
          partyCount: day.partyCount,
          soloCount: day.soloCount,
          totalCount: day.partyCount + day.soloCount,
        }));
    }

    // By hunt
    return entries
      .slice()
      .reverse()
      .map((entry, index) => {
        const isParty = entry.type === "party" || entry.type === "drop";
        return {
          index,
          label: entry.huntDay
            ? `${entry.huntDay.split("-")[2]}/${entry.huntDay.split("-")[1]}`
            : "",
          dateKey: entry.huntDay,
          netProfit: entry.netProfit,
          rate: entry.hourlyRate,
          duration: entry.huntDuration,
          partyProfit: isParty ? entry.netProfit : 0,
          soloProfit: !isParty ? entry.netProfit : 0,
          partyCount: isParty ? 1 : 0,
          soloCount: !isParty ? 1 : 0,
          totalCount: isHunt(entry) ? 1 : 0,
        };
      });
  }, [days, entries, granularity]);

  const metricValues = useMemo(() => {
    return points.map((p) => {
      if (metric === "rate") return p.rate;
      if (metric === "time") return p.duration;
      return p.netProfit;
    });
  }, [points, metric]);

  const rawMax = Math.max(...metricValues, 0);
  const rawMin = Math.min(...metricValues, 0);

  const maxValue = rawMax > 0 ? rawMax : 100000;
  const minValue = rawMin < 0 ? rawMin : 0;
  const range = maxValue - minValue || 1;

  const getX = useCallback(
    (index: number) => {
      if (points.length <= 1) return CHART_WIDTH / 2;
      return (
        PADDING_X +
        (index / (points.length - 1)) * (CHART_WIDTH - PADDING_X * 2)
      );
    },
    [points.length],
  );

  const getY = useCallback(
    (val: number) => {
      const ratio = (val - minValue) / range;
      return CHART_HEIGHT - ratio * (CHART_HEIGHT - 20);
    },
    [minValue, range],
  );

  const pathD = useMemo(() => {
    if (points.length === 0) return "";
    return points
      .map((_p, i) => {
        const x = getX(i);
        const y = getY(metricValues[i]);
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [points, metricValues, getX, getY]);

  const areaD = useMemo(() => {
    if (!pathD || points.length === 0) return "";
    const firstX = getX(0);
    const lastX = getX(points.length - 1);
    const bottomY = getY(0);
    return `${pathD} L ${lastX.toFixed(1)},${bottomY.toFixed(1)} L ${firstX.toFixed(1)},${bottomY.toFixed(1)} Z`;
  }, [pathD, points.length, getX, getY]);

  const activePoint =
    hoveredIndex !== null && points[hoveredIndex] ? points[hoveredIndex] : null;

  const activePct =
    activePoint && points.length > 0
      ? (getX(activePoint.index) / CHART_WIDTH) * 100
      : 50;

  const tooltipShift =
    activePct < 20 ? "-10%" : activePct > 80 ? "-90%" : "-50%";

  const formatAxis = (val: number) => {
    if (metric === "time") return formatDuration(val);
    if (metric === "rate") return `${formatGoldKk(val, locale)}/h`;
    return `${formatGoldKk(val, locale)} gp`;
  };

  return (
    <div className="mt-4 flex flex-col gap-2">
      {/* Metric Selector + Count Tag */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl<ProfitMetric>
          aria-label="Métrica do gráfico"
          tone="soft"
          size="sm"
          value={metric}
          onValueChange={setMetric}
          options={[
            { value: "total", label: "Lucro total" },
            { value: "rate", label: "Lucro/hora" },
            { value: "time", label: "Tempo de hunt" },
          ]}
        />
        <span className="font-mono text-[11px] text-ink-3">
          {granularity === "day"
            ? `${points.length} ${points.length === 1 ? "dia" : "dias"} com hunt`
            : `${points.length} ${points.length === 1 ? "hunt" : "hunts"}`}
        </span>
      </div>

      {/* Chart Canvas Area */}
      <div
        className="relative mt-2.5 h-[200px] rounded-[20px] bg-gradient-to-b from-white/[0.02] to-transparent p-3 pt-4 select-none"
        onMouseLeave={() => setHoveredIndex(null)}
      >
        {/* Y Axis Labels and Dashed Lines */}
        <div
          className="pointer-events-none absolute left-0 w-12 text-right font-mono text-[10px] text-ink-3 leading-tight"
          style={{ top: 12 }}
        >
          {formatAxis(maxValue)}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-14 right-0 border-t border-dashed border-line"
          style={{ top: 20 }}
        />

        <div
          className="pointer-events-none absolute left-0 w-12 text-right font-mono text-[10px] text-ink-3 leading-tight"
          style={{ top: 76 }}
        >
          {formatAxis(Math.round(maxValue / 2))}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-14 right-0 border-t border-dashed border-line"
          style={{ top: 84 }}
        />

        <div
          className="pointer-events-none absolute left-0 w-12 text-right font-mono text-[10px] text-ink-3 leading-tight"
          style={{ top: 140 }}
        >
          {formatAxis(0)}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-14 right-0 border-t border-dashed border-line"
          style={{ top: 148 }}
        />

        {/* SVG Graphic */}
        <div className="relative ml-14 h-[146px] w-[calc(100%-56px)]">
          {/* Rich Tooltip Popover */}
          {activePoint && (
            <div
              className="pointer-events-none absolute z-20 min-w-[215px] rounded-[18px] border border-border-strong bg-paper-3 px-3.5 py-2.5 shadow-[var(--shadow-lg)] transition-[left,transform] duration-75"
              style={{
                left: `${activePct}%`,
                top: 4,
                transform: `translateX(${tooltipShift})`,
              }}
            >
              <div className="flex items-center justify-between gap-2 text-[12px] text-ink-2">
                <span className="font-semibold text-ink">
                  {activePoint.label} ·{" "}
                  {activePoint.totalCount === 0
                    ? "Drop"
                    : `${activePoint.totalCount} ${activePoint.totalCount === 1 ? "hunt" : "hunts"}`}
                </span>
                <span className="font-mono text-[11px]">
                  {formatDuration(activePoint.duration)}
                  {activePoint.rate !== 0 &&
                    ` · ${formatGoldKk(activePoint.rate, locale)}/h`}
                </span>
              </div>

              <div className="mt-1 text-[13px] font-semibold text-ink [font-variant-numeric:tabular-nums]">
                Lucro líquido:{" "}
                <strong
                  className={cn(
                    activePoint.netProfit < 0
                      ? "text-danger"
                      : modality === "party"
                        ? "text-brand-text"
                        : "text-[var(--voc-text,#7fe3ac)]",
                  )}
                >
                  {activePoint.netProfit > 0 ? "+" : ""}
                  {formatGoldKk(activePoint.netProfit, locale)} gp
                </strong>
              </div>

              {modality === "all" &&
                (activePoint.partyCount > 0 || activePoint.soloCount > 0) && (
                  <div className="mt-1.5 flex items-center justify-between gap-2.5 border-t border-line pt-1.5 font-mono text-[11px] text-ink-2">
                    <span className="text-brand-text">
                      ● Party: {activePoint.partyProfit > 0 ? "+" : ""}
                      {formatGoldKk(activePoint.partyProfit, locale)} (
                      {activePoint.partyCount})
                    </span>
                    <span className="text-[var(--voc-text,#7fe3ac)]">
                      ● Solo: {activePoint.soloProfit > 0 ? "+" : ""}
                      {formatGoldKk(activePoint.soloProfit, locale)} (
                      {activePoint.soloCount})
                    </span>
                  </div>
                )}
            </div>
          )}
          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT + 10}`}
            preserveAspectRatio="none"
            className="size-full overflow-visible"
          >
            <defs>
              <linearGradient id="profit-grad-voc" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--voc, #4fd18b)"
                  stopOpacity="0.24"
                />
                <stop
                  offset="100%"
                  stopColor="var(--voc, #4fd18b)"
                  stopOpacity="0.0"
                />
              </linearGradient>
              <linearGradient
                id="profit-grad-brand"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.26" />
                <stop
                  offset="100%"
                  stopColor="var(--brand)"
                  stopOpacity="0.0"
                />
              </linearGradient>
            </defs>

            {/* Area Fill */}
            {areaD && <path d={areaD} fill={`url(#${fillGradientId})`} />}

            {/* Crosshair Line on Active Point */}
            {activePoint && (
              <line
                x1={getX(activePoint.index)}
                y1={0}
                x2={getX(activePoint.index)}
                y2={CHART_HEIGHT + 6}
                stroke="var(--ink-3)"
                strokeOpacity={0.45}
                strokeWidth={1}
                strokeDasharray="3 3"
              />
            )}

            {/* Stroke Line */}
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke={strokeColor}
                strokeWidth={2.2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Active Point Circle */}
            {activePoint && (
              <circle
                cx={getX(activePoint.index)}
                cy={getY(metricValues[activePoint.index])}
                r={5}
                fill={strokeColor}
                stroke="var(--paper-2)"
                strokeWidth={2}
              />
            )}

            {/* Transparent Touch/Hover Target Columns */}
            {points.map((p, i) => {
              const x = getX(i);
              const colWidth = CHART_WIDTH / points.length;
              return (
                <rect
                  key={p.dateKey || i}
                  x={x - colWidth / 2}
                  y={0}
                  width={colWidth}
                  height={CHART_HEIGHT + 10}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(i)}
                  onTouchStart={() => setHoveredIndex(i)}
                />
              );
            })}
          </svg>
        </div>

        {/* X Axis Labels */}
        <div className="absolute bottom-1 left-14 right-0 flex justify-between font-mono text-[10px] text-ink-3">
          {points.length > 0 && (
            <>
              <span>{points[0].label}</span>
              {points.length > 2 && (
                <span>{points[Math.floor(points.length / 2)].label}</span>
              )}
              {points.length > 1 && (
                <span>{points[points.length - 1].label}</span>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
