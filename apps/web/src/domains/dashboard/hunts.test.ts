import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type DashboardHunt,
  huntRecords,
  rankPlaces,
  selfComparison,
} from "./hunts";

const hunt = (
  name: string,
  xp: number,
  profit: number,
  day = "2026-12-28",
): DashboardHunt => ({ name, xp, profit, minutes: 60, day });

describe("rankPlaces", () => {
  it("groups names that differ in case, accents and spacing", () => {
    const [place, ...rest] = rankPlaces([
      hunt("Bánuta  -2", 100, 10),
      hunt(" banuta -2", 300, 30),
    ]);
    assert.equal(rest.length, 0);
    assert.equal(place.sessions, 2);
    assert.equal(place.xpPerHour, 200);
  });

  it("labels only places with two sessions", () => {
    const places = rankPlaces([
      hunt("Once", 900, 900),
      hunt("Twice", 100, 10),
      hunt("Twice", 100, 10),
    ]);
    assert.equal(places[0].name, "Once");
    assert.equal(places[0].label, null);
    assert.equal(places[1].label, "bestXp");
  });
});

describe("huntRecords", () => {
  it("keeps the best of each and ignores losses", () => {
    const records = huntRecords([hunt("A", 100, -5), hunt("B", 50, -1)]);
    assert.equal(records.xpPerHour?.name, "A");
    assert.equal(records.profit, null);
  });
});

describe("selfComparison", () => {
  const levels = { week: 2, month: 8, monthDays: 28 };

  it("states no change under three hunts, except levels", () => {
    const metrics = selfComparison({
      hunts: [hunt("A", 100, 10)],
      today: "2026-12-29",
      weekStart: "2026-12-27",
      levels,
    });
    assert.deepEqual(
      metrics.map((m) => m.change),
      [null, null, null, null, 0],
    );
  });

  it("compares the week with the 30 days", () => {
    const [xp] = selfComparison({
      hunts: [
        hunt("A", 100, 10, "2026-12-10"),
        hunt("A", 100, 10, "2026-12-11"),
        hunt("A", 400, 10),
      ],
      today: "2026-12-29",
      weekStart: "2026-12-27",
      levels,
    });
    assert.equal(xp.value, 400);
    assert.equal(xp.change, 1);
  });
});
