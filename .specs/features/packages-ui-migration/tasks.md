# Package UI Migration Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user — do not proceed without it.**

---

**Design**: `.specs/features/packages-ui-migration/design.md`
**Status**: Draft

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec — confirm before Execute. Guidelines found: none — strong defaults applied.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Configuration / Styles | none | Renders correctly in light and dark mode | `apps/web/src/app/globals.css` | build gate only |
| UI Component Imports | none | Compiles successfully without imports/types errors | `apps/web/src/**/*` | `npx tsc --noEmit` |

## Parallelism Assessment

> Generated from codebase — confirm before Execute.

| Test Type | Parallel-Safe? | Isolation Model | Evidence |
| --------- | -------------- | --------------- | -------- |
| none | Yes | N/A | No test files found in workspace |

## Gate Check Commands

> Generated from codebase — confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After styling or import updates | `npx tsc --noEmit` (in `apps/web`) |
| Full | After styling or import updates | `npx tsc --noEmit` (in `apps/web`) |
| Build | After completion or cleanup | `npm run build` (in `apps/web`) |

---

## Execution Plan

### Phase 1: Foundation (Sequential)

Configuring colors and base variables.

```
T1
```

### Phase 2: Core Migration (Parallel OK)

Migrating page and component imports.

```
     ┌→ T2 ─┐
T1 ──┤      ├──→ T4
     └→ T3 ─┘
```

### Phase 3: Cleanup & Verification (Sequential)

Deleting local UI files and running compilation check.

```
T4 → T5
```

---

## Task Breakdown

### T1: Configure CSS Theme Colors

**What**: Update `apps/web/src/app/globals.css` variable declarations with `@tibiarise/ui` colors for light and dark modes.
**Where**: `apps/web/src/app/globals.css`
**Depends on**: None
**Reuses**: `@tibiarise/ui/styles.css` color variables
**Requirement**: MIGR-02

**Tools**:
- MCP: `filesystem`
- Skill: NONE

**Done when**:
- [x] globals.css variables configured with `--paper`, `--ink`, `--sage`, etc.
- [x] Custom dark mode defined using inverted medieval tones.
- [x] Tailwind class mappings verify successfully on build.

**Tests**: none
**Gate**: build

---

### T2: Migrate Page Imports [P]

**What**: Update all imports in `apps/web/src/app/` to reference `@tibiarise/ui` instead of `@/components/ui/`.
**Where**: `apps/web/src/app/**/*.tsx` (specifically `layout.tsx` and `error.tsx`)
**Depends on**: T1
**Reuses**: `@tibiarise/ui` component exports
**Requirement**: MIGR-01

**Tools**:
- MCP: `filesystem`
- Skill: NONE

**Done when**:
- [x] Imports in `layout.tsx` and `error.tsx` changed to `@tibiarise/ui`.
- [x] Application compiles without errors.

**Tests**: none
**Gate**: quick

---

### T3: Migrate Component Imports [P]

**What**: Update all imports in `apps/web/src/components/` (excluding local components/ui) to reference `@tibiarise/ui` instead of `@/components/ui/`.
**Where**: `apps/web/src/components/**/*.tsx` (excluding `apps/web/src/components/ui`)
**Depends on**: T1
**Reuses**: `@tibiarise/ui` component exports
**Requirement**: MIGR-01, MIGR-04

**Tools**:
- MCP: `filesystem`
- Skill: NONE

**Done when**:
- [x] Imports in components updated to `@tibiarise/ui`.
- [x] Form and validation component signatures verified and adjusted.
- [x] Application compiles without errors.

**Tests**: none
**Gate**: quick

---

### T4: Remove Local UI Components

**What**: Delete the local component directory `apps/web/src/components/ui/`.
**Where**: `apps/web/src/components/ui/`
**Depends on**: T2, T3
**Reuses**: None
**Requirement**: MIGR-03

**Tools**:
- MCP: `filesystem`
- Skill: NONE

**Done when**:
- [x] Local `apps/web/src/components/ui/` directory and files deleted.

**Tests**: none
**Gate**: build

---

### T5: Final Verification Build

**What**: Build the Next.js web application to verify that all code compiles cleanly and layouts render correctly.
**Where**: `apps/web`
**Depends on**: T4
**Reuses**: None
**Requirement**: MIGR-04

**Tools**:
- MCP: `filesystem`
- Skill: NONE

**Done when**:
- [x] `npm run build` runs successfully in `apps/web` with no errors.

**Tests**: none
**Gate**: build

---

## Parallel Execution Map

```
Phase 1 (Sequential):
  T1 (Configure CSS theme colors)

Phase 2 (Parallel):
  T1 complete, then:
    ├── T2 (Migrate page imports) [P]
    └── T3 (Migrate component imports) [P]

Phase 3 (Sequential):
  T2 and T3 complete, then:
    T4 (Remove local UI components) ──→ T5 (Final verification build)
```

**Parallelism constraint:** Tasks T2 and T3 are marked `[P]` because they modify disjoint sets of files (`apps/web/src/app` vs `apps/web/src/components`) and have no shared state or inter-dependencies.

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: Configure CSS theme | 1 file modification | ✅ Granular |
| T2: Migrate page imports | 3 files modification | ✅ Granular |
| T3: Migrate component imports | ~15 files modification | ✅ Granular (imports-only changes) |
| T4: Remove local UI | folder deletion | ✅ Granular |
| T5: Final verification | build command execution | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | None | ✅ Match |
| T2 | T1 | T1 ──→ T2 | ✅ Match |
| T3 | T1 | T1 ──→ T3 | ✅ Match |
| T4 | T2, T3 | T2, T3 ──→ T4 | ✅ Match |
| T5 | T4 | T4 ──→ T5 | ✅ Match |

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1 | Configuration / Styles | none | none | ✅ OK |
| T2 | UI Component Imports | none | none | ✅ OK |
| T3 | UI Component Imports | none | none | ✅ OK |
| T4 | None | none | none | ✅ OK |
| T5 | None | none | none | ✅ OK |
