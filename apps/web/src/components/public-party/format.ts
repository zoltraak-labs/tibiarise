import { formatShortDate } from "@/components/party/party-format";
import {
  type AppLocale,
  formatCompact,
  formatGoldKk,
  formatNumber,
} from "@/lib/format";

export { formatDuration, splitUnit } from "@/components/party/party-format";

const INTL_LOCALE: Record<AppLocale, string> = {
  en: "en-US",
  pt: "pt-BR",
  es: "es-ES",
  pl: "pl-PL",
};

/** XP in the locale's short form: "1,09 bi" (pt), "48.6 M" (en). */
export function formatXp(value: number, locale: AppLocale): string {
  return formatCompact(Math.round(value), locale);
}

/** Gold in kk, the same unit the account party panel uses. */
export function formatGold(value: number, locale: AppLocale): string {
  return formatGoldKk(value, locale);
}

/** Gold with an explicit sign for balances: "+12,5 kk", "−3 kk". */
export function formatGoldSigned(value: number, locale: AppLocale): string {
  const formatted = formatGoldKk(Math.abs(value), locale);
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `−${formatted}`;
  return formatted;
}

export function formatCount(value: number, locale: AppLocale): string {
  return formatNumber(value, locale);
}

/** "26 out": day and short month, no trailing dot. */
export function formatDay(date: string, locale: AppLocale): string {
  const parts = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "short",
  }).formatToParts(new Date(date));
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value.replace(/\.$/, "") ?? "";
  return `${get("day")} ${get("month")}`;
}

/** "26 out 2026". */
export function formatDate(date: string, locale: AppLocale): string {
  return formatShortDate(date, locale);
}

/** "26 out, 14:05". */
export function formatDateTime(date: string, locale: AppLocale): string {
  const time = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
  return `${formatDay(date, locale)}, ${time}`;
}

export function percent(fraction: number, locale: AppLocale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(fraction);
}
