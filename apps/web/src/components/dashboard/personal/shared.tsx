"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";
import {
  type AppLocale,
  calendarDay,
  formatCompact,
  formatDate,
  formatGoldKk,
  formatNumber,
  INTL_LOCALE,
} from "@/lib/format";
import { cn } from "@/lib/utils";

export const PRIMARY =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-brand px-5 text-sm font-semibold text-[#0d0e10] transition-[filter] hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60";
export const SECONDARY =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-paper-3 px-5 text-sm font-medium text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
export const CHIP =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-paper-3 px-4 text-[13px] text-ink transition-colors hover:bg-paper-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:min-h-9";

export function Panel({
  className,
  children,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "min-w-0 rounded-[28px] bg-paper-2 p-5 shadow-[var(--shadow)] sm:p-7",
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export function PanelTitle({
  id,
  title,
  subtitle,
  action,
}: {
  id: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2
          id={id}
          className="text-xl font-semibold tracking-[-0.01em] text-ink"
        >
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-[13px] text-ink-2">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** Numbers and dates of the dashboard, in the reader's locale. */
export function useFormat() {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("Dashboard.Personal.next");

  return {
    locale,
    number: (value: number) => formatNumber(value, locale),
    xp: (value: number) => formatCompact(Math.round(value), locale),
    /** Chart labels: millions without the unit, stated by the title. */
    millions: (value: number) =>
      new Intl.NumberFormat(INTL_LOCALE[locale], {
        maximumFractionDigits: 1,
      }).format(value / 1_000_000),
    gold: (value: number) => formatGoldKk(value, locale),
    percent: (fraction: number) =>
      new Intl.NumberFormat(INTL_LOCALE[locale], {
        style: "percent",
        maximumFractionDigits: 0,
      }).format(Math.max(fraction, 0.01)),
    signedPercent: (fraction: number) =>
      new Intl.NumberFormat(INTL_LOCALE[locale], {
        style: "percent",
        maximumFractionDigits: 0,
        signDisplay: "exceptZero",
      }).format(fraction),
    day: (day: string) =>
      formatDate(calendarDay(day), locale, {
        day: "numeric",
        month: "short",
      }),
    longDay: (date: Date) =>
      formatDate(date, locale, { day: "numeric", month: "long" }),
    weekday: (day: string) =>
      formatDate(calendarDay(day), locale, { weekday: "short" }).replace(
        ".",
        "",
      ),
    time: (iso: string) =>
      formatDate(iso, locale, { hour: "2-digit", minute: "2-digit" }),
    duration: useCallback(
      (minutes: number) =>
        minutes < 60
          ? t("minutes", { count: minutes })
          : t("hours", {
              hours: Math.floor(minutes / 60),
              minutes: String(minutes % 60).padStart(2, "0"),
            }),
      [t],
    ),
  };
}
