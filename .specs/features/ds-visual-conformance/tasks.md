# Tasks — DS Visual Conformance

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user — do not proceed without it.**

---

**Design**: Skipped (straightforward design-system token swaps and layout conformance matching existing page-header and layout rules)
**Status**: Done

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec — confirm before Execute. Guidelines found: none — strong defaults applied.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Web Views / Components | none | — (build gate only) | — | build gate only |

## Parallelism Assessment

> Generated from codebase — confirm before Execute.

| Test Type | Parallel-Safe? | Isolation Model | Evidence |
| --------- | -------------- | --------------- | -------- |
| none | Yes | N/A | No automated tests in repo |

## Gate Check Commands

> Generated from codebase — confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with layout changes | `npx tsc --noEmit --project apps/web/tsconfig.json` |
| Full | After tasks with complex logic | `npm run lint` |
| Build | After phase completion or final task | `npm run build` |

---

## Execution Plan

### Phase 1: High Priority Tools (Sequential)

These tasks address the highest violation counts in tool views.

```
T1 → T2 → T3
```

### Phase 2: Boss & Character Views (Parallel OK)

These tasks cover boss tools and character detail/profile screens.

```
     ┌→ T4 [P]
T3 ──┼→ T5 [P] ──→ T6
     └→ T6 [P]
```

### Phase 3: Dashboard & Character Lists (Sequential)

These tasks address internal dashboard views.

```
T6 → T7 → T8 → T9
```

### Phase 4: Settings, Rankings, and Home (Sequential)

These tasks complete the sweep.

```
T9 → T10 → T11 → T12
```

---

## Task Breakdown

### T1: [Loot Split Visual Conformance]

**What**: Update Loot Split view to follow the DS grid layout, paper-2 container, paste button, dropzone, and oklch adjustment colors.
**Where**: `apps/web/src/views/tools/loot-split.tsx`
**Depends on**: None
**Reuses**: Page header style and DS token references
**Requirement**: Priority 2 in spec.md

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] Header typography and color updated (`text-ink-3` breadcrumbs, `text-ink` title)
- [x] 2-column layout matches `grid grid-cols-[420px_1fr]`
- [x] Paste button updated to `bg-ink text-paper`
- [x] Table headers follow `font-mono text-[9px] uppercase text-ink-4`
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(tools): conform loot split view to design system` (`6e9734b`)

---

### T2: [Charm Finder Visual Conformance]

**What**: Update Charm Finder view to replace shadcn cards with flat DS paper containers, roundings, and typefaces.
**Where**: `apps/web/src/views/tools/charm-finder.tsx`
**Depends on**: T1
**Reuses**: Existing view styling
**Requirement**: Priority 1 in spec.md

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] All card containers updated to `bg-paper-2 border border-border rounded-md`
- [x] Font size, colors, and margins follow DS rules
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(tools): conform charm finder view to design system` (`32e738f`)

---

### T3: [XP Simulator Visual Conformance]

**What**: Update Experience Simulator view to replace legacy theme colors and utility classes with DS equivalents.
**Where**: `apps/web/src/views/experience-simulator.tsx`
**Depends on**: T2
**Reuses**: Existing views
**Requirement**: Priority 3 in spec.md

**Done when**:
- [x] Removed `bg-card` and `rounded-xl` in favor of DS equivalents
- [x] Colors conform to ink/paper/sage/terra palette
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(tools): conform xp simulator view to design system` (`cb7b888`)

---

### T4: [Boss Companion & Boss Room Visual Conformance] [P]

**What**: Conform Boss Companion and Boss Room views to the flat design system style.
**Where**: `apps/web/src/views/tools/boss-companion.tsx`, `apps/web/src/views/tools/boss-room.tsx`
**Depends on**: T3
**Requirement**: Priorities 4 & 5 in spec.md

**Done when**:
- [x] Header sections and panels use `bg-paper-2` and hairline borders
- [x] Status indicators use DS colors (sage for active, terra/neutral for others)
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(tools): conform boss companion and boss room views to design system` (`8396006`)

