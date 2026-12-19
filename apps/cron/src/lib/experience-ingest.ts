import {
  daysBetween,
  displayStreak,
  isFinalObservation,
  snapshotDateKey,
  snapshotStreak,
  xpGain,
} from "@tibiarise/shared";

export type RequestFailure = {
  kind: "http" | "timeout" | "network";
  status?: number;
};

export interface PageOutcome {
  ok: boolean;
  failure?: RequestFailure;
}

export type PageFetchFailure = {
  failed: true;
  failure?: RequestFailure;
};

export type FetchedPage<T> = T[] | null | PageFetchFailure;

export function isPageFetchFailure(value: unknown): value is PageFetchFailure {
  return (
    typeof value === "object" &&
    value !== null &&
    "failed" in value &&
    (value as PageFetchFailure).failed === true
  );
}

export interface WorldFetchClassification {
  status: "success" | "partial" | "failed";
  failedPages: number;
  totalPages: number;
}

/**
 * When tibia.com produced a highscore page. TibiaData reports the moment it
 * fetched the page and how many minutes old the highscores were then, so the
 * data is `fetchedAt - highscore_age`. Highscores do not refresh at server
 * save, which is why the run time alone cannot place a value in a cycle.
 */
export function observedAtFrom(input: {
  fetchedAt?: string | null;
  highscoreAgeMinutes?: number | null;
  now: Date;
}): Date {
  const fetched = input.fetchedAt ? Date.parse(input.fetchedAt) : Number.NaN;
  const base = Number.isFinite(fetched)
    ? Math.min(fetched, input.now.getTime())
    : input.now.getTime();
  const age = input.highscoreAgeMinutes;
  const ageMs =
    typeof age === "number" && Number.isFinite(age) && age > 0
      ? age * 60_000
      : 0;
  return new Date(base - ageMs);
}

export interface PagedFetchInput<T> {
  pageCount: number;
  pagesPerBatch: number;
  failedPageRetries: number;
  fetchPage: (page: number) => Promise<FetchedPage<T>>;
}

export interface PagedFetchResult<T> {
  items: T[];
  pageOutcomes: PageOutcome[];
}

async function fetchPageBatches<T>(
  pages: number[],
  pagesPerBatch: number,
  fetchPage: (page: number) => Promise<FetchedPage<T>>,
  succeeded: Map<number, T[]>,
  failures: Map<number, RequestFailure | undefined>,
): Promise<number[]> {
  const stillFailed: number[] = [];

  for (let start = 0; start < pages.length; start += pagesPerBatch) {
    const batch = pages.slice(start, start + pagesPerBatch);
    const results = await Promise.allSettled(
      batch.map((page) => fetchPage(page)),
    );

    results.forEach((result, index) => {
      const page = batch[index];
      if (result.status === "fulfilled" && Array.isArray(result.value)) {
        succeeded.set(page, result.value);
        failures.delete(page);
      } else {
        stillFailed.push(page);
        if (result.status === "fulfilled" && isPageFetchFailure(result.value)) {
          failures.set(page, result.value.failure);
        } else if (result.status === "rejected") {
          failures.set(page, { kind: "network" });
        }
      }
    });
  }

  return stillFailed;
}

/**
 * Fetches every page in batches, then retries only the pages that failed.
 * Each retry round re-fetches the pages that still failed, so a transient
 * error on one page does not turn the whole world into a partial result.
 */
export async function fetchPagesWithRetry<T>(
  input: PagedFetchInput<T>,
): Promise<PagedFetchResult<T>> {
  const { pageCount, pagesPerBatch, failedPageRetries, fetchPage } = input;
  const succeeded = new Map<number, T[]>();
  const failures = new Map<number, RequestFailure | undefined>();
  const allPages = Array.from({ length: pageCount }, (_, index) => index + 1);

  let failedPages = await fetchPageBatches(
    allPages,
    pagesPerBatch,
    fetchPage,
    succeeded,
    failures,
  );

  for (
    let round = 0;
    round < failedPageRetries && failedPages.length > 0;
    round++
  ) {
    failedPages = await fetchPageBatches(
      failedPages,
      pagesPerBatch,
      fetchPage,
      succeeded,
      failures,
    );
  }

  const items: T[] = [];
  const pageOutcomes: PageOutcome[] = [];
  for (const page of allPages) {
    const value = succeeded.get(page);
    if (value) {
      items.push(...value);
      pageOutcomes.push({ ok: true });
    } else {
      const failure = failures.get(page);
      pageOutcomes.push(failure ? { ok: false, failure } : { ok: false });
    }
  }

  return { items, pageOutcomes };
}

/**
 * Classifies the world fetch outcome based on individual page outcomes.
 */
