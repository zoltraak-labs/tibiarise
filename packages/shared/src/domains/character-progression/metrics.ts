import { levelExperience } from "../../utils/level-formulae";
import type { ProgressionDay } from "./index";

/** Rows the profile surfaces treat as "recent". */
export const WINDOW_DAYS = 30;

/**
 * Days without a new observation before the data is called stale. Ingest runs
 * daily, so one missed run is noise and two is a signal.
 */
export const STALE_AFTER_DAYS = 2;

/**
 * A snapshot taken at time T reports the experience gained during T-1, so every
 * user-facing date for a gain is the snapshot date minus one day. This constant
 * exists so that convention lives in one place instead of being re-derived with
 * `moment().subtract(1, "day")` in each component that renders a date.
 */
export const GAIN_DAY_OFFSET_DAYS = 1;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** The day a gain is attributed to, given the snapshot date that reported it. */
export function gainDay(snapshotDate: string | Date): Date {
  const parsed = new Date(snapshotDate);
  return new Date(parsed.getTime() - GAIN_DAY_OFFSET_DAYS * MS_PER_DAY);
}

export interface ProgressionMetricsInput {
  /** Newest-first, as produced by `progressionDays`. */
  days: ProgressionDay[];
  /** Live level from TibiaData. May disagree with the newest stored row. */
  currentLevel: number;
  /** Authoritative consecutive-progression streak from `progressionStreak`. */
  streak: number;
  /** Total stored rows for this character across every page. */
  totalTrackedDays: number;
  /**
   * Best single day across the character's whole history, not just the window.
   * Sourced by the service from a full-table query, so it cannot be derived here.
   */
  bestDayAllTime?: { xp: number; date: string } | null;
  /** Injectable clock, for tests. */
  now?: Date;
}

export interface ProgressionMetrics {
  /** The newest `WINDOW_DAYS` rows, newest first. */
  window: ProgressionDay[];

  // Coverage. `trackedDays` counts rows we hold; `spanDays` counts the calendar
  // days those rows straddle. They are equal only for uninterrupted tracking,
  // and conflating them is what made "average per day" wrong by ~20x.
  trackedDays: number;
  totalTrackedDays: number;
  activeDays: number;
  spanDays: number;

  // Recency.
  lastObservedAt: string | null;
  staleDays: number | null;
  isStale: boolean;

  // Consecutive days of positive gain. Distinct from `activeDays`.
  streak: number;

  // Totals and averages. Null rather than zero when the input cannot support
  // the figure, so callers render an em dash instead of a confident wrong number.
  totalXp: number;
  avgXpPerTrackedDay: number | null;
  avgXpPerCalendarDay: number | null;
  weeklyXp: number | null;
  avgXpPerWeek: number | null;
  bestDayInWindow: { xp: number; date: string } | null;
  bestDayAllTime: { xp: number; date: string } | null;

  /**
   * How many times the best day in the window beats the window's daily average.
   * Divided by calendar days, never by row count: one 90k day beside 29 zeroes
   * is a ratio of 1, not of 30.
   */
  bestDayRatio: number | null;

  // Level. `currentLevel` is live; `levelAtLastObservation` is stored. When they
  // disagree the stored experience total is stale, which invalidates every
  // figure derived from it.
  currentLevel: number;
  levelAtLastObservation: number | null;
  levelDisagrees: boolean;
  levelsGainedInWindow: number | null;
  /** Levels gained over the last seven calendar days, not the last seven rows. */
  weeklyLevelsGained: number | null;
  /**
   * The stored experience total, exposed only when it still describes the live
   * level. Null when the character has levelled since the last ingest.
   *
   * Use this for anything that is a *difference* from the total — "XP to next
   * level" is wrong the moment the level moves.
   */
  trustedTotalExperience: number | null;
  /**
   * The newest stored experience total, whether or not the live level has moved
   * past it. Lifetime experience only ever increases, so this is a valid lower
   * bound even when stale.
   *
   * Use this for anything that is a *threshold* on the total. Withholding it
   * when the level disagrees produced a worse dishonesty than showing it: the
   * profile rendered the figure in the identity card and, four inches below,
   * said it could not measure it.
   */
  storedTotalExperience: number | null;

  // Progress toward the next level. `levelSpanXp` is derived from the level
  // formula alone and is always sourceable. The other three need a trustworthy
  // experience total and are null without one.
  nextLevel: number;
  levelSpanXp: number;
  xpToNextLevel: number | null;
  levelProgress: number | null;
  daysToNextLevel: number | null;
}

function calendarSpanDays(newest: string, oldest: string): number {
  const delta = Date.parse(newest) - Date.parse(oldest);
  if (!Number.isFinite(delta)) return 1;
  return Math.max(1, Math.round(delta / MS_PER_DAY) + 1);
}

/**
 * The single derivation of every progression figure the character profile
 * renders. Components read fields off this; they do not recompute.
 *
 * Every field is either sourceable or null. There is deliberately no field that
 * guesses: a caller that wants to show "average per week" on four days of data
 * gets null and has to decide what to render, rather than silently dividing by
 * a hardcoded 4.
 */
