"use client";

import type React from "react";
import { cn } from "../utils/cn";
import { ActiveIndicator } from "./ActiveIndicator";

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  /** Accessible name when the label is short or an icon ("7D" → "7 dias"). */
  ariaLabel?: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onValueChange: (value: T) => void;
  /** Accessible name of the group ("Período"). */
  "aria-label": string;
  /**
   * Track colour: "soft" on surface cards (default), "surface" on the page
   * background or on soft blocks.
   */
  tone?: "soft" | "surface";
  size?: "sm" | "md";
  /** Stretch the segments to fill the width. */
  fullWidth?: boolean;
  className?: string;
}

/**
 * Pill segmented control (spec §2.5). Buttons with aria-pressed inside a
 * labelled group, as in the canvas. Each segment keeps a 44px tall hit area.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onValueChange,
  "aria-label": ariaLabel,
  tone = "soft",
  size = "md",
  fullWidth = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full p-1 scrollbar-none",
        tone === "soft" ? "bg-paper-3" : "bg-paper-2 shadow-[var(--shadow)]",
        fullWidth && "flex w-full",
        className,
      )}
    >
      <ActiveIndicator
        className={
          tone === "soft" ? "bg-paper-2 shadow-[var(--shadow)]" : "bg-paper-3"
        }
      />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            aria-label={option.ariaLabel}
            disabled={option.disabled}
            onClick={() => onValueChange(option.value)}
            className={cn(
              "relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border-0 font-sans transition-[color,transform] duration-150 active:scale-[0.97]",
              "after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
              "disabled:cursor-not-allowed disabled:opacity-50",
              size === "md"
                ? "h-9 px-3.5 text-[13px]"
                : "h-[30px] px-3 text-[13px]",
              fullWidth && "flex-1",
              // The sliding ActiveIndicator paints the active pill.
              active
                ? "bg-transparent font-medium text-ink"
                : "bg-transparent text-ink-2 hover:text-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