export function classifyWorldFetch(
  pageOutcomes: PageOutcome[],
): WorldFetchClassification {
  const totalPages = pageOutcomes.length;
  if (totalPages === 0) {
    return { status: "failed", failedPages: 0, totalPages: 0 };
  }
  const failedPages = pageOutcomes.filter((o) => !o.ok).length;

  if (failedPages === totalPages) {
    return { status: "failed", failedPages, totalPages };
  }
  if (failedPages > 0) {
    return { status: "partial", failedPages, totalPages };
  }
  return { status: "success", failedPages: 0, totalPages };
}

// ─── Snapshot planning ─────────────────────────────────────────────────────

export interface HighscoreObservation {
  characterId: string;
  value: bigint;
  level: number;
  observedAt: Date;
}

/** A stored snapshot, as the planner needs it. */
export interface StoredSnapshot {
  id: string;
  dateKey: string;
  value: bigint;
  level: number;
  streak: number | null;
  observedAt: Date | null;
}

export interface SnapshotFields {
  dateKey: string;
  date: string;
  value: bigint;
  level: number;
  world: string;
  xpGained: bigint;
  spanDays: number;
  streak: number;
  observedAt: Date;
}

export type SnapshotPlan =
  | { kind: "skip"; reason: "stale" | "unchanged" }
  | {
      kind: "create";
      fields: SnapshotFields;
      characterStreak: number;
    }
  | {
      kind: "update";
      id: string;
      /** Only apply if the stored row is still older than this observation. */
      previousObservedAt: Date | null;
      fields: SnapshotFields;
      characterStreak: number;
    };

/**
 * Decides what one highscore observation does to a character's snapshots.
 *
 * - The observation belongs to the cycle its data was produced in, not the
 *   cycle the cron happened to run in.
 * - A cycle has one row. A newer observation of an open cycle updates it, so
 *   re-running the job is safe and late highscore refreshes are not lost.
 * - The gain and the streak are always derived from the previous cycle's row,
 *   never from the row being replaced, which keeps re-runs idempotent.
 *
 * `recent` holds the character's newest snapshots, newest first (two are
 * enough). `priorStreak` overrides the prior row's stored streak, for legacy
 * rows that predate per-snapshot streaks.
 */
export function planSnapshot(input: {
  observation: HighscoreObservation;
  recent: StoredSnapshot[];
  world: string;
  priorStreak?: number;
}): SnapshotPlan {
  const { observation, recent, world } = input;
  const dateKey = snapshotDateKey(observation.observedAt);
  const latest = recent[0];

  if (latest && latest.dateKey > dateKey) {
    return { kind: "skip", reason: "stale" };
  }

  const current = latest?.dateKey === dateKey ? latest : undefined;
  const prior = current ? recent[1] : latest;

  if (current) {
    const older =
      current.observedAt === null ||
      current.observedAt.getTime() < observation.observedAt.getTime();
    if (!older) return { kind: "skip", reason: "stale" };
    const sameData =
      current.value === observation.value &&
      current.level === observation.level &&
      current.streak !== null;
    if (sameData) return { kind: "skip", reason: "unchanged" };
  }

  const gain = prior ? xpGain(observation.value, prior.value) : BigInt(0);
  const spanDays = prior ? Math.max(1, daysBetween(prior.dateKey, dateKey)) : 1;
  const priorStreak = input.priorStreak ?? prior?.streak ?? 0;
  const streak = snapshotStreak({
    priorStreak,
    hasPrior: prior !== undefined,
    gain,
    spanDays,
  });
  const characterStreak = displayStreak({
    snapshotStreak: streak,
    priorStreak,
    gain,
    spanDays,
    // Decided by the data, not by when the cron ran: only the first refresh
    // after server save carries a cycle's closing values.
    provisional: !isFinalObservation(observation.observedAt),
  });

  const fields: SnapshotFields = {
    dateKey,
    date: observation.observedAt.toISOString(),
    value: observation.value,
    level: observation.level,
    world,
    xpGained: gain,
    spanDays,
    streak,
    observedAt: observation.observedAt,
  };

  if (current) {
    return {
      kind: "update",
      id: current.id,
      previousObservedAt: current.observedAt,
      fields,
      characterStreak,
    };
  }
  return { kind: "create", fields, characterStreak };
}

/** The prior row a plan builds on, when its streak must be recovered. */
export function priorNeedingStreak(
  observation: HighscoreObservation,
  recent: StoredSnapshot[],
): StoredSnapshot | undefined {
  const dateKey = snapshotDateKey(observation.observedAt);
  const latest = recent[0];
  if (!latest || latest.dateKey > dateKey) return undefined;
  const prior = latest.dateKey === dateKey ? recent[1] : latest;
  return prior && prior.streak === null ? prior : undefined;
}

// ─── History backfill ───────────────────────────────────────────────────────

// Shared with the web app, which recomputes a history after an owner clears
// part of it.
export {
  type HistoryRow,
  planHistoryFixes,
  type RowFix,
} from "@tibiarise/shared";
