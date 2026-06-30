# Daily Experience Ingestion Reliability — Tasks

## Execution Protocol (MANDATORY — do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user — do not proceed without it.**

---

**Design**: `.specs/features/daily-experience-ingestion/design.md`
**Status**: Approved

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec — confirm before Execute. Guidelines found: `CLAUDE.md` ("There are no automated tests in this project") → strong defaults applied; user confirmed `node:test` + `tsx` unit tests in `apps/cron`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Pure ingestion logic (`experience-ingest.ts`) | unit | All branches; 1:1 to spec ACs (DXP-02/03/04/05/06); every listed edge case | `apps/cron/src/lib/*.test.ts` | `npm run test --workspace=@tibiarise/cron` |
| Cron orchestration (`seed-experience.ts`) | none (build gate) | Business rules delegated to the tested pure module; glue is network+DB I/O not unit-testable without infra | — | build gate only |
| Prisma schema + migration | none (build gate) | Schema validity + client generation | — | build gate only |

## Parallelism Assessment

> Generated from codebase — confirm before Execute.

| Test Type | Parallel-Safe? | Isolation Model | Evidence |
| --------- | -------------- | --------------- | -------- |
| unit (pure module) | Yes | No shared store/connection; functions are pure, inputs constructed per test | `experience-ingest.ts` has zero imports (no Prisma/network) |

## Gate Check Commands

> Generated from codebase — confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests | `npm run test --workspace=@tibiarise/cron` |
| Build | After schema or orchestration tasks | `npm run db:generate && npm run build --workspace=@tibiarise/cron && npm run lint` |

---

## Execution Plan

### Phase 1: Foundation (Parallel OK)

```
T1 [P]   (schema + migration)
T2 [P]   (pure ingest module + unit tests)
```

### Phase 2: Integration (Sequential)

```
T1, T2 ──→ T3   (refactor seed-experience to use the module + constraint)
```

Two phases → inline execution (no per-phase sub-agents). A fresh Verifier runs automatically after T3.

---

## Task Breakdown

### T1: Add `dateKey` column + per-day unique constraint to `DailyExperience` [P]

**What**: Add a nullable `dateKey String?` field and `@@unique([characterId, dateKey])` to the `DailyExperience` model, and create the corresponding Prisma migration.
**Where**: `packages/database/prisma/schema.prisma` (modify) + new `packages/database/prisma/migrations/<timestamp>_add_daily_experience_datekey_unique/migration.sql`
**Depends on**: None
**Reuses**: Existing migration pattern in `packages/database/prisma/migrations/20260526000001_add_xp_gained_world_to_daily_experience`
**Requirement**: DXP-01, DXP-03

**Tools**: MCP: NONE · Skill: NONE

**Done when**:

- [x] `dateKey String?` added and `@@unique([characterId, dateKey])` present in the model.
- [x] Migration SQL adds the column and a unique index over `(characterId, dateKey)`.
- [x] Build gate passes: `npm run db:generate && npm run build --workspace=@tibiarise/cron && npm run lint`.
- [x] No data backfill performed (existing rows keep `dateKey = NULL`).

**Tests**: none (build gate only)
**Gate**: build
**Commit**: `feat(db): add dateKey + per-day unique constraint to DailyExperience`

---

### T2: Create pure ingestion-logic module with unit tests [P]

**What**: Create `experience-ingest.ts` exporting `getDayKey`, `computeXpGained`, `classifyWorldFetch`, `buildSnapshotRows` (+ types), and a co-located unit test file covering every relevant AC and edge case; wire a `test` script into the cron package.
**Where**: `apps/cron/src/lib/experience-ingest.ts` (new), `apps/cron/src/lib/experience-ingest.test.ts` (new), `apps/cron/package.json` (add `"test": "node --import tsx --test src/**/*.test.ts"`)
**Depends on**: None
**Reuses**: Logic currently inline in `apps/cron/src/seed-experience.ts` (`getDateOnly`, xpGained calc, page-result handling)
**Requirement**: DXP-02, DXP-03, DXP-04, DXP-05, DXP-06

**Tools**: MCP: NONE · Skill: NONE

**Done when**:

