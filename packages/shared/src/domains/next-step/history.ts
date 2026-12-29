import { median } from "../achievements";
import { addDays } from "../server-save";

export interface NextStepHunt {
  /** Played day (YYYY-MM-DD), not the closing snapshot key. */
  day: string;
  xp: number | null;
  minutes: number | null;
}

export interface NextStepDay {
  /** One signed gain per played day, including today's partial gain. */
  day: string;
  xp: number;
  estimated?: boolean;
}

export function huntingHabits(hunts: readonly NextStepHunt[], today: string) {
  const from = addDays(today, -29);
  const rates: number[] = [];
  const minutesByDay = new Map<string, number>();
  for (const { day, xp, minutes } of hunts) {
    if (
      day < from ||
      day > today ||
      xp === null ||
      minutes === null ||
      !Number.isFinite(xp) ||
      !Number.isFinite(minutes) ||
      xp <= 0 ||
      minutes <= 0
    )
      continue;
    rates.push(xp / minutes);
    minutesByDay.set(day, (minutesByDay.get(day) ?? 0) + minutes);
  }
  if (rates.length < 3) return null;
  // Medians limit the influence of one exceptional hunt. Sum sessions
  // before measuring a typical hunting day, excluding days off.
  return {
    xpPerMinute: median(rates),
    dailyMinutes: median([...minutesByDay.values()]),
  };
}

/** Unlike the closed comparison, the suggestion targets the week still
 * playable before the next save, including Sunday immediately after save. */
export function weekChallenge(days: readonly NextStepDay[], today: string) {
  const first = addDays(today, -29);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const sunday = addDays(today, -weekday);
  const gains = new Map(days.map((d) => [d.day, d]));
  const sum = (start: string, length: number) => {
    let xp = 0;
    let estimated = false;
    for (let offset = 0; offset < length; offset++) {
      const day = gains.get(addDays(start, offset));
      // Missing observations are not zero, and losses never create a record.
      if (!day || !Number.isFinite(day.xp) || day.xp < 0) return null;
      xp += day.xp;
      estimated ||= day.estimated === true;
    }
    return { xp, estimated };
  };
  const current = sum(sunday, weekday + 1);
  if (!current) return null;
  let record = 0;
  let estimated = current.estimated;
  for (
    let start = addDays(sunday, -7);
    start >= first;
    start = addDays(start, -7)
  ) {
    const week = sum(start, 7);
    if (!week || week.xp <= record) continue;
    record = week.xp;
    estimated = current.estimated || week.estimated;
  }
  if (record === 0 || current.xp > record) return null;
  return {
    weekStart: sunday,
    recordXp: record,
    weeklyXp: current.xp,
    xpMissing: record + 1 - current.xp,
    estimated,
  };
}
