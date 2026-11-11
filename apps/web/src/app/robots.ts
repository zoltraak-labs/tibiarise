import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

const DISALLOW = [
  "/dashboard",
  "/*/dashboard",
  "/api",
  "/*/observability-validation",
  "/*/tools/boss-companion/*",
  "/*?loginRequired",
  // Noindex pages rendered per character: crawling them only costs function
  // time (the achievements page reads the session, so it is never cached).
  "/*/card/",
  "/*/character/*/conquistas",
];

/**
 * AI and SEO crawlers that walk the character sitemap fast enough to blow the
 * Vercel budget (ClaudeBot hit ~450K requests on Nov 8 2026, AhrefsBot ~60K/day
 * after it). They honor Crawl-delay, so we slow them down instead of blocking
 * them: one request every 10s is ~8.6K/day per bot. A named group replaces the
 * "*" group for that bot, so it repeats the disallow list.
 */
const SLOW_CRAWLERS = [
  "ClaudeBot",
  "GPTBot",
  "Amazonbot",
  "meta-externalagent",
  "Bytespider",
  "PerplexityBot",
  "CCBot",
  "AhrefsBot",
  "SemrushBot",
  "Qlyze",
];
const CRAWL_DELAY_SECONDS = 10;

/**
 * Crawlers that ignore Crawl-delay and bring no search traffic. GoogleOther
 * is Google's research crawler (~260K requests on Nov 8 2026); Googlebot,
 * which ranks the site, is a different user agent and stays allowed.
 */
const BLOCKED_CRAWLERS = ["GoogleOther"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/og/"],
        disallow: DISALLOW,
      },
      {
        userAgent: SLOW_CRAWLERS,
        allow: ["/", "/api/og/"],
        disallow: DISALLOW,
        crawlDelay: CRAWL_DELAY_SECONDS,
      },
      {
        userAgent: BLOCKED_CRAWLERS,
        disallow: "/",
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
