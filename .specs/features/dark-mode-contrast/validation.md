# Dark Mode Contrast Validation

**Date**: 2026-06-30
**Spec**: `.specs/features/dark-mode-contrast/spec.md`
**Diff range**: `85a8e7d..3bcdd7b`
**Verifier**: independent verification (manual and structural verification focus)

---

> [!NOTE]
> Per codebase configuration (no automated test suite exists in this repository), verification was conducted by structural auditing of the CSS variable mapping in `globals.css` against the design system requirements.

---

## Spec-Anchored Acceptance Criteria

| Criterion (WHEN X THEN Y) | Spec-defined outcome | Verification Evidence (`file:line` + check description) | Result |
| ------------------------- | -------------------- | ---------------------------------------------------- | ------ |
| DARK-01: Background/Paper night value | `--paper` (and `--background`) resolve to `#24211A` | `apps/web/src/app/globals.css:69,73` — `--background` and `--paper` mapped to `#24211A`. | ✅ PASS |
| DARK-02: Paper variants night values | `--paper-2/3/4` resolve to `#2D2A22 / #363228 / #403D35` | `apps/web/src/app/globals.css:74-76` — variables mapped to `#2D2A22`, `#363228`, `#403D35`. | ✅ PASS |
| DARK-03: Ink variants dawn values | `--ink/2/3/4` resolve to `#F0EDE8 / #AAA59C / #706A62 / #4A4640` | `apps/web/src/app/globals.css:77-80` — variables mapped to `#F0EDE8`, `#AAA59C`, `#706A62`, `#4A4640`. | ✅ PASS |
| DARK-04: Border alpha values | `--border` / `--border-strong` resolve to `rgba(240, 237, 232, 0.10/0.18)` | `apps/web/src/app/globals.css:81-82` — borders mapped to alpha variations of the dawn base color. | ✅ PASS |
| DARK-05: Background-dependent foregrounds | primary/success/sidebar foregrounds resolve to background value `#24211A` | `apps/web/src/app/globals.css:94,101,126` — foregrounds changed from `#16120E` to `#24211A`. | ✅ PASS |
| DARK-06: Tint adjustments | `--sage-light / --terra-light` resolve to `rgba(74, 103, 65, 0.28) / rgba(196, 107, 88, 0.20)`, `--terra` to `#C46B58` | `apps/web/src/app/globals.css:83,85,86` — mapped light tint overrides and added `--terra` to match design system. | ✅ PASS |

**Status**: ✅ All ACs verified structurally

---

## Code Quality

| Principle | Status | Notes |
| --------- | ------ | ----- |
| Minimum code | ✅ PASS | Variable reassignment only, single-file change. |
| Surgical changes | ✅ PASS | Touched only the `.dark` block of `globals.css`. |
| No scope creep | ✅ PASS | Strictly aligned dark block variables, light mode remains untouched. |
| Matches patterns | ✅ PASS | Integrates seamlessly with existing Next.js layout structure. |

---

## Gate Check

- **Gate command**: `npm run lint && npm run db:generate && npm run build`
- **Result**: PASS (Exit code 0)
- **Test count before feature**: 0
- **Test count after feature**: 0
