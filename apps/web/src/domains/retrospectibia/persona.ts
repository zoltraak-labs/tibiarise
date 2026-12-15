/**
 * The closing card gives the year a name. Every type is a plain rule over the
 * same numbers the story shows, and `value` is the number that earned it, so
 * the card can say why. Rules run from the rarest to the most common.
 */

export type PersonaType =
  | "boss_hunter"
  | "party_player"
  | "relentless"
  | "explosive"
  | "weekend"
  | "climber"
  | "steady";

export interface Persona {
  type: PersonaType;
  value: number;
}

export interface PersonaInput {
  /** Days of the window the records cover. */
  recordedDays: number;
  activeDays: number;
  bestDayTimes: number | null;
  /** Share (0–1) of the XP earned on Saturdays and Sundays. */
  weekendShare: number;
  levelsFrom: number;
  levelsGained: number;
  bosses: number;
  /**
   * Public party hunts only: the persona is also drawn on the public image,
   * so it must be the same for the owner and for everyone else.
   */
  partyHunts: number;
}

/** Fewer recorded days than this say little about how someone plays. */
const MIN_DAYS = 14;

export function pickPersona(input: PersonaInput): Persona | null {
  if (input.bosses >= 50) return { type: "boss_hunter", value: input.bosses };
  if (input.partyHunts >= 20) {
    return { type: "party_player", value: input.partyHunts };
  }
  if (input.recordedDays < MIN_DAYS || input.activeDays === 0) return null;

  const activeShare = input.activeDays / input.recordedDays;
  if (activeShare >= 0.85 && input.recordedDays >= 60) {
    return { type: "relentless", value: Math.round(activeShare * 100) };
  }
  if (input.bestDayTimes !== null && input.bestDayTimes >= 8) {
    return { type: "explosive", value: Math.round(input.bestDayTimes) };
  }
  // Two days of seven are 29% of the week; 45% is a clear habit.
  if (input.weekendShare >= 0.45) {
    return { type: "weekend", value: Math.round(input.weekendShare * 100) };
  }
  if (input.levelsGained > 0 && input.levelsGained / input.levelsFrom >= 0.25) {
    return { type: "climber", value: input.levelsGained };
  }
  return { type: "steady", value: input.activeDays };
}

/** Share of the XP that landed on a Saturday or a Sunday. */
export function weekendShareOf(rows: { day: string; gain: number }[]): number {
  let weekend = 0;
  let total = 0;
  for (const row of rows) {
    const weekday = new Date(`${row.day}T00:00:00Z`).getUTCDay();
    total += row.gain;
    if (weekday === 0 || weekday === 6) weekend += row.gain;
  }
  return total > 0 ? weekend / total : 0;
}
