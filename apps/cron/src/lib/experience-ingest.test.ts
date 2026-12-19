import assert from "node:assert";
import { test } from "node:test";
import {
  classifyWorldFetch,
  fetchPagesWithRetry,
  type HighscoreObservation,
  observedAtFrom,
  planHistoryFixes,
  planSnapshot,
  priorNeedingStreak,
  type StoredSnapshot,
} from "./experience-ingest.js";

test("classifyWorldFetch handles all pages succeeding", () => {
  const outcomes = [{ ok: true }, { ok: true }, { ok: true }];
  const result = classifyWorldFetch(outcomes);
  assert.deepStrictEqual(result, {
    status: "success",
    failedPages: 0,
    totalPages: 3,
  });
});

test("classifyWorldFetch handles partial page failures", () => {
  const outcomes = [{ ok: true }, { ok: false }, { ok: true }];
  const result = classifyWorldFetch(outcomes);
  assert.deepStrictEqual(result, {
    status: "partial",
    failedPages: 1,
    totalPages: 3,
  });
});

test("classifyWorldFetch handles total page failures", () => {
  const outcomes = [{ ok: false }, { ok: false }];
  const result = classifyWorldFetch(outcomes);
  assert.deepStrictEqual(result, {
    status: "failed",
    failedPages: 2,
    totalPages: 2,
  });
});

test("classifyWorldFetch handles empty outcomes as failed", () => {
  const result = classifyWorldFetch([]);
  assert.deepStrictEqual(result, {
    status: "failed",
    failedPages: 0,
    totalPages: 0,
  });
});

test("fetchPagesWithRetry returns items in page order when all pages succeed", async () => {
  const { items, pageOutcomes } = await fetchPagesWithRetry<number>({
    pageCount: 3,
    pagesPerBatch: 2,
    failedPageRetries: 1,
    fetchPage: async (page) => [page * 10],
  });

  assert.deepStrictEqual(items, [10, 20, 30]);
  assert.deepStrictEqual(pageOutcomes, [
    { ok: true },
    { ok: true },
    { ok: true },
  ]);
});

test("fetchPagesWithRetry recovers a page that fails on the first pass", async () => {
  const attempts = new Map<number, number>();
  const { items, pageOutcomes } = await fetchPagesWithRetry<number>({
    pageCount: 3,
    pagesPerBatch: 5,
    failedPageRetries: 1,
    fetchPage: async (page) => {
      const seen = (attempts.get(page) ?? 0) + 1;
      attempts.set(page, seen);
      // Page 2 fails once, then succeeds on the retry pass.
      if (page === 2 && seen === 1) return null;
      return [page];
    },
  });

  assert.deepStrictEqual(items, [1, 2, 3]);
  assert.deepStrictEqual(pageOutcomes, [
    { ok: true },
    { ok: true },
    { ok: true },
  ]);
  assert.strictEqual(attempts.get(2), 2);
  // Pages that never failed are not fetched again.
  assert.strictEqual(attempts.get(1), 1);
});

test("fetchPagesWithRetry marks a page failed when every retry is exhausted", async () => {
  let page2Attempts = 0;
  const { items, pageOutcomes } = await fetchPagesWithRetry<number>({
    pageCount: 3,
    pagesPerBatch: 5,
    failedPageRetries: 2,
    fetchPage: async (page) => {
      if (page === 2) {
        page2Attempts++;
        throw new Error("boom");
      }
      return [page];
    },
  });

  assert.deepStrictEqual(items, [1, 3]);
  assert.deepStrictEqual(pageOutcomes, [
    { ok: true },
    { ok: false, failure: { kind: "network" } },
    { ok: true },
  ]);
  // Initial pass plus two retry rounds.
  assert.strictEqual(page2Attempts, 3);
});

test("fetchPagesWithRetry does not retry when failedPageRetries is zero", async () => {
  let page1Attempts = 0;
  const { pageOutcomes } = await fetchPagesWithRetry<number>({
    pageCount: 1,
    pagesPerBatch: 5,
    failedPageRetries: 0,
    fetchPage: async () => {
      page1Attempts++;
      return null;
    },
  });

  assert.deepStrictEqual(pageOutcomes, [{ ok: false }]);
  assert.strictEqual(page1Attempts, 1);
});

