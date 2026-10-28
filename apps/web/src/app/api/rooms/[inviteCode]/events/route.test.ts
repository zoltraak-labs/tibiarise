import assert from "node:assert/strict";
import test from "node:test";
import { createRoomEventsGet } from "./handler";

const context = { params: Promise.resolve({ inviteCode: "RISE-AAAAAA" }) };
const allow = async () => ({ allowed: true, remaining: 1 });

function room(version: number, status = "IDLE") {
  return {
    id: "1",
    inviteCode: "RISE-AAAAAA",
    bossName: "Boss",
    bossId: null,
    hostToken: "secret-host-token",
    status,
    startedAt: status === "RUNNING" ? new Date(0) : null,
    pausedAt: null,
    elapsedMs: 0,
    version,
    mechanics: [
      {
        id: "m1",
        roomId: "1",
        name: "Wave",
        intervalSeconds: 30,
        voiceAlert: "Wave",
        preAlertSeconds: 5,
        createdAt: new Date(0),
      },
    ],
  };
}

/** Runs the stream against a fake database whose state changes per tick. */
async function collect(
  ticks: Array<{ version: number; participants?: unknown[] } | null>,
  headers: Record<string, string> = {},
) {
  let clock = 0;
  let tick = 0;
  let current = room(0);
  const get = createRoomEventsGet({
    db: {
      bossRoom: {
        findUnique: async ({ select }: any) => {
          if (!select) return current;
          const state = ticks[Math.min(tick, ticks.length - 1)];
          if (!state) return null;
          if (state.version !== current.version) {
            current = room(state.version, "RUNNING");
          }
          return {
            version: state.version,
            participants: state.participants ?? [],
          };
        },
      },
    } as never,
    now: () => new Date(clock),
    sleep: async (ms) => {
      clock += ms;
      tick++;
    },
    limit: allow,
    lifetimeMs: (ticks.length - 1) * 1000,
    pollMs: 1000,
  });

  const response = await get(new Request("http://test", { headers }), context);
  return { response, body: await response.text() };
}

test("events stream sends a sync, then updates when another instance bumps the version", async () => {
  const { response, body } = await collect([
    { version: 0 },
    { version: 0, participants: [{ id: "p1", name: "Knight", audio: true }] },
    { version: 1, participants: [{ id: "p1", name: "Knight", audio: true }] },
  ]);
  assert.equal(response.headers.get("content-type"), "text/event-stream");
  assert.match(body, /^retry: 1000\n\n/);
  assert.match(body, /id: 0\nevent: room-sync\n/);
  assert.match(body, /id: 1\nevent: room-update\n/);
  // Presence is sent when it changes, not on every tick.
  assert.equal(body.match(/event: room-presence/g)?.length, 2);
  assert.match(body, /"serverNow":/);
  assert.doesNotMatch(body, /secret-host-token|hostToken/);
});

test("events stream replays a missed version as an update after reconnecting", async () => {
  const { body } = await collect([{ version: 0 }], { "last-event-id": "-1" });
  assert.match(body, /id: 0\nevent: room-update\n/);

  const fresh = await collect([{ version: 0 }], { "last-event-id": "0" });
  assert.match(fresh.body, /id: 0\nevent: room-sync\n/);
});

test("events stream tells clients when the room is gone", async () => {
  const { body } = await collect([{ version: 0 }, null, null]);
  assert.match(body, /event: room-closed/);
});

test("events stream is rate limited and 404s unknown rooms", async () => {
  const limited = createRoomEventsGet({
    db: {} as never,
    now: () => new Date(0),
    sleep: async () => {},
    limit: async () => ({ allowed: false, remaining: 0 }),
  });
  assert.equal(
    (await limited(new Request("http://test"), context)).status,
    429,
  );

  const missing = createRoomEventsGet({
    db: { bossRoom: { findUnique: async () => null } } as never,
    now: () => new Date(0),
    sleep: async () => {},
    limit: allow,
  });
  assert.equal(
    (await missing(new Request("http://test"), context)).status,
    404,
  );
});
