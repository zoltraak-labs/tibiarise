import assert from "node:assert/strict";
import test from "node:test";
import { weeklyRanks } from "./weekly-range";

const marks = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    characterId: String(i).padStart(3, "0"),
    vocation: "knight",
    eligible: true,
    family: "regular",
    level: 100,
    weeklyXp: BigInt(49 - i),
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
    rows[0].neighbours.map((n) => Number(n.neighbourId)),
    [1, 2],
  );
  assert.deepEqual(
    rows[99].neighbours.map((n) => Number(n.neighbourId)),
    [97, 98],
  );
  assert.deepEqual(
    rows[50].neighbours.map((n) => Number(n.neighbourId)),
    [48, 49, 51, 52],
  );
});

test("equal XP shares position without losing distinct neighbours or bigint precision", () => {
  const data = marks(100);
  data[0].weeklyXp = 9007199254740993n;
  data[1].weeklyXp = data[2].weeklyXp = 9007199254740992n;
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
  data[99].vocation = "monk";
  assert.equal(weeklyRanks(data)[0].anyVocation, true);
  data[99].family = "hardcore";
  assert.equal(weeklyRanks(data)[0].insufficient, true);
});

test("only eligible targets get rows and the entire cohort supplies neighbour XP and bars", () => {
  const data = marks(100);
  for (const [i, m] of data.entries()) m.eligible = i === 50;
  data[0].weeklyXp = 10n ** 18n;
  data[99].weeklyXp = -(10n ** 18n);
  const rows = weeklyRanks(data);
  assert.equal(rows.length, 1);
  const [row] = rows;
  assert.equal(row.position, 51);
  assert.equal(row.cohortSize, 100);
  assert.deepEqual(
    row.neighbours.map((n) => n.weeklyXp),
    [1n, 0n, -2n, -3n],
  );
  assert.equal(row.distribution.length, 24);
  assert.equal(
    row.distribution.reduce((sum, n) => sum + n, 0),
    100,
  );
  assert.ok(row.distribution.every((n) => n > 0));
  assert.equal(row.characterBar, 11);
  data[50].eligible = false;
  assert.deepEqual(weeklyRanks(data), []);
});

test("flat XP stays centred and outliers land in the end bars", () => {
  const data = marks(100);
  for (const m of data) m.weeklyXp = 0n;
  data[0].weeklyXp = 500n;
  data[99].weeklyXp = -1n;
  const rows = weeklyRanks(data);
  assert.equal(rows[0].characterBar, 23);
  assert.equal(rows[99].characterBar, 0);
  assert.equal(rows[50].characterBar, 12);
  assert.equal(rows[50].distribution[12], 98);
  assert.equal(rows[50].distribution[0], 1);
  assert.equal(rows[50].distribution[23], 1);
});
