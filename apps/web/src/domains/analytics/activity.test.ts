import assert from "node:assert/strict";
import test from "node:test";
import { reportCompanionActivity, reportOverlayActivity } from "./activity";

type Sent = { event: string; properties: Record<string, unknown> };

function fakes(options: {
  deviceCreatedAt: Date | null;
  existingDays?: number;
}) {
  const rows = new Set<string>();
  let prior = options.existingDays ?? 0;
  const sent: Sent[] = [];
  const db = {
    productActiveDay: {
      createMany: async ({
        data,
      }: {
        data: { userId: string; surface: string; day: Date }[];
      }) => {
        const key = JSON.stringify(data[0]);
        if (rows.has(key)) return { count: 0 };
        rows.add(key);
        prior += 1;
        return { count: 1 };
      },
      count: async () => prior,
    },
    companionDevice: {
      findUnique: async () =>
        options.deviceCreatedAt ? { createdAt: options.deviceCreatedAt } : null,
    },
  };
  return {
    // biome-ignore lint/suspicious/noExplicitAny: fake delegates for two Prisma models
    db: db as any,
    track: (
      _who: string,
      event: string,
      properties: Record<string, unknown>,
    ) => {
      sent.push({ event, properties });
    },
    sent,
  };
}

const NOW = new Date("2026-12-20T12:00:00Z");
const INPUT = {
  userId: "u1",
  deviceId: "d1",
  appVersion: "0.4.0",
  eventTypes: ["LEVEL_UP", "LEVEL_UP", "ACHIEVEMENT"],
};

test("a freshly paired app reports its first event and its active day", async () => {
  const f = fakes({ deviceCreatedAt: new Date("2026-12-20T09:00:00Z") });
  await reportCompanionActivity({ ...f, now: NOW }, INPUT);
  assert.deepEqual(
    f.sent.map((s) => s.event),
    ["companion_active_day", "companion_first_event"],
  );
  assert.deepEqual(f.sent[0].properties, {
    surface: "companion",
    app_version: "0.4.0",
    events_count: 3,
    event_types: ["ACHIEVEMENT", "LEVEL_UP"],
  });
  assert.equal(f.sent[1].properties.hours_since_pairing, 3);
});

test("only the first batch of the day is reported", async () => {
  const f = fakes({ deviceCreatedAt: new Date("2026-12-20T09:00:00Z") });
  await reportCompanionActivity({ ...f, now: NOW }, INPUT);
  f.sent.length = 0;
  await reportCompanionActivity(
    { ...f, now: new Date("2026-12-20T18:00:00Z") },
    INPUT,
  );
  assert.equal(f.sent.length, 0);
});

test("an app paired long ago never reports a first event", async () => {
  const f = fakes({ deviceCreatedAt: new Date("2026-11-11T09:00:00Z") });
  await reportCompanionActivity({ ...f, now: NOW }, INPUT);
  assert.deepEqual(
    f.sent.map((s) => s.event),
    ["companion_active_day"],
  );
});

test("a later day is not a first event", async () => {
  const f = fakes({
    deviceCreatedAt: new Date("2026-12-19T09:00:00Z"),
    existingDays: 1,
  });
  await reportCompanionActivity({ ...f, now: NOW }, INPUT);
  assert.deepEqual(
    f.sent.map((s) => s.event),
    ["companion_active_day"],
  );
});

test("a batch with no real events reports nothing", async () => {
  const f = fakes({ deviceCreatedAt: null });
  await reportCompanionActivity(
    { ...f, now: NOW },
    { ...INPUT, eventTypes: [] },
  );
  assert.equal(f.sent.length, 0);
});

test("the overlay reports its first load of the day", async () => {
  const f = fakes({ deviceCreatedAt: null });
  await reportOverlayActivity(
    { ...f, now: NOW },
    { userId: "u1", alertsEnabled: true },
  );
  await reportOverlayActivity(
    { ...f, now: NOW },
    { userId: "u1", alertsEnabled: true },
  );
  assert.deepEqual(f.sent, [
    {
      event: "overlay_active_day",
      properties: { surface: "overlay", alerts_enabled: true },
    },
  ]);
});
