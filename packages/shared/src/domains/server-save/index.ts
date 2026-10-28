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
 */

export const SERVER_SAVE_TIME_ZONE = "Europe/Berlin";
export const SERVER_SAVE_HOUR = 10;

const DAY_MS = 24 * 60 * 60 * 1000;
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

/** Berlin date of the latest server save at or before `at`. */
export function lastServerSaveDay(at: Date): string {
  const local = zonedParts(at.getTime());
  const today = formatDay(local.year, local.month, local.day);
  return local.hour < SERVER_SAVE_HOUR ? addDays(today, -1) : today;
}

/** The first server save strictly after `now`. */
export function nextServerSave(now: Date = new Date()): Date {
  return serverSaveAt(addDays(lastServerSaveDay(now), 1));
}

/** Snapshot key for experience observed at `observedAt`. */
export function snapshotDateKey(observedAt: Date): string {
  return addDays(lastServerSaveDay(observedAt), 1);
}

/** Key of the newest cycle that has already closed at `now`. */
export function closedSnapshotDateKey(now: Date = new Date()): string {
  return lastServerSaveDay(now);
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
