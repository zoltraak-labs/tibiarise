/**
 * Retrospectibia covers the calendar window 1 Jan 2026 through 15 Dec 2026,
 * inclusive. Experience uses the hunting day of a server-save snapshot
 * (`playedDay`): the row whose snapshot key is 2026-01-02 is 1 January.
 * Hunts, profit, events and badges use the UTC calendar day of the stored
 * instant, which is how those timestamps are written.
 */

export const RETROSPECTIBIA_FROM = "2026-01-01";
export const RETROSPECTIBIA_TO = "2026-12-15";

export const RETROSPECTIBIA_FROM_INSTANT = new Date("2026-01-01T00:00:00.000Z");
export const RETROSPECTIBIA_TO_INSTANT = new Date("2026-12-15T23:59:59.999Z");

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** UTC calendar day of an ISO instant, or the day itself when it already is one. */
export function instantDay(value: string): string {
  if (DAY.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function inRetrospective(day: string): boolean {
  return day >= RETROSPECTIBIA_FROM && day <= RETROSPECTIBIA_TO;
}