export function progressionMetrics(
  input: ProgressionMetricsInput,
): ProgressionMetrics {
  const now = input.now ?? new Date();
  const window = input.days.slice(0, WINDOW_DAYS);
  const trackedDays = window.length;
  const newest = window[0] ?? null;
  const oldest = trackedDays > 0 ? window[trackedDays - 1] : null;

  const spanDays =
    newest && oldest ? calendarSpanDays(newest.date, oldest.date) : 0;

  const lastObservedAt = newest?.date ?? null;
  const staleDays = lastObservedAt
    ? Math.max(
        0,
        Math.floor((now.getTime() - Date.parse(lastObservedAt)) / MS_PER_DAY),
      )
    : null;

  const totalXp = window.reduce((sum, day) => sum + day.experience, 0);
  const activeDays = window.filter((day) => day.experience > 0).length;

  // A week of coverage is the precondition for any weekly figure. Below it,
  // "last week" would just restate the total under a different label.
  const hasWeekOfCoverage = spanDays >= 7;
  const weekCutoff = newest ? Date.parse(newest.date) - 7 * MS_PER_DAY : 0;
  const weekRows = window.filter((day) => Date.parse(day.date) > weekCutoff);
  const weeklyXp = hasWeekOfCoverage
    ? weekRows.reduce((sum, day) => sum + day.experience, 0)
    : null;

  // A level delta needs two observations inside the week. `slice(0, 7)` was the
  // old shortcut and it silently spanned months on a sparsely tracked character.
  const weeklyLevelsGained =
    hasWeekOfCoverage && weekRows.length >= 2
      ? weekRows[0].level - weekRows[weekRows.length - 1].level
      : null;

  const best = window.reduce<ProgressionDay | null>(
    (top, day) => (day.experience > (top?.experience ?? 0) ? day : top),
    null,
  );

  const levelAtLastObservation = newest?.level ?? null;
  const levelDisagrees =
    levelAtLastObservation !== null &&
    levelAtLastObservation !== input.currentLevel;

  // Two rows are the minimum for a delta. One row yields null, not zero.
  const levelsGainedInWindow =
    newest && oldest && trackedDays >= 2 ? newest.level - oldest.level : null;

  const nextLevel = input.currentLevel + 1;
  const levelSpanXp = Math.round(
    levelExperience(nextLevel) - levelExperience(input.currentLevel),
  );

  // The stored total only describes the live level when the two agree. When
  // they do not, the character has levelled since the last ingest and any
  // "XP to next level" built on the stored total is wrong.
  const trustedTotal =
    newest && !levelDisagrees ? newest.totalExperience : null;
  const nextLevelThreshold = levelExperience(nextLevel);
  const currentLevelThreshold = levelExperience(input.currentLevel);

  const xpToNextLevel =
    trustedTotal !== null
      ? Math.max(0, Math.round(nextLevelThreshold - trustedTotal))
      : null;

  const levelProgress =
    trustedTotal !== null && levelSpanXp > 0
      ? Math.min(
          1,
          Math.max(
            0,
            (trustedTotal - currentLevelThreshold) /
              (nextLevelThreshold - currentLevelThreshold),
          ),
        )
      : null;

  const avgXpPerCalendarDay = spanDays > 0 ? totalXp / spanDays : null;

  const bestDayInWindow =
    best && best.experience > 0
      ? { xp: best.experience, date: best.date }
      : null;

  const bestDayRatio =
    bestDayInWindow !== null &&
    avgXpPerCalendarDay !== null &&
    avgXpPerCalendarDay > 0
      ? bestDayInWindow.xp / avgXpPerCalendarDay
      : null;

  const daysToNextLevel =
    xpToNextLevel !== null &&
    xpToNextLevel > 0 &&
    avgXpPerCalendarDay !== null &&
    avgXpPerCalendarDay > 0
      ? Math.ceil(xpToNextLevel / avgXpPerCalendarDay)
      : null;

  return {
    window,
    trackedDays,
    totalTrackedDays: input.totalTrackedDays,
    activeDays,
    spanDays,
    lastObservedAt,
    staleDays,
    isStale: staleDays !== null && staleDays > STALE_AFTER_DAYS,
    streak: input.streak,
    totalXp,
    avgXpPerTrackedDay: trackedDays > 0 ? totalXp / trackedDays : null,
    avgXpPerCalendarDay,
    weeklyXp,
    avgXpPerWeek: hasWeekOfCoverage ? totalXp / (spanDays / 7) : null,
    bestDayInWindow,
    bestDayAllTime: input.bestDayAllTime ?? null,
    bestDayRatio,
    currentLevel: input.currentLevel,
    levelAtLastObservation,
    levelDisagrees,
    levelsGainedInWindow,
    weeklyLevelsGained,
    trustedTotalExperience: trustedTotal,
    storedTotalExperience: newest?.totalExperience ?? null,
    nextLevel,
    levelSpanXp,
    xpToNextLevel,
    levelProgress,
    daysToNextLevel,
  };
}
