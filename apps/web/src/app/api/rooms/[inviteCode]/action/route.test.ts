import assert from "node:assert/strict";
import test from "node:test";
import { createRoomActionPost } from "./handler";

const context = { params: Promise.resolve({ inviteCode: "RISE-AAAAAA" }) };

test("room actions require a host token before querying the room", async () => {
  const post = createRoomActionPost({
    db: {} as never,
    broadcast: () => {},
    now: () => new Date(0),
  });
  const response = await post(
    new Request("http://test", { method: "POST", body: "{}" }),
    context,
  );
  assert.equal(response.status, 401);
});

test("room actions reject an invalid host token", async () => {
  const post = createRoomActionPost({
    db: {
      bossRoom: {
        findUnique: async () => ({ hostToken: "right", mechanics: [] }),
      },
    } as never,
    broadcast: () => {},
    now: () => new Date(0),
  });
  const response = await post(
    new Request("http://test", {
      method: "POST",
      headers: { "x-host-token": "wrong" },
      body: "{}",
    }),
    context,
  );
  assert.equal(response.status, 403);
});

test("room START persists the transition and broadcasts its projection", async () => {
  const events: unknown[][] = [];
  const room = {
    id: "1",
    inviteCode: "RISE-AAAAAA",
    bossName: "Boss",
    bossId: null,
    hostToken: "right",
    status: "IDLE",
    startedAt: null,
    pausedAt: null,
    elapsedMs: 0,
    mechanics: [],
  };
  const post = createRoomActionPost({
    db: {
      bossRoom: {
        findUnique: async () => room,
        update: async ({ data }: any) => ({ ...room, ...data }),
      },
    } as never,
    broadcast: (...args: unknown[]) => {
      events.push(args);
    },
    now: () => new Date("2026-07-12T10:00:00Z"),
  });
  const response = await post(
    new Request("http://test", {
      method: "POST",
      headers: { "x-host-token": "right" },
      body: JSON.stringify({ action: "START" }),
    }),
    context,
  );
  assert.equal(response.status, 200);
  assert.equal(events.length, 1);
  assert.equal(events[0][0], "RISE-AAAAAA");
  assert.equal(events[0][1], "room-update");
});
