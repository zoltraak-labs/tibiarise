export interface HighscoreSnapshotInput {
  characterId: string;
  name: string;
  value: bigint;
  level: number;
}

export interface BuildSnapshotRowsInput {
  highscores: HighscoreSnapshotInput[];
  lastExpMap: Map<string, bigint>; // characterId -> priorTotal
  todayDateKeys: Set<string>; // characterId that already have today's dateKey
  world: string;
  runDate: Date;
}

export interface SnapshotRow {
  characterId: string;
  date: string;
  dateKey: string;
  value: bigint;
  level: number;
  world: string;
  xpGained: bigint;
}

export interface PageOutcome {
  ok: boolean;
}

export interface WorldFetchClassification {
  status: "success" | "partial" | "failed";
  failedPages: number;
  totalPages: number;
}

/**
 * Returns YYYY-MM-DD (UTC) for a given date.
 */
export function getDayKey(date: Date): string {
  return date.toISOString().split("T")[0];
}

/**
 * Computes the signed xpGained delta.
 * If prior is undefined, returns 0n.
 */
export function computeXpGained(
  today: bigint,
  prior: bigint | undefined,
): bigint {
  if (prior === undefined) {
    return 0n;
  }
  return today - prior;
}

export interface PagedFetchInput<T> {
  pageCount: number;
  pagesPerBatch: number;
  failedPageRetries: number;
  fetchPage: (page: number) => Promise<T[] | null>;
}

export interface PagedFetchResult<T> {
  items: T[];
  pageOutcomes: PageOutcome[];
}

async function fetchPageBatches<T>(
  pages: number[],
  pagesPerBatch: number,
  fetchPage: (page: number) => Promise<T[] | null>,
  succeeded: Map<number, T[]>,
): Promise<number[]> {
  const stillFailed: number[] = [];

  for (let start = 0; start < pages.length; start += pagesPerBatch) {
    const batch = pages.slice(start, start + pagesPerBatch);
    const results = await Promise.allSettled(
      batch.map((page) => fetchPage(page)),
    );

    results.forEach((result, index) => {
      const page = batch[index];
      if (result.status === "fulfilled" && result.value !== null) {
        succeeded.set(page, result.value);
      } else {
        stillFailed.push(page);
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
  const allPages = Array.from({ length: pageCount }, (_, index) => index + 1);

  let failedPages = await fetchPageBatches(
    allPages,
    pagesPerBatch,
    fetchPage,
    succeeded,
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
      pageOutcomes.push({ ok: false });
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

/**
 * Builds snapshot rows to be inserted, filtering out character IDs
 * that already have today's dateKey.
 */
export function buildSnapshotRows(
  input: BuildSnapshotRowsInput,
): SnapshotRow[] {
  const { highscores, lastExpMap, todayDateKeys, world, runDate } = input;
  const dateKey = getDayKey(runDate);
  const date = runDate.toISOString();

  const rows: SnapshotRow[] = [];

  for (const h of highscores) {
    if (todayDateKeys.has(h.characterId)) {
      continue;
    }

    const prior = lastExpMap.get(h.characterId);
    const xpGained = computeXpGained(h.value, prior);

    rows.push({
      characterId: h.characterId,
      date,
      dateKey,
      value: h.value,
      level: h.level,
      world,
      xpGained,
    });
  }

  return rows;
}
