import { bestStreakOf } from "@tibiarise/shared";

export interface CounterInput {
  activeDays: number;
  bestStreak: number;
  trackedDays: number;
  cursor: string | null;
  createdAt: Date;
  /** Every server save the database still has, oldest first. */
  days: { dateKey: string; xpGained: number }[];
}

export interface CounterResult {
  activeDays: number;
  bestStreak: number;
  trackedDays: number;
  cursor: string | null;
  newDays: number;
}

const DAY_MS = 86_400_000;

/**
 * Advances the permanent counters with the server saves after the cursor.
 * DailyExperience only keeps a year, so counters only ever go up. A first
 * pass (`backfill`) over a full year of history starts trackedDays from the
 * character's createdAt, since older days are already gone.
 */
export function advanceCounters(
  input: CounterInput,
  options: { backfill?: boolean; now?: Date } = {},
): CounterResult {
  const fresh = input.days.filter(
    (day) => input.cursor === null || day.dateKey > input.cursor,
  );
  let trackedDays = input.trackedDays + fresh.length;
  const activeDays =
    input.activeDays + fresh.filter((day) => day.xpGained > 0).length;

  if (options.backfill && input.days.length >= 365) {
    const since = Math.floor(
      ((options.now ?? new Date()).getTime() - input.createdAt.getTime()) /
        DAY_MS,
    );
    trackedDays = Math.max(trackedDays, since);
  }

  const bestStreak = Math.max(
    input.bestStreak,
    bestStreakOf(
      input.days.filter((day) => day.xpGained > 0).map((day) => day.dateKey),
    ),
  );
  const cursor = input.days.length
    ? input.days[input.days.length - 1].dateKey
    : input.cursor;
  return { activeDays, bestStreak, trackedDays, cursor, newDays: fresh.length };
}
