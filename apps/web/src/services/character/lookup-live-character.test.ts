import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchLiveCharacter,
  isCrawlerUserAgent,
  parseLiveCharacter,
} from "./lookup-live-character";

test("parseLiveCharacter reads name, level and world", () => {
  assert.deepEqual(
    parseLiveCharacter({
      character: {
        character: { name: "Bubble", level: 273, world: "Refugia" },
      },
    }),
    { status: "found", name: "Bubble", level: 273, world: "Refugia" },
  );
});

test("parseLiveCharacter reads the vocation when there is one", () => {
  const character = {
    name: "Bubble",
    level: 273,
    world: "Refugia",
    vocation: "Elite Knight",
  };
  assert.deepEqual(parseLiveCharacter({ character: { character } }), {
    status: "found",
    ...character,
  });
});

test("parseLiveCharacter treats a body without a character as missing", () => {
  assert.deepEqual(parseLiveCharacter({}), { status: "missing" });
  assert.deepEqual(
    parseLiveCharacter({ character: { character: { name: "Bubble" } } }),
    { status: "missing" },
  );
});

test("fetchLiveCharacter maps 404 and 422 to missing", async () => {
  for (const status of [404, 422]) {
    const result = await fetchLiveCharacter(
      "Nobody",
      (async () => new Response("{}", { status })) as typeof fetch,
    );
    assert.deepEqual(result, { status: "missing" });
  }
});

test("fetchLiveCharacter maps a 5xx to unavailable", async () => {
  const result = await fetchLiveCharacter(
    "Bubble",
    (async () => new Response("nope", { status: 502 })) as typeof fetch,
  );
  assert.deepEqual(result, { status: "unavailable" });
});

test("fetchLiveCharacter maps a timeout to unavailable", async () => {
  const result = await fetchLiveCharacter("Bubble", (async () => {
    throw new DOMException("The operation was aborted.", "TimeoutError");
  }) as typeof fetch);
  assert.deepEqual(result, { status: "unavailable" });
});

test("fetchLiveCharacter returns the live character on 200", async () => {
  const result = await fetchLiveCharacter("bubble", (async (url) => {
    assert.match(String(url), /\/v5\/character\/bubble$/);
    return Response.json({
      character: {
        character: { name: "Bubble", level: 273, world: "Refugia" },
      },
    });
  }) as typeof fetch);
  assert.deepEqual(result, {
    status: "found",
    name: "Bubble",
    level: 273,
    world: "Refugia",
  });
});

test("isCrawlerUserAgent flags bots and leaves browsers alone", () => {
  assert.equal(
    isCrawlerUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)"),
    true,
  );
  assert.equal(isCrawlerUserAgent("ClaudeBot/1.0"), true);
  assert.equal(
    isCrawlerUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0",
    ),
    false,
  );
  assert.equal(isCrawlerUserAgent(null), false);
});
