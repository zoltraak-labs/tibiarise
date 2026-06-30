# Daily Experience Ingestion Reliability Specification

**Linear:** TIB-11 — refactor daily experience calculation

## Problem Statement

Players' daily XP history has intermittent holes ("some days computing, some days nothing"). The cause is in the cron ingestion job (`apps/cron/src/seed-experience.ts`): a highscore page that fails after retries silently yields an empty list, the world continues with partial data, and the world is then considered "done" for the day by the `todayRecordsCount > 0` guard — so any player who was on a failed page never gets a snapshot that day and is never backfilled. Because the web display computes daily XP as the diff between consecutive *stored* snapshots, a single missing day inflates the next snapshot into a multi-day total displayed as one day. The data layer also lacks a `(character, day)` uniqueness guarantee, so `createMany({ skipDuplicates: true })` is a no-op and idempotency rests entirely on the fragile world-level guard.

## Goals

- [ ] A character present in the highscores gets **exactly one** `DailyExperience` snapshot per calendar day — no silent holes from partial API failures.
- [ ] The seed job is **idempotent and re-run-safe**: running it again the same day backfills only the characters missing a snapshot, without duplicating existing ones.
- [ ] Partial-failure ingestion is **detected and surfaced** (stats/logs) instead of being treated as a complete run.
- [ ] Daily XP (`xpGained`) is computed deterministically as the **real signed delta** (`todayTotal − mostRecentPriorTotal`), so the stored value is stable across re-runs and a death (XP loss) is recorded honestly as a negative value.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Changing how gaps are *presented* in the web table (averaging, multi-day labels) | User decision: keep current diff-based display as-is for now. Denser ingestion resolves the visible symptom without display changes. |
| Backfilling / repairing existing historical gaps in the DB | User decision: fix forward only. Limited by what the external API can still return. |
| Increasing highscore coverage beyond the current top-20-pages window | A top player like the reported case is always within range; the bug is page-fetch reliability, not window size. Coverage tuning is a separate concern. |
| Reworking streak calculation (`calculateDynamicStreak`, cron streak logic) | Independent feature; this issue is about snapshot density and the XP value. |
| Replacing the external data source (TibiaData API) | Infrastructure decision out of band. |

---

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Web display stays diff-based and unchanged | No edits to `mapExperienceTable` gap handling | User: "keep it as is for now." Symptom is resolved by denser data. | y |
| No historical backfill migration | Schema/code fixes apply to new data only | User: "fix forward only." | y |
| A daily XP value lower than the prior snapshot is a real death loss, kept as a negative delta | `xpGained` is signed; no `max(0, …)` clamping | User: a lower value means the player died — legitimate, not an anomaly | y |
| `DailyExperience.date` becomes a day-level key (`YYYY-MM-DD`) for new rows | Store date-only going forward; enforce `@@unique([characterId, date])` | A day-level key is required for per-day uniqueness; existing full-timestamp rows differ in format so the constraint applies cleanly to new data | y (agent default, low risk) |
| Mixed `date` formats (old full-ISO, new date-only) coexist | Accepted; lexicographic ISO ordering and `startsWith(day)` / `< cutoffISO` comparisons remain correct | Fix-forward implies coexistence; ISO-8601 prefix ordering holds for both forms | y (agent default) |
| If **all** pages of a world fail, insert nothing and let a later run do the full day | Mark world failed; no partial insert | Prevents locking in an empty/partial day via the idempotency key | y (agent default) |
| Tests run via a lightweight runner over extracted pure functions | Add `node:test`/`tsx`-based unit tests in `apps/cron`; no DB required | Project has no test harness today; ingestion correctness (xp calc, day key, idempotency decisions) is pure logic that must be unit-tested per the execution contract | y (agent default — confirm in Design) |

**Open questions:** none — all resolved or logged above.

---

## User Stories

### P1: Reliable daily snapshot ingestion ⭐ MVP

**User Story**: As a TibiaRise user tracking a character, I want a snapshot recorded for every day the character is in the highscores, so my daily XP history has no false gaps.

**Why P1**: This is the root cause of the reported bug. Without it the visible symptom persists.

**Acceptance Criteria**:

1. WHEN the seed job persists snapshots for a world THEN the system SHALL create at most one `DailyExperience` row per `(characterId, calendar-day)`, enforced by a database unique constraint.
2. WHEN the seed job runs a second time on the same calendar day THEN it SHALL insert snapshots only for characters that have no snapshot for that day yet, and SHALL NOT modify or duplicate snapshots that already exist for that day (idempotent backfill).
3. WHEN a character is persisted for a day THEN its snapshot `date` SHALL be a day-level key (`YYYY-MM-DD`) derived from the run date.
4. WHEN computing `xpGained` for a snapshot THEN the value SHALL equal `todayTotal − mostRecentPriorSnapshotTotal` as a signed `BigInt` (negative when the character lost XP, e.g., death), where the prior snapshot is the most recent existing snapshot strictly before today; WHEN no prior snapshot exists THEN `xpGained` SHALL be `0n` and the snapshot SHALL still be created.