- [x] `getDayKey(date)` returns `YYYY-MM-DD` (UTC). (DXP-03)
- [x] `computeXpGained(today, prior)` returns signed `today - prior`, or `0n` when `prior` is undefined; negative when `today < prior` (death). (DXP-04)
- [x] `classifyWorldFetch` returns `success` / `partial` / `failed` with correct `failedPages`; `failed` only when all pages failed. (DXP-05/06)
- [x] `buildSnapshotRows` excludes characters already holding today's `dateKey` and stamps `dateKey` + signed `xpGained` on each row. (DXP-02/03/04)
- [x] Unit tests assert: idempotent backfill set (re-run → 0 rows; remove one → exactly 1 row), day-key format, signed delta incl. death + no-prior, classifier all-success/partial/all-failed.
- [x] Quick gate passes: `npm run test --workspace=@tibiarise/cron`.
- [x] Test count: ≥ 9 tests pass (no silent deletions).

**Tests**: unit
**Gate**: quick
**Commit**: `feat(cron): extract pure daily-experience ingestion logic with unit tests`

---

### T3: Refactor `seed-experience.ts` onto the module + constraint

**What**: Wire `processWorld` to capture per-page outcomes → `classifyWorldFetch` (persist nothing on `failed`), replace the `todayRecordsCount > 0` world-skip with per-character `dateKey` backfill via `buildSnapshotRows`, use `computeXpGained` for signed `xpGained`, write `dateKey` on all inserts (incl. new characters), and extend `ProcessingStats` + summary with partial/failed-page reporting.
**Where**: `apps/cron/src/seed-experience.ts` (modify)
**Depends on**: T1, T2
**Reuses**: Existing `fetchHighscorePage`, `RateLimiter`, `chunk`, `createMany({ skipDuplicates })`
**Requirement**: DXP-05, DXP-06, DXP-07 (and wires DXP-01–04)

**Tools**: MCP: NONE · Skill: NONE

**Done when**:

- [x] Per-page results feed `classifyWorldFetch`; a `failed` world persists no snapshots and is counted in stats. (DXP-06)
- [x] World-level `todayRecordsCount > 0` skip removed; missing-`dateKey` characters are backfilled on re-run. (DXP-07)
- [x] All inserted snapshots set `dateKey = getDayKey(runDate)` and `xpGained = computeXpGained(...)` (signed). (DXP-03/04)
- [x] `createMany({ skipDuplicates: true })` relies on `@@unique([characterId, dateKey])`. (DXP-01/02)
- [x] `ProcessingStats`/summary report worlds processed/partial/failed + failed-page count. (DXP-05)
- [x] Build gate passes: `npm run db:generate && npm run build --workspace=@tibiarise/cron && npm run lint`.

**Tests**: none (orchestration; rules covered by T2's unit tests)
**Gate**: build
**Commit**: `refactor(cron): resilient idempotent daily-experience ingestion (TIB-11)`

---

## Parallel Execution Map

```
Phase 1 (Parallel):
    ├── T1 [P]  (schema/migration — packages/database)
    └── T2 [P]  (pure module + tests — apps/cron/src/lib)

Phase 2 (Sequential):
  T1, T2 complete, then:
    T3  (refactor apps/cron/src/seed-experience.ts)
```

T1 and T2 touch disjoint files/packages with no shared mutable state; T2's tests are parallel-safe (pure). T3 imports T2's module and uses T1's column/constraint.

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: schema + migration | 1 model + 1 migration | ✅ Granular |
| T2: pure module + tests | 1 module (cohesive set of pure fns) + its tests | ✅ Granular |
| T3: refactor seed orchestration | 1 file | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends On (body) | Diagram Shows | Status |
| ---- | ----------------- | ------------- | ------ |
| T1 | None | None | ✅ Match |
| T2 | None | None | ✅ Match |
| T3 | T1, T2 | T1, T2 → T3 | ✅ Match |

T1 and T2 carry no inter-dependency → `[P]` valid.

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1 | Prisma schema/migration | none (build gate) | none | ✅ OK |
| T2 | Pure ingestion logic | unit | unit | ✅ OK |
| T3 | Cron orchestration | none (build gate) | none | ✅ OK |

T3's `Tests: none` is valid because the orchestration layer maps to "none (build gate)" in the matrix — all business rules live in T2's unit-tested pure module, not deferred test debt.
