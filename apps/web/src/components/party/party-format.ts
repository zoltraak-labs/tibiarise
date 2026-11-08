import type { AppLocale } from "@/lib/format";

const INTL_LOCALE: Record<AppLocale, string> = {
  en: "en-US",
  pt: "pt-BR",
  es: "es-ES",
  pl: "pl-PL",
};

/** "11 set 2026": day, short month without the trailing dot, year. */
export function formatShortDate(
  date: Date | string | number,
  locale: AppLocale,
): string {
  const parts = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).formatToParts(new Date(date));
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value.replace(/\.$/, "") ?? "";
  return `${get("day")} ${get("month")} ${get("year")}`;
}

/** Short month name without the trailing dot ("set"). */
export function formatMonthShort(
  date: Date | string | number,
  locale: AppLocale,
): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { month: "short" })
    .format(new Date(date))
    .replace(/\.$/, "");
}

/** Month and year in full, for the month filter ("setembro de 2026"). */
export function formatMonthYear(
  date: Date | string | number,
  locale: AppLocale,
): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    month: "long",
    year: "numeric",
  }).format(new Date(date));
}

/** "2h 32m" from minutes. */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = String(minutes % 60).padStart(2, "0");
  return h > 0 ? `${h}h ${m}m` : `${minutes}m`;
}

/** Splits a "119,75 kk" string into the number and its unit. */
export function splitUnit(value: string): { value: string; unit: string } {
  const i = value.lastIndexOf(" ");
  return i === -1
    ? { value, unit: "" }
    : { value: value.slice(0, i), unit: value.slice(i + 1) };
}
