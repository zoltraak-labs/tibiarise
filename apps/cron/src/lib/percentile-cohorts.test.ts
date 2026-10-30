import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { type CohortMark, rankInCohorts } from "./percentile-cohorts";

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
