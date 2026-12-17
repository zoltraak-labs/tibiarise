import assert from "node:assert/strict";
import test from "node:test";
import { createEventsPost } from "./handler";

const NOW = Date.UTC(2026, 9, 28, 22, 0, 0);
const device = { id: "device-1", userId: "user-1" };
const allow = async () => ({ allowed: true, remaining: 59 });

const request = (body: unknown) =>
  new Request("http://test/api/companion/events", {
    method: "POST",
    headers: { "x-companion-version": "0.1.0" },
    body: JSON.stringify(body),
  });

const levelUp = {
  characterName: "Gui",
  type: "LEVEL_UP",
  occurredAt: "2026-10-28T21:43:00.000Z",
};

function setup() {
  const created: unknown[] = [];
  const deviceUpdates: unknown[] = [];
  const logs: Record<string, unknown>[] = [];
  let characterQuery: unknown;
  const post = createEventsPost({
    db: {
      character: {
        findMany: async (args: unknown) => {
          characterQuery = args;
          return [{ id: "char-gui", name: "Gui" }];
        },
      },
      characterEvent: {
        create: async (args: { data: unknown }) => {
          created.push(args.data);
          return { id: "e1" };
        },
      },
      companionDevice: {
        update: async (args: unknown) => {
          deviceUpdates.push(args);
          return {};
        },
      },
    } as never,
    now: () => NOW,
    authenticate: async () => device,
    limit: allow,
    log: (line) => logs.push(line),
  });
  return { post, created, deviceUpdates, logs, query: () => characterQuery };
}

test("events require a paired device", async () => {
  const post = createEventsPost({
    db: {} as never,
    now: () => NOW,
    authenticate: async () => null,
    limit: allow,
  });
  assert.equal((await post(request({ events: [levelUp] }))).status, 401);
});

test("events are rate limited per device", async () => {
  let key = "";
  const post = createEventsPost({
    db: {} as never,
    now: () => NOW,
    authenticate: async () => device,
    limit: async (k) => {
      key = k;
      return { allowed: false, remaining: 0 };
    },
  });
  assert.equal((await post(request({ events: [levelUp] }))).status, 429);
  assert.equal(key, "companion-events:device-1");
});

test("empty, oversized or malformed batches are rejected", async () => {
  const { post } = setup();
  assert.equal((await post(request({ events: [] }))).status, 400);
  assert.equal(
    (await post(request({ events: Array(51).fill(levelUp) }))).status,
    400,
  );
  assert.equal((await post(request({ nope: true }))).status, 400);
});

test("a valid batch returns a status per event and only looks at verified characters", async () => {
  const { post, created, query } = setup();
  const response = await post(
    request({ events: [levelUp, { ...levelUp, characterName: "Other" }] }),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    results: [
      { status: "accepted" },
      { status: "rejected", reason: "not_verified" },
    ],
  });
  assert.equal(created.length, 1);
  assert.deepEqual(query(), {
    where: { userId: "user-1", verified: true },
    select: { id: true, name: true },
  });
});

test("a batch updates when the device was last seen and its version", async () => {
  const { post, deviceUpdates } = setup();
  await post(request({ events: [levelUp] }));
  assert.deepEqual(deviceUpdates, [
    {
      where: { id: "device-1" },
      data: { lastSeenAt: new Date(NOW), appVersion: "0.1.0" },
    },
  ]);
});

test("each batch logs what was accepted and rejected for the device", async () => {
  const { post, logs } = setup();
  await post(
    request({
      events: [
        levelUp,
        { ...levelUp, characterName: "Someone Else" },
        { ...levelUp, type: "HOTKEY" },
      ],
    }),
  );
  assert.deepEqual(logs, [
    {
      event: "companion.events",
      deviceId: "device-1",
      accepted: 1,
      duplicate: 0,
      rejected: { not_verified: 1, unknown_type: 1 },
    },
  ]);
});

test("analytics hears about real events only, never about a history import", async () => {
  const reports: unknown[] = [];
  const post = createEventsPost({
    db: {
      character: { findMany: async () => [{ id: "char-gui", name: "Gui" }] },
      characterEvent: { create: async () => ({ id: "e1" }) },
      companionDevice: { update: async () => ({}) },
    } as never,
    now: () => NOW,
    authenticate: async () => device,
    limit: allow,
    log: () => undefined,
    report: async (input) => {
      reports.push(input);
    },
  });
  const response = await post(
    request({
      events: [
        levelUp,
        {
          ...levelUp,
          type: "ACHIEVEMENT",
          occurredAt: "2026-10-28T21:50:00.000Z",
          backfill: true,
        },
      ],
    }),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(reports, [
    {
      userId: "user-1",
      deviceId: "device-1",
      appVersion: "0.1.0",
      eventTypes: ["LEVEL_UP"],
    },
  ]);
});

test("a failing analytics report never changes the answer", async () => {
  const post = createEventsPost({
    db: {
      character: { findMany: async () => [{ id: "char-gui", name: "Gui" }] },
      characterEvent: { create: async () => ({ id: "e1" }) },
      companionDevice: { update: async () => ({}) },
    } as never,
    now: () => NOW,
    authenticate: async () => device,
    limit: allow,
    log: () => undefined,
    report: async () => {
      throw new Error("PostHog is down");
    },
  });
  const response = await post(request({ events: [levelUp] }));
  assert.equal(response.status, 200);
});
