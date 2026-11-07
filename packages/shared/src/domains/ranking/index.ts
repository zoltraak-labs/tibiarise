import { addDays, serverSaveAt } from "../server-save";

/**
 * World ranking periods. The values are the strings the site's URLs and the
 * `WorldRanking.period` column use.
 */
export const RANKING_PERIODS = ["daily", "weekly", "monthly"] as const;
export type RankingPeriod = (typeof RANKING_PERIODS)[number];

export function isRankingPeriod(value: string): value is RankingPeriod {
  return RANKING_PERIODS.includes(value as RankingPeriod);
}

/**
 * Snapshot keys a period covers: (fromKey, toKey]. Each key is one closed
 * server-save cycle, so "daily" is exactly one cycle and "weekly" seven.
 */
export function rankingKeys(period: RankingPeriod, toKey: string) {
  let fromKey = addDays(toKey, -1);
  if (period === "weekly") fromKey = addDays(toKey, -7);
  if (period === "monthly") {
    const date = new Date(`${toKey}T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() - 1);
    fromKey = date.toISOString().slice(0, 10);
  }
  return { fromKey, toKey };
}

/**
 * The window as instants, for display: from the server save that opened the
 * first cycle to the one that closed the last.
 */
export function rankingWindow(period: RankingPeriod, toKey: string) {
  const { fromKey } = rankingKeys(period, toKey);
  return { startDate: serverSaveAt(fromKey), endDate: serverSaveAt(toKey) };
}

/**
 * A daily ranking only counts gains measured over exactly one cycle. A row
 * that spans a gap would put several days of hunting into one.
 */
export function rankingMaxSpan(period: RankingPeriod): number {
  return period === "daily" ? 1 : 366;
}
