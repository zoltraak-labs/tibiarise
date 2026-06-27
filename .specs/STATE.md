# Project State and Decision Log

## Decision Log
* **AD-001 (2026-06-25)**: Homepage optimization. Changed raw query for top experience gainers on the homepage to avoid self-joins and `LIKE` pattern matching on the `DailyExperience` table. Switched to single-table query filtering by date range (`>=` and `<` operators) and sorting by the pre-computed `xpGained` column.
* **AD-002 (2026-06-27)**: Inverted Warm-Medieval Dark Mode. Designed a custom dark theme for the web app using inverted medieval tones (deep ink background `#0c0a08`, light paper-colored text, sage accents) since `@tibiarise/ui` only defines light/paper color variables.

## Handoff Snapshot
* **Status**: Completed and verified the shared UI package and color migration feature.
* **Active Branch**: feat/design-system
* **Next Steps**: Merge branch `feat/design-system` to main. Ready for deployment.
