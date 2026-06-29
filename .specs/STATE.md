# Project State and Decision Log

## Decision Log
* **AD-001 (2026-06-25)**: Homepage optimization. Changed raw query for top experience gainers on the homepage to avoid self-joins and `LIKE` pattern matching on the `DailyExperience` table. Switched to single-table query filtering by date range (`>=` and `<` operators) and sorting by the pre-computed `xpGained` column.
* **AD-002 (2026-06-27)**: Inverted Warm-Medieval Dark Mode. Designed a custom dark theme for the web app using inverted medieval tones (deep ink background `#0c0a08`, light paper-colored text, sage accents) since `@tibiarise/ui` only defines light/paper color variables. **Superseded by AD-004.**
* **AD-003 (2026-06-28)**: Full DS adherence sweep. The web app diverges from the imported "TibiaRise Design System" (target `ui_kits/tibiarise-app/index.html`) on fonts, radius, palette, and effects. Chose a full sweep across all 29 affected component/view files plus the foundation (globals.css + 2 route layouts), not just the shell/home. Feature spec: `.specs/features/ds-adherence-sweep/`.
* **AD-004 (2026-06-28)**: Dark mode realigned to DS palette. Keep the dark-mode toggle but retune surfaces to the DS dark values (`#16120E`/`#1E1A14`/`#252018`/`#2E2920`, sage-mid accent) per the DS tweaks-panel reference, replacing the `#0c0a08` theme from AD-002.
* **AD-005 (2026-06-28)**: Map off-palette UI to DS palette. Gamified badge tiers and the extra accent colors (gold `#c9a84c`, "magic" blue `#3b5ba5`, "tprimary" violet `#5c57f2`) are not in the DS; collapse them into sage/ink/terra + paper neutrals (positive→sage, negative/caution→terra, else→ink/paper).

* **AD-006 (2026-06-29)**: Page header DS conformance sweep. Six public views (tools, loot-split, charm-finder, compare-characters, boss-companion, experience-simulator) have page headers (breadcrumb + title + subtitle) deviating from the DS pattern (30px medium h1, mono 12px subtitle, inline mono breadcrumb with sage links). Character-profile was fixed in this session as the reference. Feature spec: `.specs/features/page-header-ds-conformance/`.

* **AD-007 (2026-06-29)**: Party & My Characters UI adjustments. Three screens diverge from the design spec: party cards lack Invite button, party dashboard header lacks Loot Split button, and the My Characters page uses a two-state table flow instead of the grid-cards-always-visible pattern. Keeping verification code flow; only changing layout. Feature spec: `.specs/features/party-mycharacters-ui-adjustments/`. Also updating `MyCharactersScreen.jsx` in the UI kit to reflect the 3-step verification modal.

## Handoff Snapshot
* **Status**: Party & My Characters UI adjustments (AD-007) implemented. T1–T4 completed and verified successfully. T5 was skipped per user request.
* **Active Branch**: feat/design-system
* **Next Steps**: Run independent feature-level validation, generate validation.md report, and conclude.
