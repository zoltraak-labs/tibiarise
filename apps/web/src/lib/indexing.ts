/**
 * Single definition of when a character page is worth indexing. The page
 * metadata (`indexEligible`) and the character sitemap SQL both use it, so a
 * URL is never listed in the sitemap while carrying `noindex`.
 */
export const MIN_INDEXABLE_SNAPSHOTS = 7;
export const INDEXABLE_RECENCY_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

/** ISO cutoff: snapshots older than this no longer count as recent. */
export function indexableCutoffIso(now: Date = new Date()): string {
  return new Date(
    now.getTime() - INDEXABLE_RECENCY_DAYS * DAY_MS,
  ).toISOString();
}

export function isCharacterIndexable(input: {
  snapshotCount: number;
  /** ISO timestamp of the newest DailyExperience row, if any. */
  latestSnapshotAt: string | null | undefined;
  now?: Date;
}): boolean {
  if (input.snapshotCount < MIN_INDEXABLE_SNAPSHOTS) return false;
  if (!input.latestSnapshotAt) return false;
  return input.latestSnapshotAt >= indexableCutoffIso(input.now);
}
