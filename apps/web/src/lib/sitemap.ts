import { BOSS_TIMERS_ENABLED } from "@/domains/boss-room/flag";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/seo";

export const SITEMAP_URL_LIMIT = 45_000;
export const CHARACTER_SITEMAP_PAGE_SIZE = Math.floor(
  SITEMAP_URL_LIMIT / routing.locales.length,
);

export const STATIC_SITEMAP_PATHS = [
  "",
  "/companion",
  "/partners",
  "/privacy",
  "/retrospectibia",
  "/streamers",
  "/support",
  "/terms",
  "/tools",
  ...(BOSS_TIMERS_ENABLED ? ["/tools/boss-companion"] : []),
  "/tools/charm-finder",
  "/tools/compare-characters",
  "/tools/experience-simulator",
  "/tools/loot-split",
  "/world",
];

export interface SitemapCharacter {
  name: string;
  /** Date, or an ISO string when it came back through `unstable_cache`. */
  lastModified: Date | string;
}

export function characterPartitionCount(characterCount: number): number {
  return Math.ceil(characterCount / CHARACTER_SITEMAP_PAGE_SIZE);
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function localizedUrls(
  path: string,
  lastModifiedInput?: Date | string,
): string {
  // unstable_cache JSON-serializes Dates, so a cache hit hands back a string.
  const lastModified =
    lastModifiedInput === undefined ? undefined : new Date(lastModifiedInput);
  const alternatives = routing.locales
    .map(
      (locale) =>
        `<xhtml:link rel="alternate" hreflang="${locale}" href="${escapeXml(`${SITE_URL}/${locale}${path}`)}"/>`,
    )
    .concat(
      `<xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${SITE_URL}/${routing.defaultLocale}${path}`)}"/>`,
    )
    .join("");
  const lastmod =
    lastModified && !Number.isNaN(lastModified.getTime())
      ? `<lastmod>${lastModified.toISOString()}</lastmod>`
      : "";

  return routing.locales
    .map(
      (locale) =>
        `<url><loc>${escapeXml(`${SITE_URL}/${locale}${path}`)}</loc>${lastmod}${alternatives}</url>`,
    )
    .join("");
}

export function buildStaticSitemapXml(): string {
  return sitemapDocument(
    STATIC_SITEMAP_PATHS.map((path) => localizedUrls(path)).join(""),
  );
}

export function buildCharacterSitemapXml(
  characters: SitemapCharacter[],
): string {
  return sitemapDocument(
    characters
      .map((character) =>
        localizedUrls(
          `/character/${encodeURIComponent(character.name)}`,
          character.lastModified,
        ),
      )
      .join(""),
  );
}

export function buildSitemapIndexXml(characterPartitions: number): string {
  const locations = [`${SITE_URL}/sitemaps/static.xml`];
  for (let page = 0; page < characterPartitions; page += 1) {
    locations.push(`${SITE_URL}/sitemaps/characters/${page}`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locations.map((location) => `<sitemap><loc>${escapeXml(location)}</loc></sitemap>`).join("")}</sitemapindex>`;
}

function sitemapDocument(urls: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`;
}

export function sitemapResponse(xml: string): Response {
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
