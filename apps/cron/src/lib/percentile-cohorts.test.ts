import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  type CohortMark,
  rankInCohorts,
  rankWithWidening,
  type WideCohortMark,
} from "./percentile-cohorts";

/** The rule of the old SQL self-join, pair by pair. */
function bruteForce(marks: CohortMark[]) {
  return marks.map((a) => {
    const cohort = marks.filter(
      (b) =>
        b.group === a.group &&
        b.level >= a.level * 0.9 &&
        b.level <= a.level * 1.1,
    );
    return {
      cohort: cohort.length,
      greater: cohort.filter((b) => b.value > a.value).length,
    };
  });
}

describe("rankInCohorts", () => {
  it("counts the cohort and the greater values in the ±10% level window", () => {
    const marks: CohortMark[] = [
      { group: "g", level: 100, value: 5 },
      { group: "g", level: 90, value: 9 },
      { group: "g", level: 110, value: 5 },
      { group: "g", level: 89, value: 100 },
      { group: "g", level: 111, value: 100 },
      { group: "other", level: 100, value: 100 },
    ];
    const ranks = rankInCohorts(marks);
    assert.deepEqual(ranks[0], { cohort: 3, greater: 1 });
    assert.deepEqual(ranks[5], { cohort: 1, greater: 0 });
    assert.deepEqual(ranks, bruteForce(marks));
  });

  it("matches the pairwise rule on random data", () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31;
      return seed / 2 ** 31;
    };
    const marks: CohortMark[] = Array.from({ length: 2_000 }, () => ({
      group: ["a", "b", "c"][Math.floor(random() * 3)],
      level: 8 + Math.floor(random() * 1_500),
      value: Math.floor(random() * 50),
    }));
    assert.deepEqual(rankInCohorts(marks), bruteForce(marks));
  });

  it("returns nothing for no marks", () => {
    assert.deepEqual(rankInCohorts([]), []);
  });
});

describe("rankWithWidening", () => {
  const steps = [
    { bandPct: 10, anyVocation: false },
    { bandPct: 50, anyVocation: false },
    { bandPct: 10, anyVocation: true },
  ];
  const mark = (
    group: string,
    level: number,
    value: number,
  ): WideCohortMark => ({
    group: `${group}|x`,
    wideGroup: group,
    level,
    value,
  });

  it("keeps the narrow cohort when it is big enough", () => {
    const marks = [
      mark("b|regular|knight", 100, 1),
      mark("b|regular|knight", 101, 2),
    ];
    const [first] = rankWithWidening(marks, steps, 2);
    assert.equal(first.cohort, 2);
    assert.equal(first.bandPct, 10);
    assert.equal(first.anyVocation, false);
  });

  it("widens the level band until the minimum is reached", () => {
    const marks = [
      mark("b|regular|knight", 100, 1),
      mark("b|regular|knight", 140, 2),
      mark("b|regular|knight", 60, 3),
    ];
    const [first] = rankWithWidening(marks, steps, 3);
    assert.equal(first.cohort, 3);
    assert.equal(first.bandPct, 50);
    assert.equal(first.greater, 2);
  });

  it("falls back to every vocation, then keeps the last result below the minimum", () => {
    const wide: WideCohortMark[] = [
      {
        group: "b|regular|knight",
        wideGroup: "b|regular",
        level: 100,
        value: 1,
      },
      {
        group: "b|regular|druid",
        wideGroup: "b|regular",
        level: 100,
        value: 5,
      },
    ];
    const [first] = rankWithWidening(wide, steps, 2);
    assert.equal(first.cohort, 2);
    assert.equal(first.anyVocation, true);
    const [alone] = rankWithWidening(wide.slice(0, 1), steps, 2);
    assert.equal(alone.cohort, 1);
  });
});
