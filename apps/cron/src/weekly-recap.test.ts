import assert from "node:assert/strict";
import test from "node:test";
import { runWeeklyRecap } from "./weekly-recap";

const NOW = new Date("2026-11-16T12:00:00.000Z");

function fakeDb(pets: unknown[]) {
  const updates: unknown[] = [];
  const queries: unknown[] = [];
  const db = {
    pet: {
      findMany: async (args: unknown) => {
        queries.push(args);
        return pets;
      },
      update: async (args: unknown) => {
        updates.push(args);
        return {};
      },
    },
    character: { findFirst: async () => ({ id: "c1", name: "Drenhx" }) },
    dailyExperience: {
      findMany: async () => [
        { dateKey: "2026-11-08", level: 714, xpGained: 1n },
        { dateKey: "2026-11-14", level: 717, xpGained: 31_200_000n },
      ],
    },
    petFeed: { aggregate: async () => ({ _sum: { sparks: 118 } }) },
    characterEvent: { count: async () => 2 },
    characterAchievement: { count: async () => 0 },
  };
  return { db: db as never, updates, queries };
}

const pet = {
  id: "p1",
  userId: "u1",
  species: "brie",
  name: null,
  sparks: 300,
  weeklyRecapLocale: "pt",
  user: { email: "a@example.test" },
};

test("only opted-in, visible, hatched pets are asked for", async () => {
  const { db, queries } = fakeDb([]);
  await runWeeklyRecap({ db, now: NOW, send: async () => {} });
  const where = (queries[0] as { where: Record<string, unknown> }).where;
  assert.equal(where.weeklyRecap, true);
  assert.equal(where.hidden, false);
  assert.deepEqual(where.hatchedAt, { not: null });
});

test("sends the narrated recap in the pet's locale and marks the cycle", async () => {
  const { db, updates } = fakeDb([pet]);
  const mails: Array<{ to: string; subject: string; html: string }> = [];
  const result = await runWeeklyRecap({
    db,
    now: NOW,
    send: async (to, mail) => {
      mails.push({ to, ...mail });
    },
  });
  assert.equal(result.success, true);
  assert.equal(result.sent, 1);
  assert.equal(mails[0].to, "a@example.test");
  assert.match(mails[0].html, /subiu 3 níveis, derrubou 2 bosses/);
  assert.match(mails[0].html, /\/pt\/dashboard\/settings#settings-pet/);
  assert.equal(updates.length, 1);
});

test("a failed send is not marked as sent and fails the run", async () => {
  const { db, updates } = fakeDb([pet]);
  const result = await runWeeklyRecap({
    db,
    now: NOW,
    send: async () => {
      throw new Error("boom");
    },
  });
  assert.equal(result.success, false);
  assert.equal(result.failed, 1);
  assert.equal(updates.length, 0);
});

test("does nothing when Riselings is off", async () => {
  process.env.RISELINGS_ENABLED = "false";
  try {
    const { db, queries } = fakeDb([pet]);
    const result = await runWeeklyRecap({ db, now: NOW, send: async () => {} });
    assert.equal(result.skipped, true);
    assert.equal(queries.length, 0);
  } finally {
    delete process.env.RISELINGS_ENABLED;
  }
});
