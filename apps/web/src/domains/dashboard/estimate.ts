import { levelExperience } from "@tibiarise/shared";

export const levelXp = (level: number) => Math.round(levelExperience(level));

export type EstimateHunt = {
  /** Calendar day of the hunt, YYYY-MM-DD. */
  day: string;
  xp: number | null;
  savedAt: Date;
};

export type LevelReading = { level: number; observedAt: Date };

export type XpEstimate = {
  xp: number;
  /** Set when the owner's own number is the starting point. */
  exactAt: Date | null;
};

/** When the current level was first seen, in the run of readings that ends now. */
export function levelSince(
  level: number,
  readings: readonly LevelReading[],
): Date | null {
  const newestFirst = [...readings].sort(
    (a, b) => b.observedAt.getTime() - a.observedAt.getTime(),
  );
  let since: Date | null = null;
  for (const reading of newestFirst) {
    if (reading.level !== level) break;
    since = reading.observedAt;
  }
  return since;
}

export function fitsLevel(xp: number, level: number) {
  return xp >= levelXp(level) && xp < levelXp(level + 1);
}

/**
 * XP of a character outside the highscores: the minimum of the confirmed level
 * (or the owner's number, when it fits that level) plus the hunts since, kept
 * below the next level. Never stored: it must not reach a ranking.
 */
export function estimateXp(input: {
  level: number;
  since: Date | null;
  exact: { xp: number; at: Date } | null;
  hunts: readonly EstimateHunt[];
}): XpEstimate {
  const { level, since, hunts } = input;
  const exact =
    input.exact && fitsLevel(input.exact.xp, level) ? input.exact : null;
  const from = (exact?.at ?? since)?.toISOString().slice(0, 10);
  let xp = exact?.xp ?? levelXp(level);
  for (const hunt of hunts) {
    if (hunt.xp === null || hunt.xp <= 0) continue;
    if (!from || hunt.day < from) continue;
    // A hunt saved before the number was typed is already inside it.
    if (exact && hunt.savedAt <= exact.at) continue;
    xp += hunt.xp;
  }
  return {
    xp: Math.min(xp, levelXp(level + 1) - 1),
    exactAt: exact?.at ?? null,
  };
}
