export type AppLocale = "en" | "pt" | "es";

const INTL_LOCALE: Record<AppLocale, string> = {
  en: "en-US",
  pt: "pt-BR",
  es: "es-ES",
};

const COMPACT_UNITS: Record<AppLocale, { mega: string; giga: string }> = {
  en: { mega: "M", giga: "B" },
  pt: { mega: "mi", giga: "bi" },
  es: { mega: "M", giga: "B" },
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
 * Abbreviated XP-style number: 1,09 bi (pt) or 1.09 B (en/es).
 * Values under one million stay in full.
 */
export function formatCompact(value: number, locale: AppLocale) {
  const units = COMPACT_UNITS[locale];
  const abs = Math.abs(value);

  if (abs >= 1_000_000_000) {
    return `${formatDecimal(value / 1_000_000_000, locale)} ${units.giga}`;
  }
  if (abs >= 1_000_000) {
    return `${formatDecimal(value / 1_000_000, locale)} ${units.mega}`;
  }
  return formatNumber(value, locale);
}

/** Gold amount in kk (thousands of kk = millions of gold), same in every locale. */
export function formatGoldKk(value: number, locale: AppLocale): string {
  return `${formatDecimal(value / 1_000_000, locale)} kk`;
}

function formatDecimal(value: number, locale: AppLocale): string {
  return new Intl.NumberFormat(toIntlLocale(locale), {
    maximumFractionDigits: 2,
  }).format(value);
}

/** Date in the locale's own format, e.g. 26/10/2026 in pt-BR. */
export function formatDate(
  date: Date | string | number,
  locale: AppLocale,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
): string {
  return new Intl.DateTimeFormat(toIntlLocale(locale), options).format(
    new Date(date),
  );
}
