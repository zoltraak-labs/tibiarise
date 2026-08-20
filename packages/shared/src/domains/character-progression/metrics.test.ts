import assert from "node:assert/strict";
import test from "node:test";
import type { ProgressionDay } from "./index";
import { gainDay, progressionMetrics, STALE_AFTER_DAYS } from "./metrics";

const NOW = new Date("2026-08-19T12:00:00.000Z");

function day(
  date: string,
  experience: number,
  level = 100,
  totalExperience = 0,
): ProgressionDay {
  return { date, experience, level, totalExperience };
}

test("empty input yields nulls rather than zeros or NaN", () => {
  const m = progressionMetrics({
    days: [],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 0,
    now: NOW,
  });

  assert.equal(m.trackedDays, 0);
  assert.equal(m.spanDays, 0);
  assert.equal(m.totalXp, 0);
  assert.equal(m.avgXpPerTrackedDay, null);
  assert.equal(m.avgXpPerCalendarDay, null);
  assert.equal(m.weeklyXp, null);
  assert.equal(m.avgXpPerWeek, null);
  assert.equal(m.bestDayInWindow, null);
  assert.equal(m.lastObservedAt, null);
  assert.equal(m.staleDays, null);
  assert.equal(m.isStale, false);
  assert.equal(m.levelsGainedInWindow, null);
});

test("average per day divides by calendar span, not row count", () => {
  // Three rows straddling 60 calendar days. Dividing by 3 overstates the daily
  // rate by 20x, which is the bug this module exists to prevent.
  const m = progressionMetrics({
    days: [
      day("2026-06-30", 300),
      day("2026-06-01", 300),
      day("2026-05-02", 300),
    ],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 3,
    now: NOW,
  });

  assert.equal(m.totalXp, 900);
  assert.equal(m.trackedDays, 3);
  assert.equal(m.spanDays, 60);
  assert.equal(m.avgXpPerTrackedDay, 300);
  assert.equal(m.avgXpPerCalendarDay, 15);
});

test("weekly figures are null below a week of coverage", () => {
  const m = progressionMetrics({
    days: [day("2026-08-18", 100), day("2026-08-17", 100)],
    currentLevel: 100,
    streak: 1,
    totalTrackedDays: 2,
    now: NOW,
  });

  assert.equal(m.spanDays, 2);
  assert.equal(m.weeklyXp, null);
  assert.equal(m.avgXpPerWeek, null);
});

test("weekly window counts only the last seven days of coverage", () => {
  const days = [
    day("2026-08-18", 10),
    day("2026-08-16", 10),
    day("2026-08-14", 10),
    day("2026-08-05", 500),
  ];
  const m = progressionMetrics({
    days,
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 4,
    now: NOW,
  });

  assert.equal(m.totalXp, 530);
  assert.equal(m.spanDays, 14);
  // 05/08 is outside the seven days preceding 18/08 and must be excluded.
  assert.equal(m.weeklyXp, 30);
  assert.equal(m.avgXpPerWeek, 265);
});

test("weekly total is not a restatement of the monthly total", () => {
  // Regression guard: slicing the newest seven *rows* off a short table
  // returned the whole table, printing one value under two different labels.
  const m = progressionMetrics({
    days: [day("2026-08-18", 7), day("2026-08-01", 11)],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 2,
    now: NOW,
  });

  assert.equal(m.totalXp, 18);
  assert.notEqual(m.weeklyXp, m.totalXp);
  assert.equal(m.weeklyXp, 7);
});

test("streak is carried through and never inferred from active days", () => {
  const m = progressionMetrics({
    days: [day("2026-08-18", 10), day("2026-08-16", 0), day("2026-08-15", 10)],
    currentLevel: 100,
    streak: 1,
    totalTrackedDays: 3,
    now: NOW,
  });

  assert.equal(m.activeDays, 2);
  assert.equal(m.streak, 1);
  assert.notEqual(m.streak, m.activeDays);
});