test("fetchPagesWithRetry keeps the HTTP status or timeout of a failed page", async () => {
  const { pageOutcomes } = await fetchPagesWithRetry<number>({
    pageCount: 2,
    pagesPerBatch: 5,
    failedPageRetries: 0,
    fetchPage: async (page) => {
      if (page === 1) {
        return { failed: true, failure: { kind: "http", status: 503 } };
      }
      return { failed: true, failure: { kind: "timeout" } };
    },
  });

  assert.deepStrictEqual(pageOutcomes, [
    { ok: false, failure: { kind: "http", status: 503 } },
    { ok: false, failure: { kind: "timeout" } },
  ]);
});

// ─── observedAtFrom ─────────────────────────────────────────────────────────

test("observedAtFrom subtracts the highscore age from the fetch time", () => {
  const now = new Date("2026-10-28T12:50:00Z");
  assert.strictEqual(
    observedAtFrom({
      fetchedAt: "2026-10-28T12:43:38Z",
      highscoreAgeMinutes: 63,
      now,
    }).toISOString(),
    "2026-10-28T11:40:38.000Z",
  );
});

test("observedAtFrom falls back to now and never moves into the future", () => {
  const now = new Date("2026-10-28T12:50:00Z");
  assert.strictEqual(
    observedAtFrom({
      fetchedAt: null,
      highscoreAgeMinutes: null,
      now,
    }).getTime(),
    now.getTime(),
  );
  assert.strictEqual(
    observedAtFrom({
      fetchedAt: "2026-10-28T13:50:00Z",
      highscoreAgeMinutes: 0,
      now,
    }).getTime(),
    now.getTime(),
  );
});

// ─── planSnapshot ───────────────────────────────────────────────────────────

const WORLD = "Antica";

function observation(
  value: bigint,
  observedAt: string,
  level = 500,
): HighscoreObservation {
  return {
    characterId: "c1",
    value,
    level,
    observedAt: new Date(observedAt),
  };
}

function stored(
  partial: Partial<StoredSnapshot> & { dateKey: string; value: bigint },
): StoredSnapshot {
  return {
    id: `row-${partial.dateKey}`,
    level: 500,
    streak: 3,
    observedAt: new Date(`${partial.dateKey}T06:00:00Z`),
    ...partial,
  };
}

test("planSnapshot creates the first row of a cycle from the previous cycle", () => {
  // Observed at 11:40 UTC on the 28th, after that day's server save, so the
  // cycle closes on the 29th.
  const plan = planSnapshot({
    observation: observation(1_500n, "2026-10-28T11:40:00Z"),
    recent: [stored({ dateKey: "2026-10-28", value: 1_000n, streak: 3 })],
    world: WORLD,
  });
  assert.strictEqual(plan.kind, "create");
  if (plan.kind !== "create") return;
  assert.strictEqual(plan.fields.dateKey, "2026-10-29");
  assert.strictEqual(plan.fields.xpGained, 500n);
  assert.strictEqual(plan.fields.spanDays, 1);
  assert.strictEqual(plan.fields.streak, 4);
  assert.strictEqual(plan.characterStreak, 4);
});

test("planSnapshot re-run in the same cycle is idempotent", () => {
  const recent = [
    stored({
      dateKey: "2026-10-29",
      value: 1_500n,
      streak: 4,
      observedAt: new Date("2026-10-28T11:40:00Z"),
    }),
    stored({ dateKey: "2026-10-28", value: 1_000n, streak: 3 }),
  ];
  // Same data again: nothing to write. This is the run that used to reset
  // every streak to zero.
  assert.deepStrictEqual(
    planSnapshot({
      observation: observation(1_500n, "2026-10-28T11:40:00Z"),
      recent,
      world: WORLD,
    }),
    { kind: "skip", reason: "stale" },
  );
  assert.deepStrictEqual(
    planSnapshot({
      observation: observation(1_500n, "2026-10-28T17:40:00Z"),
      recent,
      world: WORLD,
    }),
    { kind: "skip", reason: "unchanged" },
  );
});

test("planSnapshot updates an open cycle with a newer observation", () => {
  const plan = planSnapshot({
    observation: observation(1_900n, "2026-10-28T17:40:00Z", 501),
    recent: [
      stored({
        dateKey: "2026-10-29",
        value: 1_500n,
        streak: 4,
        observedAt: new Date("2026-10-28T11:40:00Z"),
      }),
      stored({ dateKey: "2026-10-28", value: 1_000n, streak: 3 }),
    ],
    world: WORLD,
  });
  assert.strictEqual(plan.kind, "update");
  if (plan.kind !== "update") return;
  assert.strictEqual(plan.id, "row-2026-10-29");
  // The gain is measured from the previous cycle, not from the row replaced.
  assert.strictEqual(plan.fields.xpGained, 900n);
  assert.strictEqual(plan.fields.streak, 4);
  assert.strictEqual(plan.fields.level, 501);
  assert.strictEqual(
    plan.previousObservedAt?.toISOString(),
    "2026-10-28T11:40:00.000Z",
  );
});