**Independent Test**: Unit-test the pure ingestion-decision functions: given a fixed highscore list, an existing-snapshot set, and a run date, assert (a) one record per character per day, (b) re-running with the same inputs yields zero new records, (c) re-running after removing one character's record yields exactly that one record, (d) `xpGained` values match the signed formula including the no-prior case and the decreased-total (death) case yielding a negative value.

---

### P2: Partial-failure resilience and visibility

**User Story**: As the maintainer, I want page-fetch failures to be retried and clearly reported, so a flaky API call doesn't silently erase a day of data.

**Why P2**: Turns "silent partial run" into a detectable, recoverable condition. Required for the gaps to actually stop, not just be deduplicated.

**Acceptance Criteria**:

1. WHEN one or more highscore pages for a world fail after the existing retry policy THEN the job SHALL record the failed page count for that world in the processing stats and log it, and SHALL classify the world result as `partial` rather than `success`.
2. WHEN a world's fetch is `partial` THEN the job SHALL still persist the characters it did retrieve (so a re-run backfills the rest via P1's idempotency), and the run summary SHALL report worlds-partial separately from worlds-failed and worlds-processed.
3. WHEN **every** page of a world fails THEN the job SHALL classify the world as `failed` and persist **no** snapshots for that world on that run.

**Independent Test**: Unit-test the world-result classifier with page-fetch outcome arrays: all-success → `success`, some-empty/failed → `partial` with correct failed count, all-failed → `failed`. Assert the persist set is empty only in the all-failed case.

---

### P3: Deterministic re-run safety net

**User Story**: As the maintainer, I want the world-level "already processed" short-circuit to no longer be the sole idempotency mechanism, so re-runs are safe by construction.

**Why P3**: Hardening. With the unique constraint + per-character backfill (P1), the world-level guard can be removed or relaxed so partial days can complete on a later run within the same day.

**Acceptance Criteria**:

1. WHEN the seed job runs again on a day that was previously processed partially THEN it SHALL proceed to evaluate and backfill missing characters rather than skipping the entire world.
2. WHEN the seed job runs again on a day that was previously processed fully THEN the unique constraint SHALL cause zero new inserts (no errors surfaced to the caller).

**Independent Test**: With the idempotency key in place, simulate a partial first run then a full second run over the same day and assert the union of snapshots equals the full set with no duplicates.

---

## Edge Cases

- WHEN a player's reported total XP is lower than the prior snapshot (the player died) THEN `xpGained` SHALL be the real **negative** delta — this is legitimate game behavior, not an error to clamp.
- WHEN a player has no prior snapshot at all THEN a snapshot SHALL still be created with `xpGained = 0n`.
- WHEN the same player appears on multiple highscore pages within one run THEN exactly one snapshot SHALL be persisted for them that day (existing de-dup by name is preserved).
- WHEN `date` values of mixed format (old full-ISO and new day-only) exist for one character THEN ordering and diff computation in the unchanged display SHALL remain chronologically correct.
- WHEN the unique-constraint migration is applied to existing data THEN it SHALL succeed (no pre-existing duplicate `(characterId, date)` rows are expected because legacy `date` values carry distinct timestamps).

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| DXP-01 | P1: per-(character, day) uniqueness via DB constraint | Design | Pending |
| DXP-02 | P1: idempotent re-run backfill | Design | Pending |
| DXP-03 | P1: day-level `date` key | Design | Pending |
| DXP-04 | P1: deterministic signed `xpGained` formula | Design | Pending |
| DXP-05 | P2: partial-failure detection + stats | Design | Pending |
| DXP-06 | P2: persist-partial / persist-nothing-on-total-failure | Design | Pending |
| DXP-07 | P3: relax world-level skip guard for same-day backfill | Design | Pending |

**Coverage:** 7 total, 0 mapped to tasks yet, 0 unmapped.

---

## Success Criteria

- [ ] A simulated partial first run + later run on the same day produces a complete, duplicate-free set of snapshots for that day.
- [ ] `xpGained` is identical across repeated runs for the same inputs (deterministic), and a death produces a negative value.
- [ ] The run summary distinguishes processed / partial / failed worlds and reports failed-page counts.
- [ ] Unit tests for the extracted pure ingestion logic pass via the chosen runner.
- [ ] No changes to the web display; the reported character's history stops accumulating new gaps going forward.