test("staleness is measured from the newest observation", () => {
  const fresh = progressionMetrics({
    days: [day("2026-08-19", 10)],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });
  assert.equal(fresh.staleDays, 0);
  assert.equal(fresh.isStale, false);

  const stale = progressionMetrics({
    days: [day("2026-06-30", 10)],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });
  assert.equal(stale.staleDays, 50);
  assert.equal(stale.isStale, true);
});

test("staleness threshold tolerates a single missed ingest", () => {
  const m = progressionMetrics({
    days: [day("2026-08-17", 10)],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });
  assert.equal(m.staleDays, STALE_AFTER_DAYS);
  assert.equal(m.isStale, false);
});

test("levels gained needs two rows", () => {
  const single = progressionMetrics({
    days: [day("2026-08-18", 10, 120)],
    currentLevel: 120,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });
  assert.equal(single.levelsGainedInWindow, null);

  const pair = progressionMetrics({
    days: [day("2026-08-18", 10, 120), day("2026-08-17", 10, 118)],
    currentLevel: 120,
    streak: 1,
    totalTrackedDays: 2,
    now: NOW,
  });
  assert.equal(pair.levelsGainedInWindow, 2);
});

test("a live level ahead of the stored level invalidates XP-to-next-level", () => {
  const m = progressionMetrics({
    days: [day("2026-06-30", 10, 454, 1_540_535_522)],
    currentLevel: 567,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });

  assert.equal(m.levelAtLastObservation, 454);
  assert.equal(m.levelDisagrees, true);
  // The stored total describes level 454, not 567. Deriving progress toward 568
  // from it would be wrong, so both fields withhold.
  assert.equal(m.xpToNextLevel, null);
  assert.equal(m.levelProgress, null);
  assert.equal(m.daysToNextLevel, null);
  // The size of the next level needs no experience total and is still given.
  assert.ok(m.levelSpanXp > 0);
  assert.equal(m.nextLevel, 568);
});

test("XP to next level is derived when the stored total is trustworthy", () => {
  // Restate the level formula rather than hardcoding its output, so the test
  // asserts the relationship instead of a magic number.
  const totalForLevel100 =
    (50 * 100 ** 3) / 3 - 100 * 100 ** 2 + (850 * 100) / 3 - 200;
  const m = progressionMetrics({
    days: [day("2026-08-18", 1_000, 100, totalForLevel100)],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });

  assert.equal(m.levelDisagrees, false);
  assert.equal(m.xpToNextLevel, m.levelSpanXp);
  assert.equal(m.levelProgress, 0);
  assert.equal(m.nextLevel, 101);
});

test("level progress is clamped into 0..1", () => {
  const m = progressionMetrics({
    days: [day("2026-08-18", 10, 100, Number.MAX_SAFE_INTEGER)],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });
  assert.equal(m.levelProgress, 1);
  assert.equal(m.xpToNextLevel, 0);
});

test("negative days are preserved in totals and excluded from best day", () => {
  const m = progressionMetrics({
    days: [day("2026-08-18", -500), day("2026-08-17", 200)],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 2,
    now: NOW,
  });

  assert.equal(m.totalXp, -300);
  assert.equal(m.activeDays, 1);
  assert.deepEqual(m.bestDayInWindow, { xp: 200, date: "2026-08-17" });
});

test("a window with no positive day reports no best day", () => {
  const m = progressionMetrics({
    days: [day("2026-08-18", 0), day("2026-08-17", 0)],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 2,
    now: NOW,
  });
  assert.equal(m.bestDayInWindow, null);
});

test("the window caps at thirty rows while total tracked days is preserved", () => {
  const days = Array.from({ length: 45 }, (_, i) =>
    day(
      `2026-0${i < 9 ? "7" : "8"}-${String((i % 28) + 1).padStart(2, "0")}`,
      1,
    ),
  );
  const m = progressionMetrics({
    days,
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 45,
    now: NOW,
  });

  assert.equal(m.trackedDays, 30);
  assert.equal(m.totalTrackedDays, 45);
});

test("gainDay shifts a snapshot date back to the day it describes", () => {
  assert.equal(
    gainDay("2026-06-30T00:00:00.000Z").toISOString(),
    "2026-06-29T00:00:00.000Z",
  );
});

