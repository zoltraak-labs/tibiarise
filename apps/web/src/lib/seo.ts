import { routing } from "@/i18n/routing";

export const SITE_URL = "https://tibiarise.app";

/**
 * Builds `alternates.canonical` + `alternates.languages` for a locale-prefixed
 * route, so every page declares its canonical URL and its en/pt/es siblings.
 *
 * `path` must be the route without the locale segment, e.g. "/tools/loot-split".
 */
export function buildAlternates(locale: string, path: string) {
  const normalizedPath = path === "/" ? "" : path;

  const languages: Record<string, string> = {};
  for (const l of routing.locales) {
    languages[l] = `${SITE_URL}/${l}${normalizedPath}`;
  }
  languages["x-default"] =
    `${SITE_URL}/${routing.defaultLocale}${normalizedPath}`;

  return {
    canonical: `${SITE_URL}/${locale}${normalizedPath}`,
    languages,
  };
}
