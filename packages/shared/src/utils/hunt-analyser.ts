/**
 * Reads a whole number printed with thousand separators. Tibia prints
 * `1,234,567`, but pasted text sometimes uses `.` grouping (`1.234.567`), which
 * parseFloat would silently read as 1.234. Returns null for anything else.
 */
export function parseGroupedInteger(value: string): number | null {
  const text = value.trim();
  const grouped = /^-?\d{1,3}(?:([.,])\d{3})?(?:\1\d{3})*$/.test(text);
  if (!grouped && !/^-?\d+$/.test(text)) return null;
  const parsed = Number(text.replace(/[.,]/g, ""));
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * "XP Gain: 1,234,567" from the Hunt Analyser header. "Raw XP Gain" (before
 * bonuses) is a different line and is ignored.
 */
export function extractXpGain(sessionData: string): number | null {
  const match = sessionData.match(/(?<!Raw )XP Gain: ([\d.,]+)/);
  return match ? parseGroupedInteger(match[1]) : null;
}

export function extractSessionData(sessionData: string): {
  /** Calendar day of the hunt as printed, `YYYY-MM-DD`. */
  date: string;
  grossProfit: string;
  duration: number;
  /** XP of the player who logged the session; null when the log has none. */
  xpGained: number | null;
  /** A Party Hunt Analyser log; its balance was split evenly per player. */
  party: boolean;
} | null {
  try {
    const dateMatch = sessionData.match(/From (\d{4})-(\d{2})-(\d{2})/);
    const balanceMatch = sessionData.match(/Balance: (-?[\d.,]+)/);
    const durationMatch = sessionData.match(/Session: (\d{1,2}):(\d{2})/);

    if (dateMatch && balanceMatch && durationMatch) {
      // The log's date is a calendar day in the player's own clock. Parsing
      // it with new Date("YYYY-MM-DD") makes it UTC midnight, which is the
      // previous evening in Brazil, so it stays a plain date string.
      const [, year, month, day] = dateMatch;
      const calendarCheck = new Date(
        Date.UTC(Number(year), Number(month) - 1, Number(day)),
      );
      const validDate =
        calendarCheck.getUTCFullYear() === Number(year) &&
        calendarCheck.getUTCMonth() === Number(month) - 1 &&
        calendarCheck.getUTCDate() === Number(day);

      let grossProfit = parseGroupedInteger(balanceMatch[1]);
      const huntDuration =
        Number(durationMatch[1]) * 60 + Number(durationMatch[2]);

      if (!validDate || grossProfit === null || Number.isNaN(huntDuration)) {
        console.error(
          "Falha ao analisar a data, o grossProfit ou a duração da hunt.",
        );
        return null;
      }

      // A party log has one block per player: a line with the name (any
      // characters, Tibia allows apostrophes, hyphens and more) followed by
      // its own "Loot:" line. Header lines all contain a colon.
      const playerRegex = /\n[ \t]*([^\n:]+?)[ \t]*\r?\n[ \t]*Loot:/g;
      const playerMatches = [...sessionData.matchAll(playerRegex)];

      const isPartyHunt = playerMatches.length > 0;

      if (isPartyHunt) {
        // The party balance is split evenly; gold has no fractions.
        grossProfit = Math.round(grossProfit / playerMatches.length);
      }

      return {
        date: `${year}-${month}-${day}`,
        duration: huntDuration,
        xpGained: extractXpGain(sessionData),
        grossProfit: String(grossProfit),
        party: isPartyHunt,
      };
    } else {
      console.error(
        "Não foi possível encontrar a data ou o balanço nos dados da sessão fornecidos.",
      );
      return null;
    }
  } catch (error) {
    console.error("Ocorreu um erro durante a extração de dados:", error);
    return null;
  }
}
