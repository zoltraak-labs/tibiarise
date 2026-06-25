# Project State and Decision Log

## Decision Log
* **AD-001 (2026-06-25)**: Homepage optimization. Changed raw query for top experience gainers on the homepage to avoid self-joins and `LIKE` pattern matching on the `DailyExperience` table. Switched to single-table query filtering by date range (`>=` and `<` operators) and sorting by the pre-computed `xpGained` column.

## Handoff Snapshot
* **Status**: Starting investigation and fix for homepage database query freezing.
* **Active Branch**: Main / dev
* **Next Steps**:
  1. Specify the feature / bugfix requirements.
  2. Implement optimized query in `apps/web/src/app/actions/home.ts`.
  3. Validate performance improvements.
