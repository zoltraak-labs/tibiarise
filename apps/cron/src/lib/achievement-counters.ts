import { bestStreakOf } from "@tibiarise/shared";

export interface CounterInput {
  activeDays: number;
  bestStreak: number;
  trackedDays: number;
  cursor: string | null;
  createdAt: Date;
  /** Every server save the database still has, oldest first. */
  days: { dateKey: string; xpGained: number; level?: number }[];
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
 * Presença counts server saves in which the character went up a level, not
 * any day with XP. The level of the day before comes from the same list, so
 * the oldest day on record is never counted (its predecessor is gone). Rows
 * without a level fall back to "gained XP".
 */
export function levelGainDays(days: CounterInput["days"]): Set<string> {
  const gained = new Set<string>();
  days.forEach((day, index) => {
    if (day.level === undefined) {
      if (day.xpGained > 0) gained.add(day.dateKey);
      return;
    }
    const previous = days[index - 1]?.level;
    if (previous !== undefined && day.level > previous) {
      gained.add(day.dateKey);
    }
  });
  return gained;
}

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
  const levelDays = levelGainDays(input.days);
  const activeDays =
    input.activeDays + fresh.filter((day) => levelDays.has(day.dateKey)).length;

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
