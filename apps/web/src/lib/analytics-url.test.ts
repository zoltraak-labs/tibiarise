import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeEvent, sanitizePath, sanitizeUrl } from "./analytics-url";

test("character, card and party pages lose the name", () => {
  assert.equal(
    sanitizePath("/pt/character/Some%20Name"),
    "/pt/character/:name",
  );
  assert.equal(
    sanitizePath("/en/character/Some%20Name/conquistas"),
    "/en/character/:name/conquistas",
  );
  assert.equal(sanitizePath("/es/card/some-name"), "/es/card/:name");
  assert.equal(sanitizePath("/en/party/the-boys"), "/en/party/:slug");
});

test("invite codes, boss rooms and overlay links are templated", () => {
  assert.equal(
    sanitizePath("/en/dashboard/party/invite/SECRET"),
    "/en/dashboard/party/invite/:code",
  );
  assert.equal(
    sanitizePath("/en/dashboard/party/9325eaeb-19bd"),
    "/en/dashboard/party/:id",
  );
  assert.equal(
    sanitizePath("/en/tools/boss-companion/RISE-ABCD"),
    "/en/tools/boss-companion/:code",
  );
  assert.equal(
    sanitizePath("/en/overlay/Some%20Name/tok3n"),
    "/en/overlay/:name/:token",
  );
});

test("pages with no private part are left alone", () => {
  for (const path of [
    "/",
    "/en",
    "/pt/tools/loot-split",
    "/en/dashboard/party",
    "/en/dashboard/party/invite",
    "/en/character",
    "/en/retrospectibia",
  ]) {
    assert.equal(sanitizePath(path), path);
  }
});

test("only campaign parameters survive in a URL", () => {
  assert.equal(
    sanitizeUrl(
      "https://tibiarise.app/en/retrospectibia?name=Some%20Name&utm_source=discord&callbackUrl=%2Fen%2Fdashboard%2Fparty%2Finvite%2FSECRET#x",
    ),
    "https://tibiarise.app/en/retrospectibia?utm_source=discord",
  );
  assert.equal(
    sanitizeUrl("https://tibiarise.app/pt/character/Some%20Name?verify=1"),
    "https://tibiarise.app/pt/character/:name",
  );
});

test("relative paths and odd values do not throw", () => {
  assert.equal(sanitizeUrl("/en/character/X?a=1"), "/en/character/:name");
  assert.equal(
    sanitizeUrl("android-app://com.x/path?q=1"),
    "android-app://com.x/path",
  );
  assert.equal(sanitizeUrl("$direct"), "$direct");
});

test("a referrer from another site loses its query and path details", () => {
  assert.equal(
    sanitizeUrl("https://www.google.com/search?q=tibia+rise+some+name"),
    "https://www.google.com/search",
  );
});

test("sanitizeEvent cleans properties, $set and $set_once", () => {
  const event = sanitizeEvent({
    properties: {
      $current_url: "https://tibiarise.app/pt/character/Some%20Name",
      $pathname: "/pt/character/Some%20Name",
      $referrer: "https://tibiarise.app/en/party/the-boys",
      $elements_chain:
        'a.link:attr__href="/en/character/Some%20Name"nth-child="1"',
      locale: "pt",
    },
    $set: { $current_url: "https://tibiarise.app/en/card/some-name" },
    $set_once: { $initial_current_url: "https://tibiarise.app/en?x=1" },
  });
  assert.equal(
    event.properties?.$current_url,
    "https://tibiarise.app/pt/character/:name",
  );
  assert.equal(event.properties?.$pathname, "/pt/character/:name");
  assert.equal(
    event.properties?.$referrer,
    "https://tibiarise.app/en/party/:slug",
  );
  assert.equal(event.properties?.locale, "pt");
  assert.equal(event.$set?.$current_url, "https://tibiarise.app/en/card/:name");
  assert.equal(
    event.$set_once?.$initial_current_url,
    "https://tibiarise.app/en",
  );
});

test("sanitizeEvent passes null and bare events through", () => {
  assert.equal(sanitizeEvent(null), null);
  assert.deepEqual(sanitizeEvent({}), {
    properties: undefined,
    $set: undefined,
    $set_once: undefined,
  });
});
