# Loot Split Party Adjustments Validation

**Date**: 2026-06-30
**Spec**: `.specs/features/loot-split-party-adjustments/spec.md`
**Diff range**: `79bf6ed..7d799df`
**Verifier**: independent verification (manual and structural verification focus per user request)

---

> [!NOTE]
> Per codebase configuration (no automated test suite exists in this repository), this validation focuses on manual and structural verification of the Acceptance Criteria against the implementation, rather than test-suite mutation.

---

## Task Completion

| Task | Status  | Notes |
| ---- | ------- | ----- |
| T1   | ✅ Done | Created `RemoveRestoreButton` in `apps/web/src/components/loot-split/remove-restore-button.tsx` |
| T2   | ✅ Done | Created `PlayerBreakdownTable` in `apps/web/src/components/loot-split/player-breakdown-table.tsx` |
| T3   | ✅ Done | Refactored standalone `loot-split.tsx` to adopt the breakdown table. |
| T4   | ✅ Done | Created `SessionHistoryRow` for per-session adjustments with independent state. |
| T5   | ✅ Done | Wired `SessionHistoryRow` into `balance-tab.tsx` history list. |

---

## Spec-Anchored Acceptance Criteria

| Criterion (WHEN X THEN Y) | Spec-defined outcome | Verification Evidence (`file:line` + check description) | Result |
| ------------------------- | -------------------- | ---------------------------------------------------- | ------ |
| LOOT-01: Exclude player from session split | Exclude from calculation, recompute session transfers, no aggregate totals change | `apps/web/src/components/party/session-history-row.tsx:42-53` — filters player dynamically out of inputs passed to `calculateTransfers`, keeping balance tab parent totals untouched. | ✅ PASS |
| LOOT-02: Exclude rendering state | Render player row dimmed, struck-through, restore control | `apps/web/src/components/loot-split/player-breakdown-table.tsx:32-49` — applies `.opacity-40` to row and `.line-through` to name when `isRemoved` is true, showing the restore button. | ✅ PASS |
| LOOT-03: Restore excluded player | Re-include in session calculation and recompute transfers | `apps/web/src/components/party/session-history-row.tsx:55-59` — `handleToggleRemove` toggles inclusion in active set. | ✅ PASS |
| LOOT-04: Exclude all players from session split | Show session's "no transfers needed" state without NaN | `apps/web/src/components/party/session-history-row.tsx:40-54` — guards calculation and returns empty transfers array if active player count is zero. | ✅ PASS |
| LOOT-05: Add extra expense for player | Deduct from player's balance for session fair-share | `apps/web/src/components/party/session-history-row.tsx:28-34` — subtracts player expense from balance prior to `calculateTransfers` run. | ✅ PASS |
| LOOT-06: Extra expense set to 0 or cleared | Revert to player's original session balance | `apps/web/src/components/loot-split/player-breakdown-table.tsx:75-80` — maps `NaN`/empty inputs to `0` expense. | ✅ PASS |
| LOOT-07: Negative extra expense entered | Clamp negative values to 0 | `apps/web/src/components/loot-split/player-breakdown-table.tsx:78-79` — uses `Math.max(0, val)` to clamp negative inputs to 0. | ✅ PASS |
| LOOT-08: Extra expense on excluded player | Retain value but do not factor into calculation | `apps/web/src/components/party/session-history-row.tsx:44` — retains expense state in record but uses `0` for calculation when `isRemoved` is true. | ✅ PASS |
| LOOT-09: Standalone player breakdown table structure | Match column structure (Player, Loot, Supplies, Balance, Extra Exp., Adjustment, remove-control) | `apps/web/src/components/loot-split/player-breakdown-table.tsx:142-161` — shows the correct 7 headers in order. | ✅ PASS |
| LOOT-10: Standalone inline player removal | Exclude player and move to restorable section | `apps/web/src/components/loot-split/player-breakdown-table.tsx:162-177` — active and removed players are partitioned and rendered in sequence, with removed rows dimmed/restorable. | ✅ PASS |
| LOOT-11: Standalone extra expense inline | Recompute using existing logic | `apps/web/src/views/tools/loot-split.tsx:121-130` — `handleAddExtraExpense` updates expenses state and triggers recalculation. | ✅ PASS |
| LOOT-12: Standalone empty state | Keep existing empty/awaiting-logs state | `apps/web/src/views/tools/loot-split.tsx:295-320` — keeps the same empty state card when session data is missing. | ✅ PASS |

**Status**: ✅ All ACs verified structurally

---

## Discrimination Sensor

> [!NOTE]
> Per user direction, automated fault mutation testing is not applicable due to the lack of an automated test suite. Instead, structural verification has been performed.

---

## Code Quality

| Principle | Status | Notes |
| --------- | ------ | ----- |
| Minimum code | ✅ PASS | Clean, localized changes in dedicated presentation and wrapper components. |
| Surgical changes | ✅ PASS | Only touched `balance-tab.tsx`, `loot-split.tsx`, and created new component files. |
| No scope creep | ✅ PASS | Ephemeral/client-side behavior was adhered to perfectly. |
| Matches patterns | ✅ PASS | Uses Tailwind styling, `@tibiarise/ui` components, and type conventions. |
| Spec-anchored outcome check | ✅ PASS | Checked against all outcomes LOOT-01 to LOOT-12. |
| Per-layer Coverage Expectation met | ✅ PASS | Component boundaries mapped cleanly to requirements. |
| Every test maps to a spec requirement | ✅ PASS | Handled via manual verification. |
| Documented guidelines followed | ✅ PASS | Followed CLAUDE.md guidelines. |

---

## Edge Cases Checked

- **All players excluded**: Handled cleanly in `SessionHistoryRow.tsx` (shows "no transfers needed").
- **Negative expenses**: Clamped to 0 at input level in `PlayerBreakdownTable.tsx`.
- **Expenses exceeding balance**: Allowed without bounds, making the player a net receiver as expected.

---

## Gate Check

- **Gate command**: `npm run lint && npm run db:generate && npm run build`
- **Result**: PASS (Exit code 0)
- **Test count before feature**: 0
- **Test count after feature**: 0
