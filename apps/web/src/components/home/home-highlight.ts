import { RETROSPECTIBIA_TO } from "@/domains/retrospectibia/range";

export type HomeHighlight = "retrospectibia" | "eggs" | "companion";

const DAY_MS = 24 * 60 * 60 * 1000;
/** The retrospective is news from December until the end of January. */
const SEASON_BEFORE_DAYS = 31;
const SEASON_AFTER_DAYS = 31;

/**
 * The one promotion the home page shows. Only one at a time, so nothing
 * competes with the search: the retrospective in its season, then the pets
 * when they are on, else the Companion.
 */
export function homeHighlight(now: Date, riselings: boolean): HomeHighlight {
  const yearEnd = new Date(`${RETROSPECTIBIA_TO}T00:00:00Z`).getTime();
  const from = yearEnd - SEASON_BEFORE_DAYS * DAY_MS;
  const to = yearEnd + (SEASON_AFTER_DAYS + 1) * DAY_MS;
  if (now.getTime() >= from && now.getTime() < to) return "retrospectibia";
  return riselings ? "eggs" : "companion";
}
