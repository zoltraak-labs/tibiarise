# Homepage Database Freeze Fix Specification

## Problem Statement

The homepage initialization of TibiaRise is critically slow (with a Largest Contentful Paint of 8.9 seconds and potential freezing), caused by an inefficient self-join query using a `LIKE` pattern match on the `DailyExperience` table (which contains over 15 million rows). This locks connection pool clients and degrades database performance.

## Goals

- [ ] Optimize the top experience gainers query on the homepage to avoid self-joins and `LIKE` pattern queries.
- [ ] Bring overall homepage server actions latency below 400ms.
- [ ] Prevent connection pool starvation and database freezing.

## Out of Scope

| Feature | Reason |
| --- | --- |
| Full redesign of the homepage | Creep prevention; focus strictly on performance and database query optimization. |

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Use pre-computed `xpGained` | Yes, query `xpGained` instead of calculating `d1.value - d2.value` via self-join | `xpGained` is already computed and stored during daily updates, rendering self-join unnecessary. | Yes |
| Use range-based date query | Yes, filter by `date >= latestDay AND date < latestDayNext` | Using exact range boundaries leverages the B-tree index on the `date` text field, avoiding full scans caused by `LIKE` wildcards. | Yes |

---

## User Stories

### P1: Optimize Top Gainers Query ⭐ MVP

**User Story**: As a TibiaRise user, I want the homepage to load instantly so that I can see the community status and gainers without delay.

**Acceptance Criteria**:

1. WHEN the homepage requests the top experience gainers, THEN the system SHALL query `DailyExperience` filtering by the latest day range using `>=` and `<` operators.
2. WHEN the homepage requests the top experience gainers, THEN the system SHALL order by the pre-computed `xpGained` column and select the top 3, avoiding any self-join.
3. WHEN the homepage server action executes, THEN the execution time of the database queries SHALL be verified to be under 400ms combined.

**Independent Test**:
Run the performance benchmark script against the database and verify the query executes in < 400ms.

---

## edge Cases

- WHEN there are no daily experience records for the day, THEN system SHALL fallback gracefully returning empty gainers.
- WHEN a character has negative `xpGained`, THEN system SHALL still order by `xpGained` desc, showing the top positive gainers first.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| --- | --- | --- | --- |
| HP-DB-01 | P1: Optimize Top Gainers Query | Execute | Verified |

**Coverage**: 1 total, 1 mapped to tasks, 0 unmapped
