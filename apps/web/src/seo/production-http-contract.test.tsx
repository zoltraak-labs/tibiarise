import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BOSS_TIMERS_ENABLED } from "@/domains/boss-room/flag";

const SITE_URL = "https://tibiarise.app";
const webDirectory = join(dirname(fileURLToPath(import.meta.url)), "../..");
const nextBin = join(webDirectory, "../../node_modules/next/dist/bin/next");

let server: ChildProcess;
let origin: string;
let serverOutput = "";

function decodeHtml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function attributes(tag: string): Record<string, string> {
  return Object.fromEntries(
    [...tag.matchAll(/([:\w-]+)="([^"]*)"/g)].map((match) => [
      match[1].toLowerCase(),
      decodeHtml(match[2]),
    ]),
  );
}

function metaContent(
  html: string,
  attribute: "name" | "property",
  value: string,
): string | undefined {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = attributes(match[0]);
    if (attrs[attribute] === value) return attrs.content;
  }
}

function links(html: string, rel: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const attrs = attributes(match[0]);
    if (attrs.rel !== rel || !attrs.href) continue;
    result[attrs.hreflang ?? rel] = attrs.href;
  }
  return result;
}

function title(html: string): string {
  const match = html.match(/<title>([\s\S]*?)<\/title>/i);
  assert.ok(match, "expected an HTML title");
  return decodeHtml(match[1]);
}

function jsonLdDocuments(html: string): unknown[] {
  return [
    ...html.matchAll(
      /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi,
    ),
  ].map((match) => JSON.parse(match[1]));
}

function assertLocalizedLinks(
  html: string,
  locale: string,
  path: string,
): void {
  const canonical = links(html, "canonical").canonical;
  assert.equal(canonical, `${SITE_URL}/${locale}${path}`);

  assert.deepEqual(links(html, "alternate"), {
    en: `${SITE_URL}/en${path}`,
    pt: `${SITE_URL}/pt${path}`,
    es: `${SITE_URL}/es${path}`,
    "x-default": `${SITE_URL}/en${path}`,
  });
}

function assertIndexableMetadata(
  html: string,
  locale: string,
  path: string,
): void {
  assert.ok(title(html).length > 0);
  assert.ok((metaContent(html, "name", "description") ?? "").length > 0);
  assertLocalizedLinks(html, locale, path);
  assert.match(metaContent(html, "name", "robots") ?? "", /index/);
  assert.doesNotMatch(metaContent(html, "name", "robots") ?? "", /noindex/);
  assert.equal(
    metaContent(html, "property", "og:url"),
    `${SITE_URL}/${locale}${path}`,
  );
  assert.equal(metaContent(html, "property", "og:title"), title(html));
  assert.equal(
    metaContent(html, "property", "og:description"),
    metaContent(html, "name", "description"),
  );
}

async function availablePort(): Promise<number> {
  return await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      assert.ok(address && typeof address !== "string");
      const port = address.port;
      probe.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

async function waitUntilReady(): Promise<void> {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next.js exited before readiness:\n${serverOutput}`);
    }

    try {
      const response = await fetch(`${origin}/api/health`);
      if (response.ok) return;
    } catch {
      // The production server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for Next.js:\n${serverOutput}`);
}

