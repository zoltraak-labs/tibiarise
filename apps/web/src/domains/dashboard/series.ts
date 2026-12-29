import { addDays, daysBetween } from "@tibiarise/shared";

/** A day of the chart. Null means nothing was observed, not zero. */
export type DayValue = { day: string; value: number | null };

export const weekStartOf = (day: string) =>
  addDays(day, -new Date(`${day}T00:00:00Z`).getUTCDay());

export function daySeries(
  from: string,
  to: string,
  values: ReadonlyMap<string, number>,
): DayValue[] {
  return Array.from({ length: daysBetween(from, to) + 1 }, (_, offset) => {
    const day = addDays(from, offset);
    return { day, value: values.get(day) ?? null };
  });
}

export function monthSummary(days: readonly DayValue[]) {
  const known = days.filter(
    (d): d is { day: string; value: number } => d.value !== null,
  );
  const total = known.reduce((sum, d) => sum + d.value, 0);
  const best = known.reduce<{ day: string; value: number } | null>(
    (top, d) => (d.value > (top?.value ?? 0) ? d : top),
    null,
  );
  return {
    total,
    average: known.length ? total / known.length : 0,
    best,
    activeDays: known.filter((d) => d.value > 0).length,
  };
}

/** The level on each day since the first reading, carrying over the gaps. */
export function levelSeries(
  from: string,
  to: string,
  readings: ReadonlyMap<string, number>,
): DayValue[] {
  let last: number | null = null;
  return daySeries(from, to, readings).map(({ day, value }) => {
    last = value ?? last;
    return { day, value: last };
  });
}

/** Levels gained between the first and last known day of a stretch. */
export function levelsGained(days: readonly DayValue[]) {
  const known = days.filter((d) => d.value !== null);
  if (known.length < 2) return null;
  const first = known[0];
  const last = known[known.length - 1];
  return {
    levels: (last.value as number) - (first.value as number),
    days: daysBetween(first.day, last.day),
  };
}

/** The Sunday-to-Saturday week with the most levels. */
export function bestLevelWeek(readings: ReadonlyMap<string, number>) {
  const ordered = [...readings].sort(([a], [b]) => a.localeCompare(b));
  const gains = new Map<string, number>();
  for (let i = 1; i < ordered.length; i++) {
    const week = weekStartOf(ordered[i][0]);
    gains.set(week, (gains.get(week) ?? 0) + ordered[i][1] - ordered[i - 1][1]);
  }
  let best: { weekStart: string; levels: number } | null = null;
  for (const [weekStart, levels] of gains) {
    if (levels > (best?.levels ?? 0)) best = { weekStart, levels };
  }
  return best;
}
