import type { CharacterData } from "@/models/character-data.model";

const WINDOW_DAYS = 30;
/** With fewer closed days the character is new to the site, not inactive. */
const MIN_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

type InactivityInput = Pick<
  CharacterData,
  "experienceTable" | "currentCycle" | "lastActive"
>;

/** No XP in any of the last 30 closed days, nor in the open cycle. */
export function isInactive({
  experienceTable,
  currentCycle,
}: Pick<InactivityInput, "experienceTable" | "currentCycle">): boolean {
  const days = experienceTable.slice(0, WINDOW_DAYS);
  return (
    days.length >= MIN_DAYS &&
    days.every((day) => day.experience <= 0) &&
    (currentCycle?.experience ?? 0) <= 0
  );
}

/**
 * Days without XP up to the newest closed day. Without a known active day,
 * only what the table shows can be claimed.
 */
export function daysWithoutXp({
  experienceTable,
  lastActive,
}: Pick<InactivityInput, "experienceTable" | "lastActive">): number {
  const newest = experienceTable[0]?.day;
  if (!newest) return 0;
  const since =
    lastActive?.to ?? experienceTable[experienceTable.length - 1].day;
  const days = Math.round((Date.parse(newest) - Date.parse(since)) / DAY_MS);
  return lastActive ? days : days + 1;
}
