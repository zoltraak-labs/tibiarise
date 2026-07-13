import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { SITE_URL } from "@/lib/seo";

const STATIC_PATHS = [
  "/",
  "/tools",
  "/tools/loot-split",
  "/tools/charm-finder",
  "/tools/compare-characters",
  "/tools/experience-simulator",
  "/tools/boss-companion",
  "/world",
  "/support",
  "/partners",
];

function languageAlternates(path: string) {
  const normalizedPath = path === "/" ? "" : path;
  const languages: Record<string, string> = {};
  for (const locale of routing.locales) {
    languages[locale] = `${SITE_URL}/${locale}${normalizedPath}`;
  }
  languages["x-default"] =
    `${SITE_URL}/${routing.defaultLocale}${normalizedPath}`;
  return languages;
}

// Character/world pages are intentionally excluded until §7 of
// .specs/features/seo-indexing/spec.md (sitemap scale + thin-content policy) is decided.
export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];

  for (const path of STATIC_PATHS) {
    const normalizedPath = path === "/" ? "" : path;
    for (const locale of routing.locales) {
      entries.push({
        url: `${SITE_URL}/${locale}${normalizedPath}`,
        alternates: { languages: languageAlternates(path) },
        changeFrequency: path === "/" ? "daily" : "weekly",
        priority: path === "/" ? 1 : 0.8,
      });
    }
  }

  return entries;
}
