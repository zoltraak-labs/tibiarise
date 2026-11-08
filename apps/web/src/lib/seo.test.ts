import assert from "node:assert/strict";
import test from "node:test";
import { buildLocalizedMetadata, serializeJsonLd } from "./seo";

test("builds an explicit localized page metadata contract", () => {
  const metadata = buildLocalizedMetadata({
    locale: "pt",
    path: "/tools/loot-split",
    title: "Divisor de loot",
    description: "Divida o loot da hunt.",
    index: false,
  });

  assert.deepEqual(metadata.alternates, {
    canonical: "https://tibiarise.app/pt/tools/loot-split",
    languages: {
      en: "https://tibiarise.app/en/tools/loot-split",
      pt: "https://tibiarise.app/pt/tools/loot-split",
      es: "https://tibiarise.app/es/tools/loot-split",
      pl: "https://tibiarise.app/pl/tools/loot-split",
      "x-default": "https://tibiarise.app/en/tools/loot-split",
    },
  });
  assert.deepEqual(metadata.robots, { index: false, follow: true });
  assert.deepEqual(metadata.openGraph, {
    type: "website",
    url: "https://tibiarise.app/pt/tools/loot-split",
    title: "Divisor de loot",
    description: "Divida o loot da hunt.",
  });
});

test("serializes hostile JSON-LD values without closing the script element", () => {
  const hostile = "</script><script>alert('xss')</script>&\u2028\u2029";
  const serialized = serializeJsonLd({ name: hostile });

  assert.equal(serialized.toLowerCase().includes("</script"), false);
  assert.equal(serialized.includes("\\u003c/script\\u003e"), true);
  assert.deepEqual(JSON.parse(serialized), { name: hostile });
});
