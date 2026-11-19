import assert from "node:assert/strict";
import test from "node:test";
import { createLiveHandlers, type LiveStore } from "./handlers";
import { type LivePace, PAUSED_RETRY_SECONDS } from "./pace";

const NOW = Date.parse("2026-11-09T12:00:00Z");
const PACE: LivePace = {
  keepaliveMs: 30_000,
  pollMs: 10_000,
  paused: false,
  liveUrl: null,
};

const post = (body: unknown) => ({ token: "t1", body });
const get = () => ({ token: "t1" });

function setup(
  over: {
    allowed?: boolean;
    authed?: boolean;
    pace?: Partial<LivePace>;
    members?: { userId: string; character: { name: string } }[];
    devices?: Awaited<ReturnType<LiveStore["devicePresence"]>>;
  } = {},
) {
  const calls = {
    saved: [] as unknown[],
    authenticated: 0,
    members: [] as string[],
    devices: [] as string[][],
  };
  const handlers = createLiveHandlers({
    store: {
      savePresence: async (...args) => {
        calls.saved.push(args);
      },
      partyMembers: async (partyId) => {
        calls.members.push(partyId);
        return over.members ?? [];
      },
      devicePresence: async (userIds) => {
        calls.devices.push(userIds);
        return over.devices ?? [];
      },
    },
    now: () => NOW,
    pace: () => ({ ...PACE, ...over.pace }),
    authenticate: async (token) => {
      assert.equal(token, "t1");
      calls.authenticated++;
      return over.authed === false ? null : { id: "d1", userId: "u1" };
    },
    limit: () => ({ allowed: over.allowed ?? true }),
  });
  return { ...handlers, calls };
}

test("presence requires a paired device", async () => {
  const { presence, party, calls } = setup({ authed: false });
  assert.equal((await presence(post({ character: "Eldra" }))).status, 401);
  assert.equal(calls.saved.length, 0);
  // No token at all: the store is not even asked.
  const anonymous = setup();
  assert.equal((await anonymous.party({ token: null }, "p1")).status, 401);
  assert.equal(anonymous.calls.authenticated, 0);
  assert.equal((await party(get(), "p1")).status, 401);
});

test("a heartbeat stores the character and answers with the pace", async () => {
  const { presence, calls } = setup({
    pace: { liveUrl: "https://live.tibiarise.com" },
  });
  const response = await presence(post({ character: "  Eldra " }));
  assert.equal(response.status, 200);
  assert.deepEqual(calls.saved, [["d1", "Eldra", new Date(NOW)]]);
  assert.deepEqual(response.body, {
    ok: true,
    nextMs: 30_000,
    liveUrl: "https://live.tibiarise.com",
  });
});

test("a heartbeat with no character stores null (Tibia closed or logged out)", async () => {
  const { presence, calls } = setup();
  assert.equal((await presence(post({ character: null }))).status, 200);
  assert.deepEqual(calls.saved, [["d1", null, new Date(NOW)]]);
});

test("bad bodies are refused and store nothing", async () => {
  const { presence, calls } = setup();
  for (const body of [
    null,
    "not an object",
    {},
    { character: "" },
    { character: "x".repeat(65) },
    { character: 7 },
  ]) {
    assert.equal((await presence(post(body))).status, 400);
  }
  assert.equal(calls.saved.length, 0);
});

test("too many requests are refused with a Retry-After", async () => {
  const { presence, party, calls } = setup({ allowed: false });
  const beat = await presence(post({ character: "Eldra" }));
  assert.equal(beat.status, 429);
  assert.equal(beat.headers["Retry-After"], "60");
  assert.equal((await party(get(), "p1")).status, 429);
  assert.equal(calls.saved.length, 0);
  assert.equal(calls.members.length, 0);
});

test("the kill switch answers 503 before any database work", async () => {
  const { presence, party, calls } = setup({ pace: { paused: true } });
  for (const response of [
    await presence(post({ character: "Eldra" })),
    await party(get(), "p1"),
  ]) {
    assert.equal(response.status, 503);
    assert.equal(response.headers["Retry-After"], String(PAUSED_RETRY_SECONDS));
  }
  assert.equal(calls.authenticated, 0);
});

test("a stranger gets the same 404 as a missing party and no device is read", async () => {
  const { party, calls } = setup({
    members: [{ userId: "u2", character: { name: "Olifans" } }],
  });
  const response = await party(get(), "p1");
  assert.equal(response.status, 404);
  assert.deepEqual(response.body, { error: "notFound" });
  assert.equal(calls.devices.length, 0);
});

test("a member sees who is online, offline and without a companion", async () => {
  const { party, calls } = setup({
    members: [
      { userId: "u1", character: { name: "Eldra" } },
      { userId: "u2", character: { name: "Olifans" } },
      { userId: "u3", character: { name: "Kael" } },
    ],
    devices: [
      {
        userId: "u1",
        presenceAt: new Date(NOW - 40_000),
        presenceCharacter: "Eldra",
      },
      {
        userId: "u2",
        presenceAt: new Date(NOW - 90_000),
        presenceCharacter: "Olifans",
      },
    ],
  });
  const response = await party(get(), "p1");
  assert.equal(response.status, 200);
  assert.equal(response.headers["Cache-Control"], "no-store");
  assert.deepEqual(response.body, {
    members: [
      { name: "Eldra", status: "online", self: true },
      { name: "Olifans", status: "offline", self: false },
      { name: "Kael", status: "noCompanion", self: false },
    ],
    nextMs: 10_000,
    liveUrl: null,
  });
  assert.deepEqual(calls.members, ["p1"]);
  assert.deepEqual(calls.devices, [["u1", "u2", "u3"]]);
});

test("a longer keepalive widens the grace so members do not flicker", async () => {
  const members = [{ userId: "u1", character: { name: "Eldra" } }];
  const devices = [
    {
      userId: "u1",
      presenceAt: new Date(NOW - 100_000),
      presenceCharacter: "Eldra",
    },
  ];
  const slow = setup({ members, devices, pace: { keepaliveMs: 60_000 } });
  const { body } = (await slow.party(get(), "p1")) as {
    body: { members: { status: string }[] };
  };
  assert.equal(body.members[0].status, "online");
});

test("only a Bearer header carries a token", async () => {
  const { bearerToken } = await import("./auth");
  assert.equal(bearerToken("Bearer abc"), "abc");
  assert.equal(bearerToken("bearer   abc"), "abc");
  assert.equal(bearerToken("Basic abc"), null);
  assert.equal(bearerToken(null), null);
});
