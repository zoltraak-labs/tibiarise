import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCharacterSitemapXml,
  buildSitemapIndexXml,
  buildStaticSitemapXml,
  CHARACTER_SITEMAP_PAGE_SIZE,
  characterPartitionCount,
} from "./sitemap";

test("static sitemap contains localized public routes and excludes private surfaces", () => {
  const xml = buildStaticSitemapXml();

  for (const locale of ["en", "pt", "es", "pl"]) {
    assert.match(xml, new RegExp(`https://tibiarise.app/${locale}/tools`));
    assert.doesNotMatch(
      xml,
      new RegExp(`https://tibiarise.app/${locale}/code-signing`),
    );
    assert.match(xml, new RegExp(`hreflang="${locale}"`));
  }
  assert.match(xml, /hreflang="x-default"/);
  assert.doesNotMatch(xml, /dashboard|boss-companion\/.+|\/party\//);
});

test("character sitemap normalizes canonical names and preserves real lastmod", () => {
  const xml = buildCharacterSitemapXml([
    {
      name: "Sir Test & Knight",
      lastModified: new Date("2026-01-03T04:05:06.000Z"),
    },
  ]);

  assert.match(xml, /character\/Sir%20Test%20%26%20Knight/);
  assert.match(xml, /2026-01-03T04:05:06\.000Z/);
  assert.equal((xml.match(/<url>/g) ?? []).length, 4);
  assert.doesNotMatch(xml, /2026-07-14/);
});

test("sitemap index partitions characters below the protocol limit", () => {
  assert.equal(characterPartitionCount(0), 0);
  assert.equal(characterPartitionCount(CHARACTER_SITEMAP_PAGE_SIZE), 1);
  assert.equal(characterPartitionCount(CHARACTER_SITEMAP_PAGE_SIZE + 1), 2);

  const xml = buildSitemapIndexXml(2);
  assert.match(xml, /sitemaps\/static\.xml/);
  assert.match(xml, /sitemaps\/characters\/0/);
  assert.match(xml, /sitemaps\/characters\/1/);
  assert.equal((xml.match(/<sitemap>/g) ?? []).length, 3);
});

test("character sitemap survives a JSON round trip of lastModified (unstable_cache)", () => {
  const cached = JSON.parse(
    JSON.stringify([
      {
        name: "Cached Knight",
        lastModified: new Date("2026-02-03T04:05:06.000Z"),
      },
    ]),
  );
  const xml = buildCharacterSitemapXml(cached);

  assert.match(xml, /<lastmod>2026-02-03T04:05:06\.000Z<\/lastmod>/);
  assert.equal((xml.match(/<url>/g) ?? []).length, 4);
});
