import assert from "node:assert/strict";
import test from "node:test";
import {
  groupTimelineByDay,
  TIMELINE_PAGE_SIZE,
} from "@/domains/companion/timeline";
import { getCharacterTimeline } from "./get-character-timeline";

type Row = { id: string; type: string; name: string | null; occurredAt: Date };

function fakeDb(rows: Row[], hidden: string[] = ["DEATH_PVE", "DEATH_PVP"]) {
  let query: { where: Record<string, unknown>; take: number } | undefined;
  const db = {
    character: {
      findUnique: async () => ({ id: "c1", timelineHiddenTypes: hidden }),
    },
    $queryRaw: async () => [{ id: "c1" }],
    characterEvent: {
      findMany: async (args: {
        where: Record<string, unknown>;
        take: number;
      }) => {
        query = args;
        return rows.slice(0, args.take);
      },
    },
  } as never;
  return { db, query: () => query };
}

const at = (minute: number) => new Date(Date.UTC(2026, 9, 28, 21, minute));

test("an unknown character has no timeline", async () => {
  const db = { $queryRaw: async () => [] } as never;
  assert.equal(await getCharacterTimeline("Nobody", {}, db), null);
});

test("hidden types are excluded on the server for the full timeline", async () => {
  const { db, query } = fakeDb([]);
  await getCharacterTimeline("Gui", {}, db);
  assert.deepEqual(query()?.where, {
    characterId: "c1",
    type: { notIn: ["DEATH_PVE", "DEATH_PVP"] },
  });
});

test("a filter asks only for its types, minus hidden ones", async () => {
  const { db, query } = fakeDb([], ["BESTIARY_UNLOCKED"]);
  await getCharacterTimeline("Gui", { filter: "bestiary" }, db);
  assert.deepEqual(query()?.where.type, { in: ["BESTIARY_COMPLETED"] });
});

test("events come newest first with ISO times and a name when OCR found one", async () => {
  const { db } = fakeDb([
    { id: "e2", type: "ACHIEVEMENT", name: "Alumni", occurredAt: at(12) },
    { id: "e1", type: "BOSS_DEFEATED", name: null, occurredAt: at(5) },
  ]);
  const page = await getCharacterTimeline("Gui", {}, db);
  assert.deepEqual(page, {
    events: [
      {
        id: "e2",
        type: "ACHIEVEMENT",
        name: "Alumni",
        occurredAt: at(12).toISOString(),
      },
      {
        id: "e1",
        type: "BOSS_DEFEATED",
        name: null,
        occurredAt: at(5).toISOString(),
      },
    ],
    nextCursor: null,
  });
});

test("pages hold 20 events and point to the next page", async () => {
  const rows = Array.from({ length: TIMELINE_PAGE_SIZE + 5 }, (_, i) => ({
    id: `e${i}`,
    type: "LEVEL_UP",
    name: null,
    occurredAt: new Date(at(59).getTime() - i * 60_000),
  }));
  const { db, query } = fakeDb(rows);
  const page = await getCharacterTimeline("Gui", {}, db);
  assert.equal(page?.events.length, TIMELINE_PAGE_SIZE);
  assert.equal(
    page?.nextCursor,
    rows[TIMELINE_PAGE_SIZE - 1].occurredAt.toISOString(),
  );

  await getCharacterTimeline("Gui", { cursor: page?.nextCursor }, db);
  assert.deepEqual(query()?.where.occurredAt, {
    lt: rows[TIMELINE_PAGE_SIZE - 1].occurredAt,
  });
});

test("an unreadable cursor is ignored", async () => {
  const { db, query } = fakeDb([]);
  await getCharacterTimeline("Gui", { cursor: "yesterday" }, db);
  assert.equal(query()?.where.occurredAt, undefined);
});

test("events are grouped by day in the viewer's time zone", () => {
  const groups = groupTimelineByDay(
    [
      { occurredAt: "2026-10-29T01:00:00.000Z" },
      { occurredAt: "2026-10-28T23:00:00.000Z" },
      { occurredAt: "2026-10-28T10:00:00.000Z" },
    ],
    "America/Sao_Paulo",
  );
  assert.deepEqual(
    groups.map((g) => [g.day, g.events.length]),
    [["2026-10-28", 3]],
  );
  const utc = groupTimelineByDay(
    [
      { occurredAt: "2026-10-29T01:00:00.000Z" },
      { occurredAt: "2026-10-28T23:00:00.000Z" },
    ],
    "UTC",
  );
  assert.deepEqual(
    utc.map((g) => g.day),
    ["2026-10-29", "2026-10-28"],
  );
});
