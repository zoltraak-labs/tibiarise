import assert from "node:assert/strict";
import test from "node:test";
import { createAlertsGet } from "./handler";

const NOW = Date.UTC(2026, 9, 28, 22, 0, 0);
const params = { params: Promise.resolve({ token: "tok" }) };
const request = (after?: string) =>
  new Request(
    `http://test/api/overlay/tok/alerts${after ? `?after=${encodeURIComponent(after)}` : ""}`,
  );

const config = {
  userId: "user-1",
  characterId: "char-gui",
  alertsEnabled: true,
  alertTypes: ["LEVEL_UP", "ACHIEVEMENT"],
};

function setup(events: unknown[] = [], owned = true) {
  let eventQuery: unknown;
  const get = createAlertsGet({
    db: {
      overlayConfig: { findUnique: async () => config },
      character: { findFirst: async () => (owned ? { id: "char-gui" } : null) },
      characterEvent: {
        findMany: async (args: unknown) => {
          eventQuery = args;
          return events;
        },
      },
    } as never,
    now: () => NOW,
  });
  return { get, query: () => eventQuery };
}

test("an unknown token answers 404", async () => {
  const get = createAlertsGet({
    db: { overlayConfig: { findUnique: async () => null } } as never,
    now: () => NOW,
  });
  const response = await get(request(), params);
  assert.equal(response.status, 404);
});

test("a character the owner no longer holds answers 404", async () => {
  const { get } = setup([], false);
  assert.equal((await get(request(), params)).status, 404);
});

test("without a cursor the overlay gets only a cursor at the current time", async () => {
  const { get, query } = setup();
  const response = await get(request(), params);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    alerts: [],
    cursor: new Date(NOW).toISOString(),
  });
  assert.equal(query(), undefined);
});

test("new events after the cursor become alerts and move the cursor", async () => {
  const occurredAt = new Date(NOW - 30_000);
  const { get, query } = setup([
    {
      id: "e1",
      type: "LEVEL_UP",
      name: null,
      occurredAt,
      receivedAt: new Date(NOW - 20_000),
      backfill: false,
    },
    {
      id: "e2",
      type: "SKILL_UP",
      name: null,
      occurredAt,
      receivedAt: new Date(NOW - 10_000),
      backfill: false,
    },
  ]);
  const after = new Date(NOW - 60_000).toISOString();
  const response = await get(request(after), params);
  assert.deepEqual(await response.json(), {
    alerts: [
      {
        id: "e1",
        type: "LEVEL_UP",
        name: null,
        occurredAt: occurredAt.toISOString(),
      },
    ],
    cursor: new Date(NOW - 10_000).toISOString(),
  });
  assert.deepEqual((query() as { where: unknown }).where, {
    characterId: "char-gui",
    receivedAt: { gt: new Date(after) },
  });
});

test("with nothing new the cursor stays where it was", async () => {
  const { get } = setup([]);
  const after = new Date(NOW - 60_000).toISOString();
  const response = await get(request(after), params);
  assert.deepEqual(await response.json(), { alerts: [], cursor: after });
});

test("a test alert fired from the studio shows once, after the real ones", async () => {
  const after = new Date(NOW - 60_000).toISOString();
  const testAt = new Date(NOW - 5_000);
  const withTest = {
    ...config,
    testAlertAt: testAt,
    testAlertType: "BOSS_DEFEATED",
  };
  const get = createAlertsGet({
    db: {
      overlayConfig: { findUnique: async () => withTest },
      character: { findFirst: async () => ({ id: "char-gui" }) },
      characterEvent: { findMany: async () => [] },
    } as never,
    now: () => NOW,
  });
  const first = await (await get(request(after), params)).json();
  assert.equal(first.alerts.length, 1);
  assert.equal(first.alerts[0].type, "BOSS_DEFEATED");
  assert.equal(first.cursor, testAt.toISOString());

  const second = await (await get(request(first.cursor), params)).json();
  assert.deepEqual(second.alerts, []);
});
