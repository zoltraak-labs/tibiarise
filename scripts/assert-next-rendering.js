const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const manifestPath = join(process.cwd(), ".next", "prerender-manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const locales = ["en", "pt", "es"];
const stablePaths = [
  "",
  "/companion",
  "/partners",
  "/privacy",
  "/support",
  "/terms",
  "/tools",
  "/tools/boss-companion",
  "/tools/charm-finder",
  "/tools/compare-characters",
  "/tools/experience-simulator",
  "/tools/loot-split",
];

for (const locale of locales) {
  for (const path of stablePaths) {
    const route = `/${locale}${path}`;
    assert.ok(manifest.routes[route], `${route} must be prerendered`);
  }

  assert.equal(
    manifest.routes[`/${locale}`].initialRevalidateSeconds,
    600,
    `/${locale} must revalidate every 10 minutes`,
  );
}

const dynamicSamples = [
  "/en/character/seo-contract-knight",
  "/en/party/seo-contract-public-party",
  "/en/tools/boss-companion/seo-contract-room",
  "/en/observability-validation/browser-error",
  "/en/world",
];

for (const route of dynamicSamples) {
  assert.equal(
    manifest.routes[route],
    undefined,
    `${route} must remain request-time rendered`,
  );
}

console.log(
  `Rendering contract passed: ${locales.length * stablePaths.length} localized routes prerendered; dynamic route families excluded.`,
);
