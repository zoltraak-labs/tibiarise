/**
 * Single definition of when a character page is worth indexing: tracked for
 * at least MIN_INDEXABLE_TRACKED_DAYS server saves (`Character.trackedDays`)
 * and touched by the cron within the last INDEXABLE_RECENCY_DAYS days
 * (`Character.updatedAt`, which moves whenever the achievements job counts a
 * new snapshot). The page metadata (`indexEligible`) and the character sitemap
 * SQL both use it, so a URL is never listed in the sitemap while carrying
 * `noindex`.
 *
 * Both inputs live on the Character row on purpose. Counting DailyExperience
 * rows per character means aggregating millions of rows, which timed out the
 * sitemap (504 after 10s in production on 2026-11-07).
 */
export const MIN_INDEXABLE_TRACKED_DAYS = 7;
export const INDEXABLE_RECENCY_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Oldest `updatedAt` that still counts as recent. */
export function indexableCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - INDEXABLE_RECENCY_DAYS * DAY_MS);
}

export function isCharacterIndexable(input: {
  trackedDays: number;
  updatedAt: Date;
  now?: Date;
}): boolean {
  if (input.trackedDays < MIN_INDEXABLE_TRACKED_DAYS) return false;
  return input.updatedAt.getTime() >= indexableCutoff(input.now).getTime();
}
