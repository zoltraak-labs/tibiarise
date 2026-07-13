import assert from "node:assert/strict";
import test from "node:test";
import {
  nextProgressionStreak,
  progressionDays,
  progressionStreak,
  xpGain,
} from "./index";

test("xpGain keeps signed deaths and treats a missing baseline as zero", () => {
  assert.equal(xpGain(150n, 100n), 50n);
  assert.equal(xpGain(90n, 100n), -10n);
  assert.equal(xpGain(100n), 0n);
});

test("progressionStreak counts consecutive positive daily gains", () => {
  assert.equal(
    progressionStreak([
      { date: "2026-07-12", value: 300n },
      { date: "2026-07-11", value: 200n },
      { date: "2026-07-10", value: 100n },
    ]),
    2,
  );
});

test("progressionStreak tolerates only the newest unchanged snapshot", () => {
  assert.equal(
    progressionStreak([
      { date: "2026-07-12", value: 200n },
      { date: "2026-07-11", value: 200n },
      { date: "2026-07-10", value: 100n },
    ]),
    1,
  );
});

test("nextProgressionStreak resets on zero or negative gain", () => {
  const previous = { date: "2026-07-11", value: 100n };
  assert.equal(
    nextProgressionStreak({
      currentStreak: 4,
      currentValue: 100n,
      previous,
      observedAt: "2026-07-12",
    }),
    0,
  );
  assert.equal(
    nextProgressionStreak({
      currentStreak: 4,
      currentValue: 90n,
      previous,
      observedAt: "2026-07-12",
    }),
    0,
  );
});

test("progressionDays creates newest-first signed projections", () => {
  assert.deepEqual(
    progressionDays([
      { date: "2026-07-10", value: 100n, level: 10 },
      { date: "2026-07-11", value: 140n, level: 11 },
      { date: "2026-07-12", value: 130n, level: 11 },
    ]),
    [
      { date: "2026-07-12", experience: -10, totalExperience: 130, level: 11 },
      { date: "2026-07-11", experience: 40, totalExperience: 140, level: 11 },
    ],
  );
});
