import { vocationKey } from "@/app/api/og/_lib/share-card";
import type { CharacterData } from "@/models/character-data.model";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";
import type { BadgeTier } from "@/utils/calculate-badges";

export type VocationKey = "knight" | "paladin" | "sorcerer" | "druid" | "monk";

/** Everything the RiseCard, the signature and their images show. */
export interface RiseCardData {
  name: string;
  vocation: string;
  vocationKey: VocationKey | null;
  world: string;
  level: number;
  /** Progress to the next level, 0–100. */
  percentToNext: number;
  /** Highest achievement tier: the card's foil and rarity. */
  tier: BadgeTier;
  /** Rarity stars, one per tier above none. */
  stars: number;
  /** Owner-uploaded photo, used as the card art when present. */
  avatarUrl: string | null;
  lastDayXp: number | null;
  record: { xp: number; day: string } | null;
  /** Average gain over the last 30 snapshots. */
  average30: number;
  activeDays: number;
  observedDays: number;
  streak: number;
  trackedDays: number;
}

export interface WeeklyRecap {
  /** Hunted days, YYYY-MM-DD, oldest and newest. */
  from: string;
  to: string;
  levelFrom: number;
  levelTo: number;
  levelsGained: number;
  /** Signed: deaths count against the week. */
  xp: number;
  days: Array<{ day: string; xp: number }>;
  best: { day: string; xp: number } | null;
  losses: number;
  activeDays: number;
}

const TIER_ORDER: BadgeTier[] = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The day a snapshot's gain was hunted, YYYY-MM-DD. A snapshot written at a
 * server save closes the day before it, so a run timestamp maps to the UTC
 * date before it. Values that already are a hunted day (a bare YYYY-MM-DD,
 * or an explicit `day`) pass through unchanged.
 */
export function playedDayOf(date: string, day?: string | null): string {
  if (day) return day;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const runDay = Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
  return new Date(runDay - DAY_MS).toISOString().slice(0, 10);
}

type TableEntry = CharacterData["experienceTable"][number] & {
  day?: string;
};

export function buildRiseCard(profile: CharacterData): RiseCardData {
  const payload = buildOverlayPayload(profile);
  const last30 = (profile.experienceTable as TableEntry[]).slice(0, 30);
  const total = last30.reduce((sum, entry) => sum + entry.experience, 0);
  const key = vocationKey(profile.character.vocation) as VocationKey | null;

  return {
    name: profile.character.name,
    vocation: profile.character.vocation ?? "",
    vocationKey: key,
    world: profile.character.world,
    level: profile.character.level,
    percentToNext: Math.round(payload.percentToNext),
    tier: payload.frameTier,
    stars: Math.max(0, TIER_ORDER.indexOf(payload.frameTier)),
    avatarUrl: payload.avatarUrl,
    lastDayXp: payload.lastDayXp,
    record: payload.personalRecord
      ? {
          xp: payload.personalRecord.xp,
          day: playedDayOf(payload.personalRecord.date),
        }
      : null,
    average30: last30.length ? Math.round(total / last30.length) : 0,
    activeDays: last30.filter((entry) => entry.experience > 0).length,
    observedDays: last30.length,
    streak: profile.character.streak ?? 0,
    trackedDays: profile.pagination.total,
  };
}

/**
 * The last `size` closed days, oldest first. Level at the start of the week
 * comes from the snapshot before it when the table has one.
 */
export function buildWeeklyRecap(
  profile: CharacterData,
  size = 7,
): WeeklyRecap | null {
  const table = profile.experienceTable as TableEntry[];
  const week = table.slice(0, size);
  if (week.length === 0) return null;

  const days = [...week].reverse().map((entry) => ({
    day: playedDayOf(entry.date, entry.day),
    xp: entry.experience,
    level: entry.level,
  }));
  const before = table[size];
  const levelFrom = before?.level ?? days[0].level;
  const levelTo = days[days.length - 1].level;
  const best = days.reduce<{ day: string; xp: number } | null>(
    (top, entry) =>
      entry.xp > 0 && (!top || entry.xp > top.xp)
        ? { day: entry.day, xp: entry.xp }
        : top,
    null,
  );

  return {
    from: days[0].day,
    to: days[days.length - 1].day,
    levelFrom,
    levelTo,
    levelsGained: Math.max(0, levelTo - levelFrom),
    xp: days.reduce((sum, entry) => sum + entry.xp, 0),
    days: days.map(({ day, xp }) => ({ day, xp })),
    best,
    losses: days.filter((entry) => entry.xp < 0).length,
    activeDays: days.filter((entry) => entry.xp > 0).length,
  };
}

/** Path segment for a character, encoded like the /character/ links. */
export function riseCardSlug(name: string): string {
  return encodeURIComponent(name.trim());
}

/**
 * Character name from a route segment. Image routes also accept a trailing
 * ".png", which forums require before they embed an image URL.
 */
export function nameFromRiseCardSlug(segment: string): string {
  return decodeURIComponent(segment)
    .replace(/\.png$/i, "")
    .trim();
}