---

### T5: [Compare Characters Visual Conformance] [P]

**What**: Update Compare Characters view to replace non-DS tokens (rose, primary colors) with DS tokens.
**Where**: `apps/web/src/views/compare-characters.tsx`
**Depends on**: T3
**Requirement**: Priority 6 in spec.md

**Done when**:
- [x] Layout uses flat paper cards and tabular data formatting
- [x] Off-palette color classes are removed or replaced
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(tools): conform compare characters view to design system` (`790ebba`)

---

### T6: [Character Sub-components Visual Conformance] [P]

**What**: Conform character XP, stats, badges, and progress log components.
**Where**: `apps/web/src/components/characters/xp-hero-stat.tsx`, `apps/web/src/components/characters/character-information.tsx`, `apps/web/src/components/characters/character-table-experience.tsx`, `apps/web/src/components/characters/progress-timeline.tsx`, `apps/web/src/components/characters/badges.tsx`, `apps/web/src/components/progress/progress-log.tsx`
**Depends on**: T3
**Requirement**: Priority 15 in spec.md

**Done when**:
- [x] Sage styling added to `xp-hero-stat.tsx` numbers and badges
- [x] Progress bars and badges conform to standard token palette
- [x] Alternating rows in tables use `bg-paper-2` / `bg-paper-3`
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(components): conform character sub-components to design system` (`b33b786`)

---

### T7: [My Characters Visual Conformance]

**What**: Update My Characters view to match the grid-cards layout, sage avatar, and rounded-sm inputs.
**Where**: `apps/web/src/views/dashboard/characters.tsx`
**Depends on**: T4, T5, T6
**Requirement**: Priority 7 in spec.md

**Done when**:
- [x] Grid layout and components use standard `bg-paper-2 border border-border rounded-md`
- [x] Mini-grids and chips updated to `bg-paper-3 border border-border rounded-sm`
- [x] Add character button and slot styled as per DS specs
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(dashboard): conform my characters view to design system` (`61fbc02`)

---

### T8: [Profit Manager Visual Conformance]

**What**: Conform Profit Manager metrics cards, Select dropdown, Dialog components, and table formatting.
**Where**: `apps/web/src/views/dashboard/profit-manager.tsx`
**Depends on**: T7
**Requirement**: Priority 8 in spec.md

**Done when**:
- [x] Metric cards use `bg-paper-2 border border-border rounded-md p-[18px_20px]`
- [x] Dropdowns use `bg-paper-2 border-border-strong`
- [x] Alternating table rows use paper-2 and paper-3
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(dashboard): conform profit manager view to design system` (`a5ba14a`)

---

### T9: [Party List & Party Invite Visual Conformance]

**What**: Clean up Party List view and Party Invite view styling (avatar stack, footer buttons, copy field).
**Where**: `apps/web/src/views/dashboard/party-list.tsx`, `apps/web/src/views/dashboard/party-invite.tsx`
**Depends on**: T8
**Requirement**: Priorities 9 & 13 in spec.md

**Done when**:
- [x] Party card border-strong on hover added
- [x] Overlapping sage-light circles avatar stack styled with 28px width
- [x] Buttons updated to DS primary and secondary styles
- [x] Copy field styling in invite page updated
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(dashboard): conform party list and party invite views to design system` (`7efff0f`)

---

### T10: [Settings Visual Conformance]

**What**: Realign Settings view typography and controls (danger colors to terra, toggle background).
**Where**: `apps/web/src/views/dashboard/settings.tsx`
**Depends on**: T9
**Requirement**: Priority 10 in spec.md

**Done when**:
- [x] Text colors updated to ink scale
- [x] Toggle uses `bg-sage` (on) and `bg-paper-3` (off)
- [x] Danger actions use terra background or text
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(dashboard): conform settings view to design system` (`392f2d8`)

---

### T11: [World Rankings Visual Conformance]