describe("production Next.js SEO/AEO HTTP contract", () => {
  before(async () => {
    const port = await availablePort();
    origin = `http://127.0.0.1:${port}`;
    server = spawn(
      process.execPath,
      [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)],
      {
        cwd: webDirectory,
        env: {
          ...process.env,
          AUTH_GOOGLE_ID: "seo-contract-client",
          AUTH_GOOGLE_SECRET: "seo-contract-secret",
          AUTH_TRUST_HOST: "true",
          DATABASE_URL: "postgresql://seo:seo@127.0.0.1:9/seo_contract_test",
          NEXTAUTH_URL: origin,
          NEXT_TELEMETRY_DISABLED: "1",
          SEO_CONTRACT_FIXTURES: "1",
          TIBIA_DATA_API_URL: "http://127.0.0.1:9/external-network-disabled",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    server.stdout?.on("data", (chunk) => (serverOutput += chunk.toString()));
    server.stderr?.on("data", (chunk) => (serverOutput += chunk.toString()));
    await waitUntilReady();
  });

  after(() => {
    if (server && server.exitCode === null) server.kill("SIGTERM");
  });

  it("exposes the complete contract and server-rendered content on a static route", async () => {
    const response = await fetch(`${origin}/en/tools/loot-split`);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.equal(
      title(html),
      "Tibia Loot Split Calculator — Split Party Loot Fairly | tibiarise",
    );
    assert.equal(
      metaContent(html, "name", "description"),
      "Free Tibia loot split calculator. Paste your party hunt session to instantly split loot, supplies and profit fairly between members.",
    );
    assertLocalizedLinks(html, "en", "/tools/loot-split");
    assert.match(metaContent(html, "name", "robots") ?? "", /index/);
    assert.equal(metaContent(html, "property", "og:type"), "website");
    assert.equal(
      metaContent(html, "property", "og:url"),
      `${SITE_URL}/en/tools/loot-split`,
    );
    assert.equal(metaContent(html, "property", "og:title"), title(html));
    assert.equal(
      metaContent(html, "property", "og:description"),
      metaContent(html, "name", "description"),
    );

    const jsonLd = jsonLdDocuments(html);
    assert.ok(
      jsonLd.length >= 4,
      "expected website and tool JSON-LD documents",
    );
    assert.match(
      html,
      /tibiarise(?:'|&#x27;)s loot split calculator makes it easy to divide loot fairly/,
    );
  });

  it("renders an eligible character's facts and semantic entity in the initial HTML", async () => {
    const path = "/character/SEO%20Contract%20Knight";
    const response = await fetch(`${origin}/en${path}`);
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(title(html), /SEO Contract Knight — Level 321 Elite Knight/);
    assertLocalizedLinks(html, "en", path);
    assert.match(metaContent(html, "name", "robots") ?? "", /index/);
    assert.equal(metaContent(html, "property", "og:type"), "profile");
    assert.match(html, /SEO Contract Knight/);
    assert.match(html, /Elite Knight/);
    assert.match(html, /Antica/);
    assert.match(html, />321</);
    assert.match(html, /XP this month/);
    assert.match(html, /2,000,000/);

    const profile = jsonLdDocuments(html).find(
      (document) =>
        typeof document === "object" &&
        document !== null &&
        "@type" in document &&
        document["@type"] === "ProfilePage",
    ) as Record<string, unknown> | undefined;
    assert.ok(profile);
    assert.equal(profile.url, `${SITE_URL}/en${path}`);
    const entity = profile.mainEntity as Record<string, unknown>;
    assert.equal(entity["@type"], "Thing");
    assert.match(String(entity.description), /not a real person/);
    assert.equal(
      (entity.isPartOf as Record<string, unknown>)["@type"],
      "VideoGame",
    );
    assert.doesNotMatch(JSON.stringify(profile), /Organization/);
    assert.match(JSON.stringify(profile), /Tracked progression days/);
  });

  it("keeps thin-history character profiles out of the index", async () => {
    for (const name of [
      "SEO%20Contract%20Unverified",
      "SEO%20Contract%20Thin",
    ]) {
      const response = await fetch(`${origin}/en/character/${name}`);
      const html = await response.text();
      assert.equal(response.status, 200);
      assert.match(metaContent(html, "name", "robots") ?? "", /noindex/);
      assert.match(html, new RegExp(name.replaceAll("%20", " ")));
      assert.doesNotMatch(
        JSON.stringify(jsonLdDocuments(html)),
        /not a real person/,
      );
    }
  });

  it("redirects an equivalent character URL to its authoritative identity", async () => {
    const response = await fetch(`${origin}/en/character/seo-contract-knight`, {
      redirect: "manual",
    });
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(
      html,
      /<meta id="__next-page-redirect" http-equiv="refresh" content="0;url=\/en\/character\/SEO%20Contract%20Knight"\s*\/?>/,
    );
  });

  it("renders localized, citable world rankings from isolated data", async () => {
    const titles: string[] = [];
    for (const locale of ["en", "pt", "es"]) {
      const path = "/world?world=SEO-Contract&filter=daily";
      const response = await fetch(`${origin}/${locale}${path}`);
      const html = await response.text();

      assert.equal(response.status, 200);
      assertIndexableMetadata(html, locale, path);
      titles.push(title(html));
      assert.match(html, /SEO-Contract/);
      assert.match(html, /SEO Contract Knight/);
      assert.match(html, /Elite Knight/);
      assert.match(html, /2(?:,|\.)000(?:,|\.)000/);
      assert.match(html, /08:00/);
      assert.match(html, /2026/);
      assert.match(
        html,
        /Methodology|Metodologia|Limitations|Limitações|Limitaciones/,
      );
      assert.match(
        html,
        new RegExp(`href="/${locale}/character/SEO%20Contract%20Knight"`),
      );
    }
    assert.equal(new Set(titles).size, 3);
  });

  it("keeps empty and invalid world ranking states out of the index", async () => {
    for (const locale of ["en", "pt", "es"]) {
      for (const query of [
        "world=SEO-Empty&filter=daily",
        "world=SEO-Contract&filter=invalid",
      ]) {
        const response = await fetch(`${origin}/${locale}/world?${query}`);
        const html = await response.text();
        assert.equal(response.status, 200);
        assert.match(metaContent(html, "name", "robots") ?? "", /noindex/);
        assert.equal(
          metaContent(html, "property", "og:url"),
          `${SITE_URL}/${locale}/world`,
        );
      }
    }
  });

  it("gives every indexable public route a localized self-referencing contract", async () => {
    const locales = ["en", "pt", "es"];
    const paths = [
      "",
      "/partners",
      "/privacy",
      "/support",
      "/terms",
      "/tools",
      ...(BOSS_TIMERS_ENABLED ? ["/tools/boss-companion"] : []),
      "/tools/charm-finder",
      "/tools/compare-characters",
      "/tools/experience-simulator",
      "/tools/loot-split",
    ];

    for (const locale of locales) {
      for (const path of paths) {
        const response = await fetch(`${origin}/${locale}${path}`);
        const html = await response.text();
        assert.equal(response.status, 200, `${locale}${path} should be public`);
        assertIndexableMetadata(html, locale, path);
      }
    }

    const privacyTitles = await Promise.all(
      locales.map(async (locale) => {
        const response = await fetch(`${origin}/${locale}/privacy`);
        return title(await response.text());
      }),
    );
    assert.equal(new Set(privacyTitles).size, 3);
  });

  it("returns 404 for the withdrawn code-signing policy", async () => {
    for (const locale of ["en", "pt", "es", "pl"]) {
      const response = await fetch(`${origin}/${locale}/code-signing`);
      const html = await response.text();
      assert.equal(response.status, 404, `${locale}/code-signing should 404`);
      assert.doesNotMatch(html, /SignPath/i);
    }
  });

  it("returns a semantic not-found response for a missing dynamic fixture", async () => {
    if (BOSS_TIMERS_ENABLED) {
      const response = await fetch(
        `${origin}/en/tools/boss-companion/seo-contract-missing`,
      );
      const html = await response.text();

      assert.equal(response.status, 404);
      assert.match(metaContent(html, "name", "robots") ?? "", /noindex/);
    }

    const characterResponse = await fetch(
      `${origin}/en/character/seo-contract-missing`,
    );
    // Next.js streams this route before notFound() resolves, so HTTP stays 200
    // while the response carries the required noindex policy and 404 UI.
    assert.equal(characterResponse.status, 200);
    assert.match(
      metaContent(await characterResponse.text(), "name", "robots") ?? "",
      /noindex/,
    );
  });

  it("redirects unauthenticated private routes to the login flow", async () => {
    const response = await fetch(`${origin}/en/dashboard`, {
      redirect: "manual",
    });

    assert.equal(response.status, 307);
    assert.equal(
      response.headers.get("location"),
      "/en/login?callbackUrl=%2Fen%2Fdashboard",
    );
  });

  it("sends every Boss Timers address to the tools list while it is off", {
    skip: BOSS_TIMERS_ENABLED,
  }, async () => {
    for (const locale of ["en", "pt", "es", "pl"]) {
      for (const path of ["", "/seo-contract-room"]) {
        const response = await fetch(
          `${origin}/${locale}/tools/boss-companion${path}`,
          { redirect: "manual" },
        );
        assert.equal(response.status, 307, `${locale}${path}`);
        assert.equal(response.headers.get("location"), `/${locale}/tools`);
      }
    }
    const html = await (await fetch(`${origin}/en/tools`)).text();
    assert.doesNotMatch(html, /href="[^"]*boss-companion/);
    const api = await fetch(`${origin}/api/rooms`, { method: "POST" });
    assert.equal(api.status, 404);
  });

  it("marks ephemeral rooms noindex while rendering fixture facts", {
    skip: !BOSS_TIMERS_ENABLED,
  }, async () => {
    const response = await fetch(
      `${origin}/en/tools/boss-companion/seo-contract-room`,
    );
    const html = await response.text();

    assert.equal(response.status, 200);
    assert.match(metaContent(html, "name", "robots") ?? "", /noindex/);
    assert.doesNotMatch(title(html), /seo-contract-room/i);
    // The fixture room has a host token; it must never reach companions'
    // HTML or RSC payload.
    assert.doesNotMatch(html, /isolated-test-token/);
    assert.doesNotMatch(
      metaContent(html, "property", "og:title") ?? "",
      /seo-contract-room/i,
    );
    assertLocalizedLinks(html, "en", "/tools/boss-companion/seo-contract-room");
    assert.equal(
      metaContent(html, "property", "og:url"),
      `${SITE_URL}/en/tools/boss-companion/seo-contract-room`,
    );
    assert.match(html, /Morshabaal Contract Fixture/);
  });

  it("explains Boss Timers accurately in all supported languages", {
    skip: !BOSS_TIMERS_ENABLED,
  }, async () => {
    const titles: string[] = [];
    for (const locale of ["en", "pt", "es"]) {
      const response = await fetch(`${origin}/${locale}/tools/boss-companion`);
      const html = await response.text();
      assert.equal(response.status, 200);
      assertIndexableMetadata(html, locale, "/tools/boss-companion");
      titles.push(title(html));
      assert.match(html, /30/);
      assert.match(html, /2026/);
      assert.match(html, /browser|navegador/);
      assert.match(html, /host/i);
    }
    assert.equal(new Set(titles).size, 3);

    const sitemap = await (await fetch(`${origin}/sitemap.xml`)).text();
    assert.doesNotMatch(sitemap, /seo-contract-room/);
  });

  it("renders citable AEO answers for every public calculator", async () => {
    const paths = [
      "/tools/loot-split",
      "/tools/charm-finder",
      "/tools/compare-characters",
      "/tools/experience-simulator",
    ];
    const labels = {
      en: { home: "Home", tools: "Tools", method: /Method and inputs/ },
      pt: { home: "Início", tools: "Ferramentas", method: /Método e entradas/ },
      es: {
        home: "Inicio",
        tools: "Herramientas",
        method: /Método y entradas/,
      },
    } as const;

    for (const locale of ["en", "pt", "es"] as const) {
      for (const path of paths) {
        const response = await fetch(`${origin}/${locale}${path}`);
        const html = await response.text();
        const visibleText = decodeHtml(html);

        assert.equal(response.status, 200);
        assertIndexableMetadata(html, locale, path);
        assert.match(visibleText, labels[locale].method);
        assert.match(visibleText, /Output|Saída|Salida/);
        assert.match(visibleText, /Example|Exemplo|Ejemplo/);
        assert.match(visibleText, /Limitations|Limitações|Limitaciones/);
        assert.match(
          visibleText,
          /Source and review|Fonte e revisão|Fuente y revisión/,
        );
        assert.match(visibleText, /2026/);
        assert.match(
          visibleText,
          /300|20(?:,|\.)000(?:,|\.)000|4(?:,|\.)000(?:,|\.)000|two active slots|dois slots ativos|dos slots activos/,
        );
        assert.match(visibleText, new RegExp(`href="/${locale}/tools"`));
        assert.match(visibleText, new RegExp(labels[locale].home));
        assert.match(visibleText, new RegExp(labels[locale].tools));

        const documents = jsonLdDocuments(html) as Array<
          Record<string, unknown>
        >;
        const breadcrumb = documents.find(
          (document) => document["@type"] === "BreadcrumbList",
        );
        assert.ok(breadcrumb);
        const items = breadcrumb.itemListElement as Array<
          Record<string, unknown>
        >;
        assert.equal(items[0].name, labels[locale].home);
        assert.equal(items[1].name, labels[locale].tools);

        const faq = documents.find(
          (document) => document["@type"] === "FAQPage",
        );
        assert.ok(faq);
        for (const entity of faq.mainEntity as Array<Record<string, unknown>>) {
          assert.match(
            visibleText,
            new RegExp(escapeRegExp(String(entity.name))),
          );
          const answer = entity.acceptedAnswer as Record<string, unknown>;
          assert.match(
            visibleText,
            new RegExp(escapeRegExp(String(answer.text))),
          );
        }
      }
    }
  });

  it("renders eligible public party facts without exposing private data", async () => {
    for (const locale of ["en", "pt", "es"]) {
      const partyResponse = await fetch(
        `${origin}/${locale}/party/seo-contract-public-party`,
      );
      const partyHtml = await partyResponse.text();
      assert.equal(partyResponse.status, 200);
      assertIndexableMetadata(
        partyHtml,
        locale,
        "/party/seo-contract-public-party",
      );
      assert.match(title(partyHtml), /SEO Contract Party/);
      assert.match(partyHtml, /coordinated hunts and member progress/);
      assert.match(partyHtml, /SEO Contract Knight/);
      assert.match(partyHtml, /SEO Contract Druid/);
      assert.match(partyHtml, /Rotten Blood/);
      assert.match(partyHtml, /Bag You Desire/);
      assert.doesNotMatch(partyHtml, /owner-private@example\.test/);
      assert.doesNotMatch(partyHtml, /member-private@example\.test/);
      assert.doesNotMatch(partyHtml, /inviteCode/);
    }
  });

  it("keeps thin, private and missing parties out of the index", async () => {
    for (const locale of ["en", "pt", "es"]) {
      const thinResponse = await fetch(
        `${origin}/${locale}/party/seo-contract-thin-party`,
      );
      const thinHtml = await thinResponse.text();
      assert.equal(thinResponse.status, 200);
      assert.match(metaContent(thinHtml, "name", "robots") ?? "", /noindex/);
      assert.match(thinHtml, /SEO Thin Party/);

      for (const slug of [
        "seo-contract-private-party",
        "seo-contract-missing",
      ]) {
        const response = await fetch(`${origin}/${locale}/party/${slug}`);
        const html = await response.text();
        assert.equal(response.status, 200);
        assert.match(metaContent(html, "name", "robots") ?? "", /noindex/);
        assert.doesNotMatch(html, /owner-private@example\.test/);
      }

      const internalResponse = await fetch(
        `${origin}/${locale}/observability-validation/browser-error`,
      );
      assert.equal(internalResponse.status, 404);
      assert.match(
        metaContent(await internalResponse.text(), "name", "robots") ?? "",
        /noindex/,
      );
    }
  });

  it("publishes localized crawl exclusions without relying on them for noindex", async () => {
    const response = await fetch(`${origin}/robots.txt`);
    const body = await response.text();

    assert.equal(response.status, 200);
    assert.match(body, /Allow: \/api\/og\//);
    assert.match(body, /Disallow: \/api/);
    assert.match(body, /Disallow: \/\*\/dashboard/);
    assert.match(body, /Disallow: \/\*\/observability-validation/);
    assert.match(body, /Disallow: \/\*\/tools\/boss-companion\/\*/);
    assert.match(body, new RegExp(`Sitemap: ${SITE_URL}/sitemap.xml`));
  });

  it("publishes partitioned eligible character sitemaps with real freshness", async () => {
    const indexResponse = await fetch(`${origin}/sitemap.xml`);
    const index = await indexResponse.text();
    assert.equal(indexResponse.status, 200);
    assert.match(
      indexResponse.headers.get("content-type") ?? "",
      /application\/xml/,
    );
    assert.match(
      indexResponse.headers.get("cache-control") ?? "",
      /s-maxage=3600/,
    );
    assert.match(index, /sitemaps\/static\.xml/);
    assert.match(index, /sitemaps\/characters\/0/);

    const staticResponse = await fetch(`${origin}/sitemaps/static.xml`);
    const staticXml = await staticResponse.text();
    assert.equal(staticResponse.status, 200);
    for (const locale of ["en", "pt", "es"]) {
      assert.match(staticXml, new RegExp(`${SITE_URL}/${locale}/tools`));
      assert.match(staticXml, new RegExp(`hreflang="${locale}"`));
    }
    assert.doesNotMatch(
      staticXml,
      /dashboard|observability-validation|boss-companion\/seo-contract-room/,
    );

    const characterResponse = await fetch(`${origin}/sitemaps/characters/0`);
    const characterXml = await characterResponse.text();
    assert.equal(characterResponse.status, 200);
    assert.match(characterXml, /2026-01-03T00:00:00\.000Z/);
    for (const locale of ["en", "pt", "es"]) {
      assert.match(
        characterXml,
        new RegExp(`${SITE_URL}/${locale}/character/SEO%20Contract%20Knight`),
      );
    }
    assert.doesNotMatch(characterXml, /Unverified|Thin|seo-contract-room/);

    const missingPartition = await fetch(`${origin}/sitemaps/characters/1`);
    assert.equal(missingPartition.status, 404);
  });

  it("keeps the IndexNow verification key unavailable without credentials", async () => {
    const response = await fetch(`${origin}/indexnow-key.txt`);
    assert.equal(response.status, 404);
    assert.doesNotMatch(await response.text(), /valid-key|INDEXNOW_KEY/);
  });
});
