/**
 * Inclusive upper bounds for a seed partial failure that is still small
 * enough to rebuild rankings. They match the worst partial runs of
 * 12–19 Dec 2026: 1–9 highscore pages missing across 1–6 worlds, and no
 * world failed as a whole (`worldsFailed` 0).
 */
export const SMALL_PARTIAL_MAX_WORLDS = 6;
export const SMALL_PARTIAL_MAX_PAGES = 9;

export type SeedPartialStats = {
  worldsPartial?: number;
  worldsFailed?: number;
  failedPagesCount?: number;
};

/**
 * A partial seed is small when every world returned at least one highscore
 * page, at most six worlds missed pages, and at most nine pages failed in
 * total. Anything larger, or any world that failed entirely, stays blocking.
 */
export function isSmallPartialSeedFailure(
  stats: SeedPartialStats | undefined,
): boolean {
  const worldsPartial = stats?.worldsPartial ?? 0;
  const worldsFailed = stats?.worldsFailed ?? 0;
  const failedPagesCount = stats?.failedPagesCount ?? 0;
  return (
    worldsFailed === 0 &&
    worldsPartial > 0 &&
    worldsPartial <= SMALL_PARTIAL_MAX_WORLDS &&
    failedPagesCount > 0 &&
    failedPagesCount <= SMALL_PARTIAL_MAX_PAGES
  );
}
