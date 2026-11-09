import assert from "node:assert/strict";
import test from "node:test";
import { createPresencePost } from "./handler";

const NOW = Date.parse("2026-11-09T12:00:00Z");

function post(body: unknown) {
  return new Request("http://test/api/companion/presence", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function setup(over: { allowed?: boolean; authed?: boolean } = {}) {
  const updates: unknown[] = [];
  const handler = createPresencePost({
    db: {
      companionDevice: {
        update: async (args: unknown) => {
          updates.push(args);
          return {};
        },
      },
    } as never,
    now: () => NOW,
    authenticate: async () =>
      over.authed === false ? null : { id: "d1", userId: "u1" },
    limit: () => ({ allowed: over.allowed ?? true, remaining: 1 }),
  });
  return { handler, updates };
}

test("presence requires a paired device", async () => {
  const { handler, updates } = setup({ authed: false });
  assert.equal((await handler(post({ character: "Eldra" }))).status, 401);
  assert.equal(updates.length, 0);
});

test("a heartbeat stores the time and the character", async () => {
  const { handler, updates } = setup();
  const response = await handler(post({ character: "  Eldra " }));
  assert.equal(response.status, 200);
  assert.deepEqual(updates, [
    {
      where: { id: "d1" },
      data: {
        presenceAt: new Date(NOW),
        presenceCharacter: "Eldra",
        lastSeenAt: new Date(NOW),
      },
    },
  ]);
});

test("a heartbeat with no character stores null (Tibia closed or logged out)", async () => {
  const { handler, updates } = setup();
  assert.equal((await handler(post({ character: null }))).status, 200);
  assert.equal(
    (updates[0] as { data: { presenceCharacter: unknown } }).data
      .presenceCharacter,
    null,
  );
});

test("bad bodies are refused and store nothing", async () => {
  const { handler, updates } = setup();
  for (const body of [
    "not json",
    {},
    { character: "" },
    { character: "x".repeat(65) },
    { character: 7 },
  ]) {
    assert.equal((await handler(post(body))).status, 400);
  }
  assert.equal(updates.length, 0);
});

test("too many heartbeats are rate limited", async () => {
  const { handler, updates } = setup({ allowed: false });
  assert.equal((await handler(post({ character: "Eldra" }))).status, 429);
  assert.equal(updates.length, 0);
});