test("best-day ratio measures against calendar days, so one spike among idle days is not a spike", () => {
  // The shape that awarded a LEGENDARY "Predator" badge for inactivity: one
  // active day and 29 zeroes. Dividing the best day by the *row count* average
  // gives exactly 30 — the top tier — because the average collapses to
  // total/30 either way but the old code divided by `last30.length`. Against
  // calendar days the honest answer is that this character had one good day in
  // a month, and the ratio is the same 30 only if the span really is 30 days.
  const idle: ProgressionDay[] = [{ ...day("2026-08-19", 91_272) }];
  for (let i = 1; i < 30; i++) {
    const d = new Date(Date.parse("2026-08-19") - i * 86_400_000);
    idle.push(day(d.toISOString().slice(0, 10), 0));
  }

  const m = progressionMetrics({
    days: idle,
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 30,
    now: NOW,
  });

  assert.equal(m.activeDays, 1);
  assert.equal(m.spanDays, 30);
  // The ratio itself is high, which is why the badge must gate on coverage
  // rather than on the ratio alone.
  assert.equal(m.bestDayRatio, 30);
});

test("best-day ratio is null when there is no positive day to compare", () => {
  const m = progressionMetrics({
    days: [day("2026-08-19", 0), day("2026-08-18", 0)],
    currentLevel: 100,
    streak: 0,
    totalTrackedDays: 2,
    now: NOW,
  });

  assert.equal(m.bestDayInWindow, null);
  assert.equal(m.bestDayRatio, null);
});

test("weekly levels gained uses a seven-calendar-day slice, not the newest seven rows", () => {
  // Seven rows spanning five months. `slice(0, 7)` would call this "levels
  // gained this week" and report 40 levels.
  const m = progressionMetrics({
    days: [
      day("2026-08-19", 100, 140),
      day("2026-07-19", 100, 130),
      day("2026-06-19", 100, 120),
      day("2026-05-19", 100, 110),
      day("2026-04-19", 100, 100),
    ],
    currentLevel: 140,
    streak: 0,
    totalTrackedDays: 5,
    now: NOW,
  });

  // Only the newest row falls inside the last seven days, so there is no delta.
  assert.equal(m.weeklyLevelsGained, null);
  assert.equal(m.levelsGainedInWindow, 40);
});

test("weekly levels gained is measured when the week really is covered", () => {
  const m = progressionMetrics({
    days: [
      day("2026-08-19", 100, 106),
      day("2026-08-18", 100, 105),
      day("2026-08-16", 100, 103),
      day("2026-08-14", 100, 102),
      day("2026-08-13", 100, 100),
    ],
    currentLevel: 106,
    streak: 4,
    totalTrackedDays: 5,
    now: NOW,
  });

  assert.equal(m.weeklyLevelsGained, 6);
});

test("trusted total is withheld when the live level has moved past the stored one", () => {
  const stale = progressionMetrics({
    days: [day("2026-08-19", 100, 454, 5_000_000)],
    currentLevel: 567,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });

  assert.equal(stale.levelDisagrees, true);
  assert.equal(stale.trustedTotalExperience, null);
  assert.equal(stale.xpToNextLevel, null);

  const agreeing = progressionMetrics({
    days: [day("2026-08-19", 100, 567, 5_000_000)],
    currentLevel: 567,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });

  assert.equal(agreeing.levelDisagrees, false);
  assert.equal(agreeing.trustedTotalExperience, 5_000_000);
});

test("stored total survives a level disagreement even though the trusted total does not", () => {
  // Lifetime XP only increases, so a stale total understates a threshold and
  // never overstates it. Withholding it made the profile render the figure in
  // one card and claim it was unmeasurable in the next.
  const m = progressionMetrics({
    days: [day("2026-08-19", 100, 569, 3_038_917_060)],
    currentLevel: 570,
    streak: 0,
    totalTrackedDays: 1,
    now: NOW,
  });

  assert.equal(m.levelDisagrees, true);
  assert.equal(m.trustedTotalExperience, null);
  assert.equal(m.storedTotalExperience, 3_038_917_060);
});
