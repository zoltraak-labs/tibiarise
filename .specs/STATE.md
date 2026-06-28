# Project State and Decision Log

## Decision Log
* **AD-001 (2026-06-25)**: Homepage optimization. Changed raw query for top experience gainers on the homepage to avoid self-joins and `LIKE` pattern matching on the `DailyExperience` table. Switched to single-table query filtering by date range (`>=` and `<` operators) and sorting by the pre-computed `xpGained` column.
* **AD-002 (2026-06-27)**: Inverted Warm-Medieval Dark Mode. Designed a custom dark theme for the web app using inverted medieval tones (deep ink background `#0c0a08`, light paper-colored text, sage accents) since `@tibiarise/ui` only defines light/paper color variables. **Superseded by AD-004.**
* **AD-003 (2026-06-28)**: Full DS adherence sweep. The web app diverges from the imported "TibiaRise Design System" (target `ui_kits/tibiarise-app/index.html`) on fonts, radius, palette, and effects. Chose a full sweep across all 29 affected component/view files plus the foundation (globals.css + 2 route layouts), not just the shell/home. Feature spec: `.specs/features/ds-adherence-sweep/`.
* **AD-004 (2026-06-28)**: Dark mode realigned to DS palette. Keep the dark-mode toggle but retune surfaces to the DS dark values (`#16120E`/`#1E1A14`/`#252018`/`#2E2920`, sage-mid accent) per the DS tweaks-panel reference, replacing the `#0c0a08` theme from AD-002.
* **AD-005 (2026-06-28)**: Map off-palette UI to DS palette. Gamified badge tiers and the extra accent colors (gold `#c9a84c`, "magic" blue `#3b5ba5`, "tprimary" violet `#5c57f2`) are not in the DS; collapse them into sage/ink/terra + paper neutrals (positive→sage, negative/caution→terra, else→ink/paper).

## Handoff Snapshot
* **Status**: Completed Phase 5 (Party / Dashboard / Profit alignment).
* **Active Branch**: feat/design-system
* **Next Steps**: Execute Phase 6 of `.specs/features/ds-adherence-sweep/tasks.md` (Header/utils + globals purge + final gate). Gate: `scripts/check-ds-adherence.sh` + `tsc` + `next build`.
