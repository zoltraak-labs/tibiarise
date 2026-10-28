import assert from "node:assert/strict";
import test from "node:test";
import {
  displayStreak,
  progressionDays,
  snapshotStreak,
  streakFromHistory,
  xpGain,
} from "./index";

test("xpGain keeps signed deaths and treats a missing baseline as zero", () => {
  assert.equal(xpGain(150n, 100n), 50n);
  assert.equal(xpGain(90n, 100n), -10n);
  assert.equal(xpGain(100n), 0n);
});

test("snapshotStreak extends, restarts and breaks", () => {
  const base = { priorStreak: 4, hasPrior: true };
  assert.equal(snapshotStreak({ ...base, gain: 10n, spanDays: 1 }), 5);
  // One missing snapshot is tolerated, two are not.
  assert.equal(snapshotStreak({ ...base, gain: 10n, spanDays: 2 }), 5);
  assert.equal(snapshotStreak({ ...base, gain: 10n, spanDays: 3 }), 1);
  assert.equal(snapshotStreak({ ...base, gain: 0n, spanDays: 1 }), 0);
  assert.equal(snapshotStreak({ ...base, gain: -5n, spanDays: 1 }), 0);
  assert.equal(snapshotStreak({ hasPrior: false, gain: 0n, spanDays: 1 }), 0);
});

test("snapshotStreak is idempotent for the same prior", () => {
  // Re-running a cycle recomputes from the prior snapshot, never from the
  // value the previous run stored, so repeated runs give the same streak.
  const input = { priorStreak: 7, hasPrior: true, gain: 100n, spanDays: 1 };
  assert.equal(snapshotStreak(input), snapshotStreak(input));
  assert.equal(snapshotStreak(input), 8);
});

test("displayStreak tolerates a non-positive gain only while the cycle is open", () => {
  const zero = { snapshotStreak: 0, priorStreak: 6, spanDays: 1 };
  assert.equal(displayStreak({ ...zero, gain: 0n, provisional: true }), 6);
  assert.equal(displayStreak({ ...zero, gain: -3n, provisional: true }), 6);
  assert.equal(displayStreak({ ...zero, gain: 0n, provisional: false }), 0);
  assert.equal(
    displayStreak({ ...zero, gain: 0n, spanDays: 3, provisional: true }),
    0,
  );
  assert.equal(
    displayStreak({
      snapshotStreak: 7,
      priorStreak: 6,
      gain: 5n,
      spanDays: 1,
      provisional: true,
    }),
    7,
  );
});

test("streakFromHistory matches the per-snapshot rule", () => {
  const history = [
    { dateKey: "2026-07-13", date: "", value: 400n },
    { dateKey: "2026-07-12", date: "", value: 300n },
    { dateKey: "2026-07-10", date: "", value: 200n },
    { dateKey: "2026-07-09", date: "", value: 100n },
    { dateKey: "2026-07-08", date: "", value: 100n },
  ];
  // 08->09 zero, 09->10 +, 10->12 + (one gap tolerated), 12->13 +.
  assert.equal(streakFromHistory(history), 3);
  assert.equal(
    streakFromHistory([
      { dateKey: "2026-07-13", date: "", value: 400n },
      { dateKey: "2026-07-09", date: "", value: 300n },
      { dateKey: "2026-07-08", date: "", value: 200n },
    ]),
    1,
  );
});

test("streakFromHistory reads legacy rows by their UTC date", () => {
  assert.equal(
    streakFromHistory([
      { date: "2026-07-12T03:00:00.000Z", value: 300n },
      { date: "2026-07-11T03:00:00.000Z", value: 200n },
      { date: "2026-07-10T03:00:00.000Z", value: 100n },
    ]),
    2,
  );
});

test("progressionDays labels the hunted day and flags gaps", () => {
  const now = new Date("2026-07-12T12:00:00Z");
  assert.deepEqual(
    progressionDays(
      [
        { dateKey: "2026-07-09", date: "a", value: 100n, level: 10 },
        { dateKey: "2026-07-11", date: "b", value: 140n, level: 11 },
        { dateKey: "2026-07-12", date: "c", value: 130n, level: 11 },
        { dateKey: "2026-07-13", date: "d", value: 150n, level: 11 },
      ],
      now,
    ),
    [
      {
        experience: 20,
        totalExperience: 150,
        date: "d",
        dateKey: "2026-07-13",
        day: "2026-07-12",
        spanDays: 1,
        provisional: true,
        level: 11,
      },
      {
        experience: -10,
        totalExperience: 130,
        date: "c",
        dateKey: "2026-07-12",
        day: "2026-07-11",
        spanDays: 1,
        provisional: false,
        level: 11,
      },
      {
        experience: 40,
        totalExperience: 140,
        date: "b",
        dateKey: "2026-07-11",
        day: "2026-07-10",
        spanDays: 2,
        provisional: false,
        level: 11,
      },
    ],
  );
});
