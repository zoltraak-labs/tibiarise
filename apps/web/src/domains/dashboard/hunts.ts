import { addDays } from "@tibiarise/shared";

export type DashboardHunt = {
  name: string;
  day: string;
  xp: number | null;
  minutes: number | null;
  profit: number;
};

export type PlaceLabel = "bestXp" | "bestProfit" | "balance" | "weakest";

export type Place = {
  name: string;
  xpPerHour: number | null;
  profitPerHour: number;
  sessions: number;
  label: PlaceLabel | null;
};

export const PLACE_MIN_HUNTS = 3;
const LABEL_MIN_SESSIONS = 2;
const PLACE_LIMIT = 4;

/** "Banuta " and "bánuta" are one place. */
export function placeKey(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export const recentHunts = <T extends { day: string }>(
  hunts: readonly T[],
  today: string,
  days = 30,
) => {
  const from = addDays(today, 1 - days);
  return hunts.filter((hunt) => hunt.day >= from && hunt.day <= today);
};

const timed = (hunt: DashboardHunt) => (hunt.minutes ?? 0) > 0;

/** XP and profit per hour over a set of hunts, weighted by their time. */
export function rates(hunts: readonly DashboardHunt[]) {
  let minutes = 0;
  let profit = 0;
  let xp = 0;
  let xpMinutes = 0;
  for (const hunt of hunts) {
    if (!timed(hunt)) continue;
    minutes += hunt.minutes as number;
    profit += hunt.profit;
    if (hunt.xp !== null && hunt.xp > 0) {
      xp += hunt.xp;
      xpMinutes += hunt.minutes as number;
    }
  }
  return {
    minutes,
    xpPerHour: xpMinutes ? (xp * 60) / xpMinutes : null,
    profitPerHour: minutes ? (profit * 60) / minutes : null,
  };
}

/** Places by XP/h. Hunts without a name or a duration say nothing about one. */
export function rankPlaces(hunts: readonly DashboardHunt[]): Place[] {
  const groups = new Map<string, DashboardHunt[]>();
  for (const hunt of hunts) {
    const key = placeKey(hunt.name);
    if (!key || !timed(hunt)) continue;
    const group = groups.get(key);
    if (group) group.push(hunt);
    else groups.set(key, [hunt]);
  }
  const places = [...groups.values()].map((group): Place => {
    const { xpPerHour, profitPerHour } = rates(group);
    const newest = group.reduce((a, b) => (b.day > a.day ? b : a));
    return {
      name: newest.name.trim(),
      xpPerHour,
      profitPerHour: profitPerHour ?? 0,
      sessions: group.length,
      label: null,
    };
  });
  places.sort((a, b) => (b.xpPerHour ?? 0) - (a.xpPerHour ?? 0));
  label(places);
  return places.slice(0, PLACE_LIMIT);
}

function label(places: Place[]) {
  const known = places.filter((p) => p.sessions >= LABEL_MIN_SESSIONS);
  const top = (score: (p: Place) => number) =>
    known
      .filter((p) => p.label === null && score(p) > 0)
      .sort((a, b) => score(b) - score(a))[0];
  const maxXp = Math.max(0, ...known.map((p) => p.xpPerHour ?? 0));
  const maxProfit = Math.max(0, ...known.map((p) => p.profitPerHour));

  const bestXp = top((p) => p.xpPerHour ?? 0);
  if (bestXp) bestXp.label = "bestXp";
  const bestProfit = top((p) => p.profitPerHour);
  if (bestProfit) bestProfit.label = "bestProfit";
  if (maxXp > 0 && maxProfit > 0) {
    const balance = top(
      (p) =>
        (p.xpPerHour ?? 0) / maxXp + Math.max(0, p.profitPerHour) / maxProfit,
    );
    if (balance) balance.label = "balance";
  }
  const last = known[known.length - 1];
  if (known.length >= 3 && last && last.label === null) last.label = "weakest";
}

export type HuntRecord = { value: number; name: string; day: string };

export function huntRecords(hunts: readonly DashboardHunt[]) {
  const best = (score: (hunt: DashboardHunt) => number | null) =>
    hunts.reduce<HuntRecord | null>((record, hunt) => {
      const value = score(hunt);
      return value !== null && value > (record?.value ?? 0)
        ? { value, name: hunt.name, day: hunt.day }
        : record;
    }, null);
  return {
    xpPerHour: best((h) =>
      timed(h) && h.xp !== null ? (h.xp * 60) / (h.minutes as number) : null,
    ),
    profit: best((h) => h.profit),
    minutes: best((h) => h.minutes),
  };
}

export type SelfMetric = {
  key: "xpPerHour" | "profitPerHour" | "minutes" | "hunts" | "levels";
  value: number | null;
  /** Against the 30-day average, as a fraction. Null without a base. */
  change: number | null;
};

const change = (value: number | null, average: number | null) =>
  value === null || average === null || average <= 0
    ? null
    : (value - average) / average;

/** This week (Sunday to today) against the character's own 30 days. */
export function selfComparison(input: {
  hunts: readonly DashboardHunt[];
  today: string;
  weekStart: string;
  levels: { week: number | null; month: number | null; monthDays: number };
}): SelfMetric[] {
  const month = recentHunts(input.hunts, input.today);
  const week = month.filter((hunt) => hunt.day >= input.weekStart);
  // Under three hunts a 30-day average is just those hunts.
  const enough = month.length >= PLACE_MIN_HUNTS;
  const weeks = 30 / 7;
  const now = rates(week);
  const usual = rates(month);
  const levelsPerWeek =
    input.levels.month === null || input.levels.monthDays < 14
      ? null
      : input.levels.month / (input.levels.monthDays / 7);

  const metric = (
    key: SelfMetric["key"],
    value: number | null,
    average: number | null,
  ): SelfMetric => ({
    key,
    value,
    change: enough ? change(value, average) : null,
  });
  return [
    metric("xpPerHour", now.xpPerHour, usual.xpPerHour),
    metric("profitPerHour", now.profitPerHour, usual.profitPerHour),
    metric("minutes", now.minutes, usual.minutes / weeks),
    metric("hunts", week.length, month.length / weeks),
    {
      key: "levels",
      value: input.levels.week,
      change: change(input.levels.week, levelsPerWeek),
    },
  ];
}