test("planSnapshot ignores data older than the newest stored cycle", () => {
  // A cached page from before the 28th's server save, after the cycle that
  // closes on the 29th already has a row.
  assert.deepStrictEqual(
    planSnapshot({
      observation: observation(1_000n, "2026-10-28T08:30:00Z"),
      recent: [stored({ dateKey: "2026-10-29", value: 1_500n })],
      world: WORLD,
    }),
    { kind: "skip", reason: "stale" },
  );
});

test("planSnapshot keeps the streak while an open cycle has no gain yet", () => {
  const plan = planSnapshot({
    observation: observation(1_000n, "2026-10-28T11:40:00Z"),
    recent: [stored({ dateKey: "2026-10-28", value: 1_000n, streak: 6 })],
    world: WORLD,
  });
  assert.strictEqual(plan.kind, "create");
  if (plan.kind !== "create") return;
  assert.strictEqual(plan.fields.xpGained, 0n);
  assert.strictEqual(plan.fields.streak, 0);
  assert.strictEqual(plan.characterStreak, 6);
});

test("planSnapshot breaks the streak once a zero cycle has closed", () => {
  // The cycle closing on the 29th ended with no gain. The first observation
  // of the next cycle builds on that zero row.
  const plan = planSnapshot({
    observation: observation(1_200n, "2026-10-29T11:40:00Z"),
    recent: [
      stored({ dateKey: "2026-10-29", value: 1_000n, streak: 0 }),
      stored({ dateKey: "2026-10-28", value: 1_000n, streak: 6 }),
    ],
    world: WORLD,
  });
  assert.strictEqual(plan.kind, "create");
  if (plan.kind !== "create") return;
  assert.strictEqual(plan.fields.streak, 1);
  assert.strictEqual(plan.characterStreak, 1);
});

test("planSnapshot records signed deaths", () => {
  // 09:40 UTC is the first refresh after the 28th's server save: final.
  const plan = planSnapshot({
    observation: observation(900n, "2026-10-28T09:40:00Z"),
    recent: [stored({ dateKey: "2026-10-27", value: 1_000n, streak: 2 })],
    world: WORLD,
  });
  assert.strictEqual(plan.kind, "create");
  if (plan.kind !== "create") return;
  assert.strictEqual(plan.fields.dateKey, "2026-10-28");
  assert.strictEqual(plan.fields.xpGained, -100n);
  assert.strictEqual(plan.fields.streak, 0);
  assert.strictEqual(plan.characterStreak, 0);
});

test("planSnapshot closes a cycle with the first refresh after server save", () => {
  // A player hunted all morning without logging out. The 08:40 refresh
  // (last before server save) still showed the morning's starting XP. Server
  // save logged them out, and the 09:40 refresh finally shows the session.
  const plan = planSnapshot({
    observation: observation(1_900n, "2026-10-28T09:40:00Z"),
    recent: [
      stored({
        dateKey: "2026-10-28",
        value: 1_000n,
        streak: 0,
        observedAt: new Date("2026-10-28T08:40:00Z"),
      }),
      stored({ dateKey: "2026-10-27", value: 1_000n, streak: 3 }),
    ],
    world: WORLD,
  });
  assert.strictEqual(plan.kind, "update");
  if (plan.kind !== "update") return;
  // The session lands on the cycle that server save closed, not the next one.
  assert.strictEqual(plan.fields.dateKey, "2026-10-28");
  assert.strictEqual(plan.fields.xpGained, 900n);
  assert.strictEqual(plan.fields.streak, 4);
  assert.strictEqual(plan.characterStreak, 4);
});

test("planSnapshot treats a final zero refresh as a real break", () => {
  const plan = planSnapshot({
    observation: observation(1_000n, "2026-10-28T09:40:00Z"),
    recent: [stored({ dateKey: "2026-10-27", value: 1_000n, streak: 6 })],
    world: WORLD,
  });
  assert.strictEqual(plan.kind, "create");
  if (plan.kind !== "create") return;
  assert.strictEqual(plan.characterStreak, 0);
});

