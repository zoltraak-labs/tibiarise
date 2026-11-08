/** Days of closed server-save cycles the meta description summarizes. */
export const META_WINDOW_DAYS = 30;

export interface CharacterMetaStats {
  /** XP gained over the window, closed cycles only. */
  recentXp: number;
  /** Cycles the window actually covers (fewer for new characters). */
  recentDays: number;
  /** Best single day ever, when known. */
  bestDayXp: number | null;
}

/**
 * Figures only TibiaRise has (recent XP and best day), so the search snippet
 * of a character page says something tibia.com and fansites don't.
 * `experienceTable` is newest first and holds closed cycles only.
 */
export function characterMetaStats(
  experienceTable: ReadonlyArray<{ experience: number }>,
  bestDayEver: { xp: number } | null,
): CharacterMetaStats {
  const window = experienceTable.slice(0, META_WINDOW_DAYS);
  return {
    recentXp: window.reduce((sum, day) => sum + Math.max(0, day.experience), 0),
    recentDays: window.length,
    bestDayXp: bestDayEver && bestDayEver.xp > 0 ? bestDayEver.xp : null,
  };
}

/** Whether there is enough real activity to lead the snippet with it. */
export function hasActivityForMeta(stats: CharacterMetaStats): boolean {
  return stats.recentXp > 0 && stats.recentDays > 0;
}