**What**: Conform World Rankings view elements, rank colors, and vocation badges.
**Where**: `apps/web/src/views/experience-by-world.tsx`
**Depends on**: T10
**Requirement**: Priority 11 in spec.md

**Done when**:
- [x] Table headers follow the mono style
- [x] Rank numbers use `text-sage font-medium` for top 3, `text-ink-4` for others
- [x] Vocation badges use neutral `bg-paper-3 text-ink-2` style
- [x] Quick gate check passes: `npx tsc --noEmit --project apps/web/tsconfig.json`

**Tests**: none
**Gate**: quick
**Commit**: `style(world): conform world rankings view to design system` (`9fc9d08`)

---

### T12: [Tools Home & Dashboard Home Visual Conformance]

**What**: Conform the dashboard homepage and the tools list view.
**Where**: `apps/web/src/views/dashboard/dashboard.tsx`, `apps/web/src/views/tools/tools.tsx`
**Depends on**: T11
**Requirement**: Priorities 12 & 14 in spec.md

**Done when**:
- [x] Card hover changes only the border color (no title color change)
- [x] Icon circles use `bg-sage-light` and `text-sage`
- [x] New badge styled with ink-paper pill
- [x] Build gate check passes: `npm run build`

**Tests**: none
**Gate**: build
**Commit**: `style(views): conform tools home and dashboard home to design system` (`9cc76b7`)

---

## Parallel Execution Map

Visual representation of task ordering within phases (`[P]` = order-free, no inter-task dependency):

```
Phase 1 (Sequential):
  T1 ──→ T2 ──→ T3

Phase 2 (Parallel):
  T3 complete, then:
    ├── T4 [P]
    ├── T5 [P]  } Can run simultaneously
    └── T6 [P]

Phase 3 (Sequential):
  T6 complete, then:
    T7 ──→ T8 ──→ T9

Phase 4 (Sequential):
  T9 complete, then:
    T10 ──→ T11 ──→ T12
```

---

## Task Granularity Check

| Task | Scope | Status |
| --- | --- | --- |
| T1: Loot Split | 1 view file | ✅ Granular |
| T2: Charm Finder | 1 view file | ✅ Granular |
| T3: XP Simulator | 1 view file | ✅ Granular |
| T4: Boss Views | 2 related files | ✅ Cohesive |
| T5: Compare | 1 view file | ✅ Granular |
| T6: Character sub-components | 6 related components | ✅ Cohesive sweep |
| T7: My Characters | 1 view file | ✅ Granular |
| T8: Profit Manager | 1 view file | ✅ Granular |
| T9: Party views | 2 related views | ✅ Cohesive |
| T10: Settings | 1 view file | ✅ Granular |
| T11: World Rankings | 1 view file | ✅ Granular |
| T12: Homes | 2 view files | ✅ Cohesive |

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | None | ✅ Match |
| T2 | T1 | T1 ──→ T2 | ✅ Match |
| T3 | T2 | T2 ──→ T3 | ✅ Match |
| T4 | T3 | T3 ──→ T4 | ✅ Match |
| T5 | T3 | T3 ──→ T5 | ✅ Match |
| T6 | T3 | T3 ──→ T6 | ✅ Match |
| T7 | T4, T5, T6 | T6 ──→ T7 (since T6 is the last in phase 2) | ✅ Match |
| T8 | T7 | T7 ──→ T8 | ✅ Match |
| T9 | T8 | T8 ──→ T9 | ✅ Match |
| T10 | T9 | T9 ──→ T10 | ✅ Match |
| T11 | T10 | T10 ──→ T11 | ✅ Match |
| T12 | T11 | T11 ──→ T12 | ✅ Match |

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1-T12 | Web Views / Components | none | none | ✅ OK |

---

## Task Verification Standards

Every task MUST follow the `Done when` + `Tests` + `Gate` fields defined in the **Task Breakdown** above. Each task will run the designated gate check command to verify formatting, compilation, and styling changes.
