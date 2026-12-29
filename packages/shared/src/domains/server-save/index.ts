/**
 * Tibia's day boundary. Every world runs server save at 10:00 Europe/Berlin
 * (09:00 UTC in winter, 08:00 UTC in summer). Everything that buckets
 * experience by day goes through this module, so the cron, the rankings and
 * the UI agree on which day a snapshot belongs to.
 *
 * A server-save cycle runs from one server save to the next. Its snapshot
 * key (`DailyExperience.dateKey`) is the Berlin date of the server save that
 * CLOSES it: the row keyed 2026-10-29 holds the total experience last seen
 * before the 2026-10-29 server save, and its gain is what the character made
 * during the cycle that started on 2026-10-28. Players read that as "the
 * 28th", which `playedDay` returns. Rows written by the original cron use the
 * same convention, so history needs no rewrite.
 *
 * Where the boundary really falls: tibia.com refreshes the highscores once an
 * hour, and a character's value only changes on that refresh after it logs
 * out. Server save logs everyone out, so the first refresh after it is the
 * only one that holds every character's experience as of that server save.
 * A player who hunted from 06:00 until server save without logging out shows
 * that whole session only there. That refresh belongs to the cycle the
 * server save closed; the refreshes after it start the new cycle.
 */

export const SERVER_SAVE_TIME_ZONE = "Europe/Berlin";
export const SERVER_SAVE_HOUR = 10;

const DAY_MS = 24 * 60 * 60 * 1000;

/** tibia.com refreshes every highscore category together, once an hour. */
export const HIGHSCORE_REFRESH_MS = 60 * 60 * 1000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const berlinParts = new Intl.DateTimeFormat("en-US", {
  timeZone: SERVER_SAVE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function zonedParts(instant: number) {
  const parts = berlinParts.formatToParts(new Date(instant));
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

function formatDay(year: number, month: number, day: number): string {
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

function parseDay(day: string): number {
  if (!DAY_PATTERN.test(day)) {
    throw new Error(`Invalid day "${day}", expected YYYY-MM-DD`);
  }
  return Date.parse(`${day}T00:00:00Z`);
}

/** Calendar arithmetic on YYYY-MM-DD strings, free of any time zone. */
export function addDays(day: string, days: number): string {
  return new Date(parseDay(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseDay(to) - parseDay(from)) / DAY_MS);
}

/** The instant of the server save on a Berlin calendar day. */
export function serverSaveAt(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  parseDay(day);
  const guess = Date.UTC(year, month - 1, date, SERVER_SAVE_HOUR);
  const shown = zonedParts(guess);
  const offset =
    Date.UTC(
      shown.year,
      shown.month - 1,
      shown.day,
      shown.hour,
      shown.minute,
      shown.second,
    ) - guess;
  return new Date(guess - offset);
}

/** The Berlin wall-clock hour (0-23) at `at`. */
export function berlinHour(at: Date): number {
  return zonedParts(at.getTime()).hour;
}

/** Berlin date of the latest server save at or before `at`. */
export function lastServerSaveDay(at: Date): string {
  const local = zonedParts(at.getTime());
  const today = formatDay(local.year, local.month, local.day);
  return local.hour < SERVER_SAVE_HOUR ? addDays(today, -1) : today;
}

/** Live levels describe the open cycle even in the first hour after save.
 * Unlike highscore refreshes they never belong to the previous cycle. */
export function liveLevelDateKey(observedAt: Date): string {
  return addDays(lastServerSaveDay(observedAt), 1);
}

/** The first server save strictly after `now`. */
export function nextServerSave(now: Date = new Date()): Date {
  return serverSaveAt(liveLevelDateKey(now));
}

/**
 * The highscore refresh at `observedAt` is the first one after a server save,
 * so it carries the closing values of the cycle that server save ended.
 * Refreshes are an hour apart, so exactly one lands in [save, save + 1h).
 */
export function isFinalObservation(observedAt: Date): boolean {
  const save = serverSaveAt(lastServerSaveDay(observedAt)).getTime();
  return observedAt.getTime() - save < HIGHSCORE_REFRESH_MS;
}

/** Snapshot key for highscore data produced at `observedAt`. */
export function snapshotDateKey(observedAt: Date): string {
  const lastSave = lastServerSaveDay(observedAt);
  // The first refresh after a server save still describes the cycle it closed.
  return isFinalObservation(observedAt) ? lastSave : addDays(lastSave, 1);
}

/**
 * Key of the newest cycle whose final values can already be stored at `now`.
 * A cycle closes at server save, but its closing values only exist after the
 * first highscore refresh, up to an hour later.
 */
export function closedSnapshotDateKey(now: Date = new Date()): string {
  return lastServerSaveDay(new Date(now.getTime() - HIGHSCORE_REFRESH_MS));
}

/** The cycle is still open, so its snapshot can still change. */
export function isProvisionalSnapshot(
  dateKey: string,
  now: Date = new Date(),
): boolean {
  return dateKey > closedSnapshotDateKey(now);
}

/** The day players hunted for a snapshot key. */
export function playedDay(dateKey: string): string {
  return addDays(dateKey, -1);
}

/**
 * Key of a row that predates `dateKey`. The original cron stored the UTC
 * date of its run, which follows the same convention for the 03:00 UTC run
 * that wrote almost every legacy row.
 */
export function legacySnapshotDateKey(date: string): string {
  return date.slice(0, 10);
}

/** `dateKey` when present, otherwise the legacy key derived from `date`. */
export function snapshotKeyOf(row: {
  dateKey?: string | null;
  date: string;
}): string {
  return row.dateKey ?? legacySnapshotDateKey(row.date);
}

/** Sunday through Saturday by played day. The opening Sunday save is the
 * baseline, and the following Sunday save closes Saturday. Until Monday's
 * first closed cycle, the complete previous week remains on display. */
export function comparisonWeek(now: Date) {
  const asOfKey = closedSnapshotDateKey(now);
  const lastPlayed = playedDay(asOfKey);
  const weekday = new Date(parseDay(lastPlayed)).getUTCDay();
  const weekStart = addDays(lastPlayed, -weekday);
  // On Sunday the displayed week itself counts toward the eight closed weeks.
  const retainFrom = addDays(weekStart, weekday === 6 ? -49 : -56);
  return { weekStart, asOfKey, retainFrom };
}
