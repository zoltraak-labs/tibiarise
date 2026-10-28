import type { Metadata } from "next";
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

export interface LocalizedMetadataContract {
  locale: string;
  path: string;
  title: string;
  description: string;
  index?: boolean;
  follow?: boolean;
  openGraphType?: "website" | "profile";
  /** Absolute or root-relative 1200×630 share image (e.g. /api/og/...). */
  image?: string;
}

/**
 * Builds the complete metadata contract for a localized page. Callers must
 * choose the route path and index policy explicitly so metadata cannot fall
 * back to a canonical or robots policy inherited from another page.
 */
export function buildLocalizedMetadata({
  locale,
  path,
  title,
  description,
  index = true,
  follow = true,
  openGraphType = "website",
  image,
}: LocalizedMetadataContract): Metadata {
  const alternates = buildAlternates(locale, path);

  return {
    title,
    description,
    alternates,
    robots: { index, follow },
    openGraph: {
      type: openGraphType,
      url: alternates.canonical,
      title,
      description,
      ...(image && {
        images: [{ url: image, width: 1200, height: 630, alt: title }],
      }),
    },
    ...(image && {
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [image],
      },
    }),
  };
}

/**
 * Produces JSON that is safe to place inside an HTML script element. Escaping
 * `<` prevents user-controlled values such as `</script>` from terminating
 * the element while preserving the value after JSON.parse.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
