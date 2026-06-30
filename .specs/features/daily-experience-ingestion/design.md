# Daily Experience Ingestion Reliability Design

**Spec**: `.specs/features/daily-experience-ingestion/spec.md`
**Status**: Approved (Approach A; same-day re-runs allowed)

---

## Architecture Overview

The fix has two halves: a **data-model guarantee** (one snapshot per character per day) and a **resilient, idempotent ingestion flow** in the cron `seed` job. The web display and all read queries stay untouched.

Today's `seed-experience.ts` is one ~600-line file mixing API I/O, business rules, and persistence. The business rules (xp delta, day key, world-fetch classification, which characters to insert) are extracted into a **pure, dependency-free module** so they can be unit-tested without a DB or network — satisfying the execution contract's test gate.

```mermaid
graph TD
    A[seed job per world] --> B[fetch 20 highscore pages]
    B --> C{classifyWorldFetch}
    C -->|all pages failed| Z[persist nothing · mark failed]
    C -->|some failed| D[mark partial · continue]
    C -->|all ok| D[mark success · continue]
    D --> E[load existing snapshots: prior totals + today's dateKeys]
    E --> F[pure: build snapshot rows<br/>xpGained = todayTotal - priorTotal signed<br/>dateKey = YYYY-MM-DD]
    F --> G[filter out chars already having today's dateKey]
    G --> H[createMany skipDuplicates<br/>@@unique characterId,dateKey backstop]
```

---

## Approach Options (decide before component detail)

All three deliver the same scoped outcome (no false gaps, idempotent re-runs, signed daily XP, partial-failure visibility). They differ in the data-model change.

### Approach A — Add a `dateKey` column + unique constraint **(recommended)**

- Add `dateKey String?` to `DailyExperience`; add `@@unique([characterId, dateKey])`.
- New rows set `dateKey = YYYY-MM-DD`; keep writing `date` as the full ISO timestamp exactly as today.
- Idempotency: per-run, load today's existing `dateKey`s for the candidate characters; insert only those missing; the unique constraint + `skipDuplicates` is the hard backstop (also protects against overlapping job runs).
- **Why recommended:** Zero behavioral change to `date` — the homepage day-prefix string queries (`home.ts`) and the display diff/ordering keep working unchanged. Nullable `dateKey` means legacy rows (NULL) never collide (Postgres treats NULLs as distinct), so the migration applies cleanly with no backfill. Fix-forward by construction.

### Approach B — Repurpose `date` to day-only + `@@unique([characterId, date])`

- Stop storing full timestamps in `date`; store `YYYY-MM-DD`; unique on `(characterId, date)`.
- **Trade-off:** Fewer columns, but `date` is consumed as a string by `home.ts` (`MAX`, `<`, range bounds) and ordered-on in the display. Mixed legacy-full-ISO + new-day-only values must be reasoned about for every comparison. Higher blast radius for a cosmetic saving. Rejected.

### Approach C — No schema change; app-level "check-then-insert" only

- Query today's records, insert missing, no DB constraint.
- **Trade-off:** No hard guarantee against duplicates under concurrent/overlapping job runs; idempotency stays advisory (the exact class of fragility this issue is about). Rejected.

**Recommendation: Approach A.** Components below assume it.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| `fetchHighscorePage` / `fetchWithRetry` / `RateLimiter` | `apps/cron/src/seed-experience.ts` | Keep as-is; capture per-page success/failure to feed the classifier instead of flattening failures to `[]` silently |
| `getDateOnly(date)` | `apps/cron/src/seed-experience.ts` | Becomes the `dateKey` source (rename/move into the pure module as `getDayKey`) |
| `chunk` batching + `createMany({ skipDuplicates })` | `apps/cron/src/seed-experience.ts` | Reuse; `skipDuplicates` becomes meaningful once the unique constraint exists |
| Prisma migration pattern | `packages/database/prisma/migrations/*` | Add one timestamped migration mirroring existing column/index additions |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| `DailyExperience` table | New nullable `dateKey` column + composite unique; no change to existing columns |
| `home.ts` top-gainers query | Unchanged — still reads `date` (full ISO) and `xpGained` |
| `experience-by-world` query | Unchanged — reads `createdAt` + `xpGained` |
| character profile display | Unchanged — diff over `date`-ordered snapshots |

---

## Components

### `experience-ingest.ts` (new — pure logic module)

- **Purpose**: Dependency-free ingestion rules, unit-testable without DB/network.
- **Location**: `apps/cron/src/lib/experience-ingest.ts`
- **Interfaces**:
  - `getDayKey(date: Date): string` — returns `YYYY-MM-DD` (UTC) for a run date.
  - `computeXpGained(todayTotal: bigint, priorTotal: bigint | undefined): bigint` — returns `todayTotal - priorTotal` (signed; negative on death), or `0n` when `priorTotal` is undefined.
  - `classifyWorldFetch(pageOutcomes: PageOutcome[]): { status: "success" | "partial" | "failed"; failedPages: number; totalPages: number }` — `failed` only when every page failed; `partial` when ≥1 but not all failed; `success` when none failed. `PageOutcome = { ok: boolean }`.
  - `buildSnapshotRows(input): SnapshotRow[]` — given de-duped highscore entries, a `Map<characterId, priorTotal>`, the set of `characterId`s that already have today's `dateKey`, the `world`, and the run date → returns the snapshot rows to insert (excludes characters already having today's key); each row carries `{ characterId, date, dateKey, value, level, world, xpGained }`.
- **Dependencies**: none (pure).
- **Reuses**: logic currently inline in `seed-experience.ts`.

