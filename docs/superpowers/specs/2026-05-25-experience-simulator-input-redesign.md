# Experience Simulator — Input Redesign

**Date:** 2026-05-25  
**File:** `apps/web/src/views/experience-simulator.tsx`

## Problem

Three slider + input pairs. Sliders are noisy and redundant. Bug: goalLevel input resets mid-typing because `onChange` clamps on every keystroke — intermediate values like `"5"` (while typing `"500"`) get clamped to `currentLevel + 1`.

## Solution

Remove all sliders. Replace with inputs-only using blur-commit pattern.

## State Design

**Numeric state** (source of truth for calculations — unchanged):
- `currentLevel: number` — default 300
- `goalLevel: number` — default 400
- `dailyExperience: number` — default 5_000_000

**String display state** (raw input while typing):
- `currentLevelInput: string`
- `goalLevelInput: string`
- `dailyXpInput: string`

Sync: initialize string states from numeric defaults. After blur-commit, sync string back to clean formatted value.

## Input Behavior

**`onChange`** → update string state only. No parsing, no clamping.

**`onBlur` and `onKeyDown` (Enter)** → parse string → clamp → commit to numeric state → sync string to clean value.

Constraints:
- `currentLevel`: 1 – 2000
- `goalLevel`: (currentLevel + 1) – 2000
- `dailyExperience`: ≥ 0 (no upper clamp)

Empty or NaN input on blur → revert string to current numeric value.

## Remove

- All 3 `<input type="range">` elements (lines 135–146, 168–179, 201–213)
- Range min/max label rows below each slider
- `useEffect` at lines 26–30 (goalLevel sync — replaced by onBlur clamping)

## Layout

Inputs stay in current position (right side of label row). Section becomes vertically tighter without sliders. Add small helper text under each input:
- Current Level: `1 – 2000`
- Goal Level: `> current level`
- Daily XP: `XP per day`

No other layout changes.

## Files Touched

- `apps/web/src/views/experience-simulator.tsx` — only file changed
