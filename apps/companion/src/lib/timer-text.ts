/** Timers as the player writes and reads them. Pure, tested on its own. */

const DAY = 24 * 60 * 60;

export type TimerText = { name: string; seconds: number };

const CLOCK = /(?:^|\s)(\d+):([0-5]\d)(?::([0-5]\d))?$/;
const UNITS =
  /(?:^|\s)(?=\d)(?:(\d+)\s*h(?:r|rs|oras?)?)?\s*(?:(\d+)\s*m(?:in|inutos?)?)?\s*(?:(\d+)\s*s(?:eg|egundos?)?)?$/i;
const PLAIN = /(?:^|\s)(\d+)$/;

/**
 * "Utito Tempo 10s", "Life Ring 20min", "Boss 1h30" or "Prey 1:30": a name
 * and, at the end, a time. A number on its own is seconds. Null without a
 * time, or outside 1 second to 24 hours.
 */
export function parseTimer(text: string): TimerText | null {
  const clean = text
    .trim()
    .replace(/(\d+)\s*h\s*(\d+)$/i, "$1h $2m")
    .replace(/(\d+)\s*m\s*(\d+)$/i, "$1m $2s");
  const n = (value: string | undefined) => Number(value ?? 0);
  let seconds = 0;
  let found = clean.match(CLOCK);
  if (found) {
    seconds = found[3]
      ? n(found[1]) * 3600 + n(found[2]) * 60 + n(found[3])
      : n(found[1]) * 60 + n(found[2]);
  } else {
    found = clean.match(UNITS);
    if (found) {
      seconds = n(found[1]) * 3600 + n(found[2]) * 60 + n(found[3]);
    } else {
      found = clean.match(PLAIN);
      seconds = n(found?.[1]);
    }
  }
  if (!found || seconds < 1 || seconds > DAY) return null;
  return { name: clean.slice(0, found.index).trim().slice(0, 40), seconds };
}

/** "10s", "1min 30s", "7min 30s" or "20h". */
export function durationText(seconds: number): string {
  const parts = [
    [Math.floor(seconds / 3600), "h"],
    [Math.floor((seconds % 3600) / 60), "min"],
    [seconds % 60, "s"],
  ] as const;
  return parts
    .filter(([value]) => value > 0)
    .map(([value, unit]) => `${value}${unit}`)
    .join(" ");
}

/** What is left: "9,4" in the last ten seconds, then "1:05" or "2:00:00". */
export function countdownText(ms: number): string {
  if (ms > 0 && ms < 10_000)
    return (Math.ceil(ms / 100) / 10).toFixed(1).replace(".", ",");
  const total = Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}
