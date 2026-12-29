export type AppLocale = "en" | "pt" | "es" | "pl";

export const INTL_LOCALE: Record<AppLocale, string> = {
  en: "en-US",
  pt: "pt-BR",
  es: "es-ES",
  pl: "pl-PL",
};

const toIntlLocale = (locale: AppLocale) => INTL_LOCALE[locale];

/** Full number with the locale's grouping separator (pt-BR: 1.091.449.230). */
export function formatNumber(
  value: number | bigint,
  locale: AppLocale,
): string {
  return new Intl.NumberFormat(toIntlLocale(locale)).format(value);
}

/**
 * Millions in kk, the unit Tibia players use for XP and gold in every
 * language: 2,5 kk, 1.091 kk. Above a thousand kk the decimals are noise.
 */
function formatKk(value: number, locale: AppLocale): string {
  const kk = value / 1_000_000;
  return `${new Intl.NumberFormat(toIntlLocale(locale), {
    maximumFractionDigits: Math.abs(kk) >= 1000 ? 0 : 2,
  }).format(kk)} kk`;
}

/** Abbreviated XP: 88,5 kk. Values under one million stay in full. */
export function formatCompact(value: number, locale: AppLocale) {
  return Math.abs(value) >= 1_000_000
    ? formatKk(value, locale)
    : formatNumber(value, locale);
}

/** Gold amount, always in kk (0,12 kk). */
export function formatGoldKk(value: number, locale: AppLocale): string {
  return formatKk(value, locale);
}

/**
 * Date in the locale's own format, e.g. 26/10/2026 in pt-BR. Returns an empty
 * string for a missing or invalid date: Intl throws a RangeError on those.
 */
export function formatDate(
  date: Date | string | number,
  locale: AppLocale,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat(toIntlLocale(locale), options).format(parsed);
}

/**
 * A YYYY-MM-DD calendar day as a Date that formats to that same day in any
 * viewer time zone from UTC-11 to UTC+11. Snapshot days (`day` on the
 * experience table) are zone-free; parsing them as midnight UTC would show
 * the previous day to everyone west of Greenwich.
 */
export function calendarDay(day: string): Date {
  return new Date(`${day.slice(0, 10)}T12:00:00Z`);
}
