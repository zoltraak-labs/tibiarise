import assert from "node:assert/strict";
import test from "node:test";
import { addDays } from "../server-save";
import { huntingHabits, weekChallenge } from "./history";

const today = "2026-12-29";
const week = (sunday: string, xp: number) =>
  Array.from({ length: 7 }, (_, i) => ({ day: addDays(sunday, i), xp }));
const current = week("2026-12-27", 10).slice(0, 3);
const last = week("2026-12-20", 10);

test("pace resists outliers and daily duration combines multiple sessions", () => {
  const hunt = { xp: 600, minutes: 30, day: today };
  const hunts = [
    hunt,
    hunt,
    { ...hunt, day: "2026-12-28", xp: 300, minutes: 60 },
    { day: "2026-11-30", xp: 900000000, minutes: 600 },
  ];
  assert.deepEqual(huntingHabits(hunts, today), {
    xpPerMinute: 20,
    dailyMinutes: 60,
  });
});
test("the 30 played days exclude old, future and unusable hunts", () => {
  const hunt = { xp: 600, minutes: 30, day: today };
  assert.equal(
    huntingHabits(
      [
        hunt,
        hunt,
        { ...hunt, day: "2026-11-29" },
        { ...hunt, day: "2026-12-30" },
        { ...hunt, xp: null },
        { ...hunt, minutes: 0 },
        { ...hunt, xp: -1 },
        { ...hunt, minutes: null },
      ],
      today,
    ),
    null,
  );
});

test("only complete positive Sunday-Saturday weeks entirely inside the window can set a record", () => {
  const days = [
    ...current,
    ...last,
    ...week("2026-12-06", 20),
    ...week("2026-11-29", 500),
    ...week("2026-12-13", 600).slice(1),
  ];
  assert.deepEqual(weekChallenge(days, today), {
    weekStart: "2026-12-27",
    recordXp: 140,
    weeklyXp: 30,
    xpMissing: 111,
    estimated: false,
  });
  assert.equal(weekChallenge([...current, ...last.slice(1)], today), null);
  assert.equal(
    weekChallenge([...current, ...week("2026-12-20", 0)], today),
    null,
  );
});
test("a tie takes one more XP, and a broken record needs no suggestion", () => {
  const sunday = "2026-12-27";
  const record = (xp: number) =>
    weekChallenge([...last, { day: sunday, xp }], sunday);
  assert.equal(record(70)?.xpMissing, 1);
  assert.equal(record(71), null);
});
test("no best week for a loss today, a negative week, or incomplete current history", () => {
  for (const xp of [-1, -100])
    assert.equal(
      weekChallenge(
        [...last, ...current.slice(0, 2), { day: today, xp }],
        today,
      ),
      null,
    );
  assert.equal(weekChallenge([...last, ...current.slice(1)], today), null);
  assert.equal(
    weekChallenge([...week("2026-12-20", -1), ...current], today),
    null,
  );
});
