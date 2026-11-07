/**
 * Single definition of when a character page is worth indexing: at least
 * MIN_INDEXABLE_SNAPSHOTS snapshots (DailyExperience rows) whose `dateKey` is
 * within the last INDEXABLE_RECENCY_DAYS days. The page metadata
 * (`indexEligible`) and the character sitemap SQL both use it, so a URL is
 * never listed in the sitemap while carrying `noindex`.
 */
export const MIN_INDEXABLE_SNAPSHOTS = 7;
export const INDEXABLE_RECENCY_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

/** First `dateKey` (YYYY-MM-DD) that still counts as recent. */
export function indexableCutoffDateKey(now: Date = new Date()): string {
  return new Date(now.getTime() - INDEXABLE_RECENCY_DAYS * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** `recentSnapshotCount` is the number of snapshots since the cutoff. */
export function isCharacterIndexable(recentSnapshotCount: number): boolean {
  return recentSnapshotCount >= MIN_INDEXABLE_SNAPSHOTS;
}
