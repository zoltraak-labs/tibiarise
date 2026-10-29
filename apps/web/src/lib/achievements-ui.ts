import type { BadgeId, BadgeTier } from "@tibiarise/shared";
import {
  type AppLocale,
  formatCompact,
  formatGoldKk,
  formatNumber,
} from "@/lib/format";
import type { Badge } from "@/utils/calculate-badges";

/** Achievements a verified owner can pin to the profile. */
export const FEATURED_MAX = 3;

/** The "achievements changed" notice stays up for 30 days after the release. */
export const ACHIEVEMENTS_NOTICE_UNTIL = "2026-11-28";

/** "1,09 bi" → ["1,09", "bi"]; plain numbers have no unit. */
function splitUnit(text: string): { value: string; unit?: string } {
  const index = text.lastIndexOf(" ");
  if (index === -1) return { value: text };
  return { value: text.slice(0, index), unit: text.slice(index + 1) };
}

/** Headline number of a badge, with the unit the compact formatter chose. */
export function badgeValue(
  badge: Badge,
  locale: AppLocale,
): { value: string; unit?: string } {
  switch (badge.id) {
    case "predador":
    case "ascensao":
    case "elite":
    case "a_grande_conta":
      return splitUnit(formatCompact(Math.round(badge.current), locale));
    case "cacador_de_ouro":
      return splitUnit(formatGoldKk(badge.current, locale));
    default:
      return { value: formatNumber(Math.round(badge.current), locale) };
  }
}

/** Amount of a limit, in the same style as `badgeValue`. */
export function limitText(
  id: BadgeId,
  value: number,
  locale: AppLocale,
): string {
  if (id === "cacador_de_ouro") return formatGoldKk(value, locale);
  if (id === "a_grande_conta") return formatCompact(value, locale);
  return formatNumber(value, locale);
}

export function formatPercent(share: number, locale: AppLocale): string {
  const pct = share * 100;
  if (pct > 0 && pct < 0.1)
    return "<0,1%".replace(",", locale === "pt" || locale === "es" ? "," : ".");
  return `${new Intl.NumberFormat(
    locale === "pt" ? "pt-BR" : locale === "es" ? "es-ES" : "en-US",
    { maximumFractionDigits: pct < 10 ? 1 : 0 },
  ).format(pct)}%`;
}

export const TIER_KEYS: Exclude<BadgeTier, "none">[] = [
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];
