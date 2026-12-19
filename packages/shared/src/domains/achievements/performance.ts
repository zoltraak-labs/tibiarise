import {
  ASCENSAO_WINDOW_DAYS,
  ELITE_WINDOW,
  HARDCORE_OUTLIER_FACTOR,
  OUTLIER_MIN_XP_DAYS,
  OUTLIER_WINDOW_DAYS,
  PREDADOR_HARDCORE_TOP_DAYS,
  type PvpFamily,
} from "./constants";

export interface DayXp {
  /** YYYY-MM-DD, one per server save. */
  date: string;
  xp: number;
  /** World the day was played in; empty means unknown. */
  world?: string;
}

export interface OutlierDay extends DayXp {
  outlier: boolean;
  /** XP above which a day is out of the curve, for the trailing window. */
  limit: number | null;
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Marks server saves above `factor` × the median XP of the character's own
 * days with XP in the 30 server saves up to that day. Fewer than 7 days with
 * XP in the window marks nothing. Days come in any order; the result is
 * oldest first.
 */
export function flagOutlierDays(
  days: DayXp[],
  factor = HARDCORE_OUTLIER_FACTOR,
): OutlierDay[] {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((day, index) => {
    const window = sorted.slice(
      Math.max(0, index - OUTLIER_WINDOW_DAYS + 1),
      index + 1,
    );
    const withXp = window.filter((d) => d.xp > 0).map((d) => d.xp);
    if (withXp.length < OUTLIER_MIN_XP_DAYS) {
      return { ...day, outlier: false, limit: null };
    }
    const limit = median(withXp) * factor;
    return { ...day, outlier: day.xp > limit, limit };
  });
}

/** Days that count for performance: same PvP family as the current world. */
export function daysForPerformance(
  days: DayXp[],
  family: PvpFamily,
  familyOfWorld: (world: string) => PvpFamily,
): DayXp[] {
  return days.filter(
    (day) => !day.world || familyOfWorld(day.world) === family,
  );
}

function shiftDate(date: string, offset: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export interface Mark {
  value: number;
  /** Day the best mark ended (YYYY-MM-DD). */
  at: string | null;
}

/** Predador: best server save; the mean of the best three on hardcore. */
export function predadorMark(days: DayXp[], family: PvpFamily): Mark {
  const counted = (family === "hardcore" ? withoutOutliers(days) : days).filter(
    (day) => day.xp > 0,
  );
  if (counted.length === 0) return { value: 0, at: null };
  const sorted = [...counted].sort((a, b) => b.xp - a.xp);
  if (family !== "hardcore") return { value: sorted[0].xp, at: sorted[0].date };
  const top = sorted.slice(0, PREDADOR_HARDCORE_TOP_DAYS);
  const mean = top.reduce((sum, day) => sum + day.xp, 0) / top.length;
  return { value: mean, at: sorted[0].date };
}

/** Ascensão: best XP total over seven consecutive server saves. */
export function ascensaoMark(days: DayXp[], family: PvpFamily): Mark {
  const counted = family === "hardcore" ? withoutOutliers(days) : days;
  const byDate = new Map<string, number>();
  for (const day of counted) {
    byDate.set(day.date, (byDate.get(day.date) ?? 0) + Math.max(day.xp, 0));
  }
  let best: Mark = { value: 0, at: null };
  for (const end of byDate.keys()) {
    let sum = 0;
    for (let i = 0; i < ASCENSAO_WINDOW_DAYS; i++) {
      sum += byDate.get(shiftDate(end, -i)) ?? 0;
    }
    if (sum > best.value) best = { value: sum, at: end };
  }
  return best;
}

function withoutOutliers(days: DayXp[]): DayXp[] {
  return flagOutlierDays(days).filter((day) => !day.outlier);
}

export interface Hunt {
  /** ISO date or timestamp; used for ordering only. */
  date: string;
  xp: number;
  minutes: number;
}

function xpPerHour(hunt: Hunt): number {
  return hunt.minutes > 0 ? hunt.xp / (hunt.minutes / 60) : 0;
}

/**
 * Average XP/h of a window of hunts. On hardcore, a hunt above 3× the median
 * XP/h leaves the average. The median is the character's own: it comes from
 * `history` (the hunts up to the end of the window, at most
 * OUTLIER_WINDOW_DAYS of them), not from the window itself, so ten bought
 * sessions in a row cannot lift their own limit. Without enough history
 * (fewer than OUTLIER_MIN_XP_DAYS hunts) it falls back to the window.
 */
export function eliteAverage(
  hunts: Hunt[],
  family: PvpFamily,
  history: Hunt[] = hunts,
): number {
  const rates = hunts.map(xpPerHour);
  if (rates.length === 0) return 0;
  let counted = rates;
  if (family === "hardcore") {
    const reference =
      history.length >= OUTLIER_MIN_XP_DAYS ? history.map(xpPerHour) : rates;
    const limit = median(reference) * HARDCORE_OUTLIER_FACTOR;
    counted = rates.filter((rate) => rate <= limit);
  }
  return counted.reduce((sum, rate) => sum + rate, 0) / (counted.length || 1);
}

/** Usable hunts: XP recorded and a duration. */
export function huntsWithXp(hunts: Hunt[]): Hunt[] {
  return hunts.filter((hunt) => hunt.xp > 0 && hunt.minutes > 0);
}

/** The latest OUTLIER_WINDOW_DAYS hunts ending before `end`. */
function historyUntil(sorted: Hunt[], end: number): Hunt[] {
  return sorted.slice(Math.max(0, end - OUTLIER_WINDOW_DAYS), end);
}

/**
 * Elite: average of the 10 latest hunts is the current value, the best
 * average of 10 consecutive hunts is the best mark. Null until 10 hunts.
 */
export function eliteMark(
  hunts: Hunt[],
  family: PvpFamily,
): { current: number; best: Mark } | null {
  const usable = huntsWithXp(hunts).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  if (usable.length < ELITE_WINDOW) return null;
  let best: Mark = { value: 0, at: null };
  for (let i = 0; i + ELITE_WINDOW <= usable.length; i++) {
    const window = usable.slice(i, i + ELITE_WINDOW);
    const value = eliteAverage(
      window,
      family,
      historyUntil(usable, i + ELITE_WINDOW),
    );
    if (value > best.value)
      best = { value, at: window[window.length - 1].date };
  }
  const current = eliteAverage(
    usable.slice(-ELITE_WINDOW),
    family,
    historyUntil(usable, usable.length),
  );
  return { current, best };
}

/** Longest run of consecutive calendar days with XP. */
export function bestStreakOf(daysWithXp: string[]): number {
  const unique = [...new Set(daysWithXp)].sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of unique) {
    run = previous && shiftDate(previous, 1) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}

export interface PerformanceMetrics {
  predador: Mark;
  ascensao: Mark;
  /** Null until the character has 10 hunts with XP. */
  elite: { current: number; best: Mark } | null;
  huntsWithXp: number;
}

/**
 * Performance marks of a character. Only days played in the current PvP
 * family count; earlier days stay in the collection achievements.
 */
export function performanceMetrics(input: {
  days: DayXp[];
  hunts: Hunt[];
  family: PvpFamily;
  familyOfWorld: (world: string) => PvpFamily;
}): PerformanceMetrics {
  const counted = daysForPerformance(
    input.days,
    input.family,
    input.familyOfWorld,
  );
  return {
    predador: predadorMark(counted, input.family),
    ascensao: ascensaoMark(counted, input.family),
    elite: eliteMark(input.hunts, input.family),
    huntsWithXp: huntsWithXp(input.hunts).length,
  };
}
