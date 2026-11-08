import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

const DISALLOW = [
  "/dashboard",
  "/*/dashboard",
  "/api",
  "/*/observability-validation",
  "/*/tools/boss-companion/*",
  "/*?loginRequired",
];

/**
 * AI crawlers that walk the character sitemap fast enough to blow the CDN
 * request quota (ClaudeBot alone hit ~10 req/s in Nov 2026). They honor
 * Crawl-delay, so we slow them down instead of blocking them: one request
 * every 10s is ~8.6K/day per bot. A named group replaces the "*" group for
 * that bot, so it repeats the disallow list.
 */
const AI_CRAWLERS = [
  "ClaudeBot",
  "GPTBot",
  "Amazonbot",
  "meta-externalagent",
  "Bytespider",
];
const AI_CRAWL_DELAY_SECONDS = 10;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/og/"],
        disallow: DISALLOW,
      },
      {
        userAgent: AI_CRAWLERS,
        allow: ["/", "/api/og/"],
        disallow: DISALLOW,
        crawlDelay: AI_CRAWL_DELAY_SECONDS,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
