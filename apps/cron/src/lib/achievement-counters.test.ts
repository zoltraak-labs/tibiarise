import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { advanceCounters, levelGainDays } from "./achievement-counters";

const day = (dateKey: string, xpGained: number) => ({ dateKey, xpGained });
const base = {
  activeDays: 0,
  bestStreak: 0,
  trackedDays: 0,
  cursor: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
};

describe("achievement counters", () => {
  it("counts every day on the first pass", () => {
    const result = advanceCounters({
      ...base,
      days: [day("2026-03-01", 10), day("2026-03-02", 0), day("2026-03-03", 5)],
    });
    assert.equal(result.trackedDays, 3);
    assert.equal(result.activeDays, 2);
    assert.equal(result.cursor, "2026-03-03");
  });

  it("only counts days after the cursor and never lowers a counter", () => {
    const result = advanceCounters({
      ...base,
      activeDays: 100,
      bestStreak: 40,
      trackedDays: 120,
      cursor: "2026-03-02",
      days: [day("2026-03-02", 10), day("2026-03-03", 5)],
    });
    assert.equal(result.trackedDays, 121);
    assert.equal(result.activeDays, 101);
    assert.equal(result.bestStreak, 40);
    assert.equal(result.newDays, 1);
  });

  it("starts trackedDays from createdAt when a year of history exists", () => {
    const days = Array.from({ length: 365 }, (_, i) => {
      const d = new Date("2025-11-01T00:00:00Z");
      d.setUTCDate(d.getUTCDate() + i);
      return day(d.toISOString().slice(0, 10), 1);
    });
    const result = advanceCounters(
      { ...base, createdAt: new Date("2024-01-01T00:00:00Z"), days },
      { backfill: true, now: new Date("2026-10-29T00:00:00Z") },
    );
    assert.ok(result.trackedDays > 365);
    assert.equal(result.activeDays, 365);
  });

  it("counts presence only on server saves where the level went up", () => {
    const lvl = (dateKey: string, xpGained: number, level: number) => ({
      dateKey,
      xpGained,
      level,
    });
    const result = advanceCounters({
      ...base,
      days: [
        lvl("2026-03-01", 10, 100),
        lvl("2026-03-02", 5, 100),
        lvl("2026-03-03", 50, 101),
        lvl("2026-03-04", 0, 101),
        lvl("2026-03-05", 90, 103),
      ],
    });
    assert.equal(result.activeDays, 2);
    assert.equal(result.trackedDays, 5);
    assert.deepEqual([...levelGainDays([lvl("2026-03-01", 1, 9)])], []);
  });
});
