/**
 * Parses HP string (e.g. "12,500" -> 12500).
 * Non-numeric/empty strings return 0.
 */
export function parseHp(s?: string): number {
  if (!s) {
    return 0;
  }
  const clean = s.replace(/,/g, "").trim();
  const parsed = parseInt(clean, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Parses mod percent string (e.g. "110%" -> 1.1, "0%" -> 0).
 * Missing, undefined, empty, or "?" mods return 1.0 (neutral).
 */
export function parseModPercent(s?: string): number {
  if (!s || s.trim() === "" || s.includes("?")) {
    return 1.0;
  }
  const clean = s.replace(/%/g, "").trim();
  const parsed = parseFloat(clean);
  return Number.isNaN(parsed) ? 1.0 : parsed / 100;
}

/**
 * Parses Tibia hunt log text and extracts killed monsters count.
 * Matches everything between "Killed Monsters:" and "Looted Items:" or EOF.
 * Excludes entries with "session" in their names.
 */
export function parseHuntLog(text: string): { name: string; count: number }[] {
  const sectionMatch = text.match(
    /Killed Monsters:([\s\S]*?)(?:Looted Items:|$)/i,
  );
  if (!sectionMatch) {
    return [];
  }

  const creatures: Record<string, number> = {};
  // match patterns like: 123x some monster
  const matches = sectionMatch[1].matchAll(/(\d+)x\s+([a-zA-Z\s'-]+)/g);

  for (const match of matches) {
    const name = match[2].trim();
    if (!name.toLowerCase().includes("session")) {
      const count = parseInt(match[1], 10);
      creatures[name] =
        (creatures[name] || 0) + (Number.isNaN(count) ? 0 : count);
    }
  }

  return Object.entries(creatures).map(([name, count]) => ({ name, count }));
}