test("planSnapshot spreads a gap over spanDays instead of hiding it", () => {
  const plan = planSnapshot({
    observation: observation(4_000n, "2026-10-28T11:40:00Z"),
    recent: [stored({ dateKey: "2026-10-26", value: 1_000n, streak: 5 })],
    world: WORLD,
  });
  assert.strictEqual(plan.kind, "create");
  if (plan.kind !== "create") return;
  assert.strictEqual(plan.fields.spanDays, 3);
  assert.strictEqual(plan.fields.xpGained, 3_000n);
  // More than one missing cycle restarts the streak.
  assert.strictEqual(plan.fields.streak, 1);
});

test("planSnapshot starts a new character at zero", () => {
  const plan = planSnapshot({
    observation: observation(1_000n, "2026-10-28T11:40:00Z"),
    recent: [],
    world: WORLD,
  });
  assert.strictEqual(plan.kind, "create");
  if (plan.kind !== "create") return;
  assert.strictEqual(plan.fields.xpGained, 0n);
  assert.strictEqual(plan.fields.streak, 0);
  assert.strictEqual(plan.characterStreak, 0);
});

test("planSnapshot fills a legacy row of the same cycle and uses the recovered streak", () => {
  // The original cron wrote the 29th's row at 03:00 UTC, before the new
  // columns existed. A later observation of the same cycle completes it.
  const legacy = stored({
    dateKey: "2026-10-29",
    value: 1_500n,
    streak: null,
    observedAt: null,
  });
  const legacyPrior = stored({
    dateKey: "2026-10-28",
    value: 1_000n,
    streak: null,
    observedAt: null,
  });
  const obs = observation(1_500n, "2026-10-29T05:40:00Z");
  assert.strictEqual(
    priorNeedingStreak(obs, [legacy, legacyPrior]),
    legacyPrior,
  );
  const plan = planSnapshot({
    observation: obs,
    recent: [legacy, legacyPrior],
    world: WORLD,
    priorStreak: 9,
  });
  assert.strictEqual(plan.kind, "update");
  if (plan.kind !== "update") return;
  assert.strictEqual(plan.fields.xpGained, 500n);
  assert.strictEqual(plan.fields.streak, 10);
});

// ─── planHistoryFixes ───────────────────────────────────────────────────────

function history(
  dateKey: string,
  value: bigint,
  stored: { xpGained?: bigint; spanDays?: number; streak?: number | null } = {},
) {
  return {
    id: `h-${dateKey}`,
    characterId: "c1",
    dateKey,
    value,
    xpGained: stored.xpGained ?? 0n,
    spanDays: stored.spanDays ?? 1,
    streak: stored.streak ?? null,
  };
}

test("planHistoryFixes recomputes gains, spans and streaks", () => {
  const now = new Date("2026-10-30T12:00:00Z");
  const { fixes, characterStreak } = planHistoryFixes(
    [
      history("2026-10-20", 100n),
      // Legacy rows stored 0 across gaps longer than three days.
      history("2026-10-25", 600n),
      history("2026-10-26", 700n),
      history("2026-10-27", 800n, { xpGained: 100n, spanDays: 1, streak: 3 }),
    ],
    now,
  );
  assert.deepStrictEqual(fixes, [
    { id: "h-2026-10-20", xpGained: 0n, spanDays: 1, streak: 0 },
    { id: "h-2026-10-25", xpGained: 500n, spanDays: 5, streak: 1 },
    { id: "h-2026-10-26", xpGained: 100n, spanDays: 1, streak: 2 },
  ]);
  // The newest row (closed on the 27th) is already correct and stays.
  assert.strictEqual(characterStreak, 3);
});

test("planHistoryFixes keeps a truncated history's oldest row as baseline", () => {
  const { fixes } = planHistoryFixes(
    [
      history("2026-10-25", 600n, { xpGained: 50n, spanDays: 1, streak: 4 }),
      history("2026-10-26", 700n),
    ],
    new Date("2026-10-30T12:00:00Z"),
    { truncated: true },
  );
  assert.deepStrictEqual(fixes, [
    { id: "h-2026-10-26", xpGained: 100n, spanDays: 1, streak: 5 },
  ]);
});

test("planHistoryFixes shows the prior streak while the newest cycle is open", () => {
  const { characterStreak } = planHistoryFixes(
    [
      history("2026-10-28", 100n),
      history("2026-10-29", 200n),
      history("2026-10-30", 200n),
    ],
    new Date("2026-10-29T12:00:00Z"),
  );
  assert.strictEqual(characterStreak, 1);
});