### `seed-experience.ts` (refactor)

- **Purpose**: Orchestrate fetch → classify → load priors → build rows (pure) → persist.
- **Location**: `apps/cron/src/seed-experience.ts`
- **Changes**:
  - `processWorld` collects per-page `PromiseSettledResult` into `PageOutcome[]`, calls `classifyWorldFetch`; on `failed` it persists nothing and records the world as failed; on `partial`/`success` it proceeds.
  - Replace the `todayRecordsCount > 0` whole-world skip (DXP-07) with: load today's existing `dateKey`s for the candidate characters and let `buildSnapshotRows` exclude them (per-character backfill).
  - `xpGained` uses `computeXpGained` (signed) for the daily record instead of the clamped `lastExp ? max(0,…) : 0` expression.
  - Write `dateKey` on every new snapshot row (new characters' first snapshot too).
  - `ProcessingStats` gains `worldsPartial`, `pagesFailed`, and `dailyExperiencesBackfilled` (or reuse created count) for observability; summary string reports processed/partial/failed.
- **Dependencies**: `experience-ingest.ts`, Prisma.
- **Reuses**: existing fetch/ratelimit/batch helpers.

### Test suite (new)

- **Purpose**: Verify the pure rules against the spec's acceptance criteria.
- **Location**: `apps/cron/src/lib/experience-ingest.test.ts`
- **Runner**: Node's built-in `node:test` executed through `tsx` (`node --import tsx --test`), added as `apps/cron` `test` script. No DB/network.
- **Covers**: DXP-02 (idempotent backfill set), DXP-03 (day key format), DXP-04 (signed delta incl. death + no-prior), DXP-05/06 (classifier success/partial/failed + persist-nothing-on-failed).

---

## Data Models

### `DailyExperience` (modified)

```prisma
model DailyExperience {
    id          String    @id @default(uuid())
    value       BigInt
    level       Int
    date        String                       // unchanged: full ISO timestamp
    dateKey     String?                      // NEW: day-level key "YYYY-MM-DD" for new rows
    characterId String
    xpGained    BigInt    @default(0)         // now stores a SIGNED delta
    world       String    @default("")
    createdAt   DateTime  @default(now())
    updatedAt   DateTime  @updatedAt
    character   Character @relation(fields: [characterId], references: [id])

    @@unique([characterId, dateKey])          // NEW: one snapshot per character per day
    @@index([characterId])
    @@index([characterId, createdAt])
    @@index([characterId, date(sort: Desc)])
    @@index([date])
    @@index([world, createdAt])
}
```

**Migration**: one new timestamped migration adding the nullable column and the composite unique index. Nullable → existing rows (NULL `dateKey`) are exempt from the constraint; no data backfill (fix-forward).

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| Some highscore pages fail after retries | Classify world `partial`, persist retrieved chars, log failed-page count; next run backfills the rest | Gap closes on a subsequent run instead of becoming permanent |
| All highscore pages fail | Classify `failed`, persist nothing for that world this run | No partial/empty day locked in; a later run does the full day |
| Duplicate insert for same `(character, day)` (re-run / overlap) | `@@unique([characterId, dateKey])` + `skipDuplicates` → silently skipped | None (idempotent) |
| Character total lower than prior (death) | `xpGained` stored as the real negative delta | Honest negative daily XP shown |
| Character with no prior snapshot | Snapshot created with `xpGained = 0n` | First data point recorded |

---

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| ------- | -------- | ------ | ---------- |
| `date` is a stringly-typed column consumed by day-prefix string comparisons | `apps/web/src/app/actions/home.ts:14-55` | Changing `date`'s format could silently break top-gainers | Approach A leaves `date` untouched; uniqueness uses the new `dateKey` |
| `xpGained` becomes signed; consumers must tolerate negatives | `home.ts` top gainers, `experience-by-world` (`xpGained > 0`), best-day (`xpGained > 0`) | Negative values must not corrupt rankings | All ranking queries either filter `> 0` (best-day, leaderboard) or sort DESC (negatives sink) — verified safe; no consumer sums unfiltered xpGained for a per-day figure |
| Removing the world-skip guard raises per-run cost if job runs many times/day | `apps/cron/src/seed-experience.ts` processWorld | More highscore fetches / queries | Per-character backfill still short-circuits inserts; job cadence is operator-controlled (typically daily); acceptable |
| No automated test harness exists in the repo | whole repo | Contract requires a passing gate | Add `node:test`+`tsx` runner scoped to `apps/cron`; pure module needs no DB |
| `skipDuplicates` with nullable unique column | Postgres unique semantics | Must confirm NULLs don't collide | Postgres treats NULLs as distinct in unique indexes — legacy NULL `dateKey` rows coexist freely; verified behavior |

---

## Tech Decisions

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Per-day uniqueness key | New nullable `dateKey` column, not repurposing `date` | Isolates the change from string-typed `date` consumers; clean fix-forward migration |
| Daily XP semantics | Signed delta (`today - prior`), no clamping | Death is legitimate XP loss; matches display diff behavior |
| Idempotency mechanism | DB composite unique + `skipDuplicates`, app-level backfill filter | Hard guarantee under re-run/overlap; replaces fragile world-level guard |
| Test runner | `node:test` via `tsx` in `apps/cron` | Zero new heavy deps (`tsx` already present); runs pure logic without DB |

> **Project-level decision** to append to `.specs/STATE.md` on approval: AD-008 — daily-experience ingestion uses a `dateKey` day-level uniqueness key and a signed `xpGained`; `date` (full ISO) is preserved for existing string-prefix queries.
