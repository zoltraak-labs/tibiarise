import type React from "react";
import { cn } from "../utils/cn";

export type KpiChipTone = "accent" | "neutral" | "gold" | "danger";

const CHIP_TONE: Record<KpiChipTone, string> = {
  accent: "bg-voc-tint text-voc-text",
  neutral: "bg-paper-3 text-ink-2",
  gold: "bg-gold-tint text-gold-text",
  danger: "bg-paper-3 text-danger",
};

export interface KpiCardProps {
  label: React.ReactNode;
  /**
   * The headline number, already formatted for the locale ("1,09"). Pass
   * "—" when there is no data; the unit and detail are then hidden.
   */
  value: React.ReactNode;
  /** Smaller unit next to the value ("bi", "mi", "/ 30"). */
  unit?: React.ReactNode;
  /** Full value or context under the number, in mono ("1.091.449.230"). */
  detail?: React.ReactNode;
  /** Context pill in the top-right corner ("+12 lvls", "30d"). */
  chip?: React.ReactNode;
  chipTone?: KpiChipTone;
  /** Visual size of the number: 42px (default) or 34px for dense grids. */
  size?: "md" | "sm";
  /** Render inside a soft block instead of a surface card. */
  tone?: "surface" | "soft";
  className?: string;
}

const EMPTY = "—";

/**
 * KPI card (spec §2.5): label, big Fraunces number with a smaller unit,
 * the full value in mono underneath and an optional context chip.
 */
export function KpiCard({
  label,
  value,
  unit,
  detail,
  chip,
  chipTone = "neutral",
  size = "md",
  tone = "surface",
  className,
}: KpiCardProps) {
  const empty = value === EMPTY || value === null || value === undefined;

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-[24px] px-[22px] py-5",
        tone === "surface" ? "bg-paper-2 shadow-[var(--shadow)]" : "bg-paper-3",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[13px] text-ink-2">{label}</span>
        {chip && !empty && (
          <span
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full px-[9px] py-0.5 text-xs font-medium",
              CHIP_TONE[chipTone],
            )}
          >
            {chip}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex min-w-0 items-baseline gap-1.5">
        <span
          className={cn(
            "font-display font-semibold leading-[1.05] tracking-[-0.02em] text-ink [font-variant-numeric:lining-nums]",
            size === "md" ? "text-[42px]" : "text-[34px]",
            empty && "text-ink-2",
          )}
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {empty ? EMPTY : value}
        </span>
        {unit && !empty && (
          <span className="text-[15px] font-medium text-ink-2">{unit}</span>
        )}
      </div>
      {detail && !empty && (
        <span className="truncate font-mono text-xs text-ink-2">{detail}</span>
      )}
    </div>
  );
}
