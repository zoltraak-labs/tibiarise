import assert from "node:assert/strict";
import test from "node:test";
import {
  type AcceptEventsContext,
  acceptEventBatch,
  type EventRecord,
} from "./accept-events";

const NOW = Date.UTC(2026, 9, 28, 22, 0, 0);

function context(overrides: Partial<AcceptEventsContext> = {}) {
  const stored: EventRecord[] = [];
  const ctx: AcceptEventsContext = {
    deviceId: "device-1",
    characters: [{ id: "char-gui", name: "Gui" }],
    now: NOW,
    create: async (record) => {
      const key = `${record.characterId}|${record.occurredAt.toISOString()}|${record.type}`;
      if (
        stored.some(
          (r) =>
            `${r.characterId}|${r.occurredAt.toISOString()}|${r.type}` === key,
        )
      ) {
        throw Object.assign(new Error("Unique constraint"), { code: "P2002" });
      }
      stored.push(record);
    },
    ...overrides,
  };
  return { ctx, stored };
}

const levelUp = {
  characterName: "Gui",
  type: "LEVEL_UP",
  occurredAt: "2026-10-28T21:43:00.000Z",
};

test("an event for a verified character is stored with its in-game time", async () => {
  const { ctx, stored } = context();
  const results = await acceptEventBatch([levelUp], ctx);
  assert.deepEqual(results, [{ status: "accepted" }]);
  assert.deepEqual(stored, [
    {
      characterId: "char-gui",
      deviceId: "device-1",
      type: "LEVEL_UP",
      occurredAt: new Date("2026-10-28T21:43:00.000Z"),
      name: null,
      backfill: false,
    },
  ]);
});

test("character names match regardless of case and surrounding spaces", async () => {
  const { ctx } = context();
  const results = await acceptEventBatch(
    [{ ...levelUp, characterName: "  gUI " }],
    ctx,
  );
  assert.deepEqual(results, [{ status: "accepted" }]);
});

test("unverified or foreign characters are rejected without storing", async () => {
  const { ctx, stored } = context();
  const results = await acceptEventBatch(
    [{ ...levelUp, characterName: "Someone Else" }],
    ctx,
  );
  assert.deepEqual(results, [{ status: "rejected", reason: "not_verified" }]);
  assert.equal(stored.length, 0);
});

test("the same character, time and type is stored once", async () => {
  const { ctx, stored } = context();
  const results = await acceptEventBatch([levelUp, levelUp], ctx);
  assert.deepEqual(results, [{ status: "accepted" }, { status: "duplicate" }]);
  assert.equal(stored.length, 1);
});

test("unknown types are rejected", async () => {
  const { ctx } = context();
  const results = await acceptEventBatch([{ ...levelUp, type: "HOTKEY" }], ctx);
  assert.deepEqual(results, [{ status: "rejected", reason: "unknown_type" }]);
});

test("unreadable times and times more than a day ahead are rejected", async () => {
  const { ctx } = context();
  const results = await acceptEventBatch(
    [
      { ...levelUp, occurredAt: "not a date" },
      { ...levelUp, occurredAt: "2026-10-30T22:00:01.000Z" },
    ],
    ctx,
  );
  assert.deepEqual(results, [
    { status: "rejected", reason: "invalid_time" },
    { status: "rejected", reason: "invalid_time" },
  ]);
});

test("OCR names are trimmed and empty names are stored as null", async () => {
  const { ctx, stored } = context();
  await acceptEventBatch(
    [
      { ...levelUp, type: "ACHIEVEMENT", name: "  Alumni " },
      { ...levelUp, type: "BOSS_DEFEATED", name: "   " },
    ],
    ctx,
  );
  assert.equal(stored[0].name, "Alumni");
  assert.equal(stored[1].name, null);
});

test("the backfill flag is kept only when explicitly true", async () => {
  const { ctx, stored } = context();
  await acceptEventBatch(
    [
      { ...levelUp, backfill: true },
      { ...levelUp, type: "SKILL_UP" },
    ],
    ctx,
  );
  assert.equal(stored[0].backfill, true);
  assert.equal(stored[1].backfill, false);
});

test("one bad item does not stop the rest of the batch", async () => {
  const { ctx, stored } = context();
  const results = await acceptEventBatch(
    [{ ...levelUp, type: "NOPE" }, levelUp],
    ctx,
  );
  assert.equal(results[1].status, "accepted");
  assert.equal(stored.length, 1);
});

test("unexpected database errors are not swallowed", async () => {
  const { ctx } = context({
    create: async () => {
      throw new Error("connection lost");
    },
  });
  await assert.rejects(acceptEventBatch([levelUp], ctx), /connection lost/);
});
