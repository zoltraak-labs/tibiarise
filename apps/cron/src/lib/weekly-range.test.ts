import assert from "node:assert/strict";
import test from "node:test";
import { weeklyRanks } from "./weekly-range";

const marks = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    characterId: String(i).padStart(3, "0"),
    group: "regular|knight",
    wideGroup: "regular",
    level: 100,
    value: BigInt(49 - i),
  }));

test("99 is insufficient, 100 includes zero and losses with positions only below halfway", () => {
  const [small] = weeklyRanks(marks(99));
  assert.equal(small.insufficient, true);
  assert.equal(small.position, null);
  assert.equal(small.percentile, null);
  assert.deepEqual(small.neighbours, []);
  const rows = weeklyRanks(marks(100));
  assert.equal(rows[49].percentile, 0.5);
  assert.equal(rows[50].percentile, null);
  assert.equal(rows[99].position, 100);
  assert.deepEqual(
    rows[0].neighbours.map((n) => n.index),
    [1, 2],
  );
  assert.deepEqual(
    rows[99].neighbours.map((n) => n.index),
    [97, 98],
  );
  assert.deepEqual(
    rows[50].neighbours.map((n) => n.index),
    [48, 49, 51, 52],
  );
});

test("equal XP shares position without losing distinct neighbours or bigint precision", () => {
  const data = marks(100);
  data[0].value = 9007199254740993n;
  data[1].value = data[2].value = 9007199254740992n;
  const rows = weeklyRanks(data);
  assert.deepEqual(
    rows.slice(0, 4).map((r) => r.position),
    [1, 2, 2, 4],
  );
  assert.deepEqual(
    rows[1].neighbours.map((n) => [n.slot, n.position]),
    [
      [-1, 1],
      [1, 2],
      [2, 4],
    ],
  );
});

test("widen by level then vocation, never across PvP families", () => {
  const data = marks(100);
  data[99].level = 120;
  assert.equal(weeklyRanks(data)[0].bandPct, 20);
  data[99].group = "regular|monk";
  assert.equal(weeklyRanks(data)[0].anyVocation, true);
  data[99].wideGroup = "hardcore";
  assert.equal(weeklyRanks(data)[0].insufficient, true);
});
