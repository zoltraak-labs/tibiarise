import { parseSessionData } from "@/services/loot-split/parse-players-data";

export interface HuntSessionSummary {
  loot: number;
  supplies: number;
  balance: number;
  /** Hunt length in minutes, when the log carries a "Session: hh:mm" line. */
  durationMinutes?: number;
  /** Hunt name, for logs that include a "Hunt Session:" header. */
  huntName?: string;
}

const sum = (values: number[]) =>
  values.reduce((total, value) => total + value, 0);

/**
 * The one reading of a Party Hunt Analyzer log. The dashboard uses it for the
 * preview and the server uses it to store the session totals, so what is
 * saved never depends on numbers the browser computed. Returns null when the
 * text is not a session log.
 */
export function summarizeHuntSession(raw: string): HuntSessionSummary | null {
  const parsed = parseSessionData(raw);
  if (typeof parsed === "string") return null;

  // Per-player lines are what the loot split works with, so the totals follow
  // them. A log without player blocks falls back to the header totals.
  const players = parsed.players;
  const loot = players.length
    ? sum(players.map((player) => player.loot))
    : parsed.totalLoot;
  const supplies = players.length
    ? sum(players.map((player) => player.supplies))
    : parsed.totalSupplies;
  const balance = players.length
    ? sum(players.map((player) => player.balance))
    : parsed.totalBalance;

  const durationMatch = parsed.duration.match(/^(\d+):(\d{2})/);
  const durationMinutes = durationMatch
    ? Number(durationMatch[1]) * 60 + Number(durationMatch[2])
    : undefined;

  const huntName = raw
    .match(/Session data:.*?Hunt Session:\s*(.+)/i)?.[1]
    ?.trim();

  const totals = [loot, supplies, balance];
  if (!totals.every(Number.isSafeInteger)) return null;

  return {
    loot,
    supplies,
    balance,
    ...(durationMinutes !== undefined ? { durationMinutes } : {}),
    ...(huntName ? { huntName } : {}),
  };
}
