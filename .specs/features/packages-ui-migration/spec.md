# Package UI Migration Specification

## Problem Statement

The web application (`@tibiarise/web`) currently uses its own local set of UI components (`apps/web/src/components/ui/`) and a cool slate/blue color palette, while the shared package `@tibiarise/ui` defines a custom medieval-styled design system with ink/paper/sage/terra colors. To achieve brand consistency, reduce code duplication, and simplify UI maintenance, the web application must be adjusted to use components and colors from `@tibiarise/ui`.

## Goals

- [ ] Eliminate code duplication by replacing local UI components with exports from `@tibiarise/ui`.
- [ ] Align the web application's CSS theme variables (`--background`, `--foreground`, `--primary`, etc.) with the `@tibiarise/ui` ink/paper color palette.
- [ ] Maintain support for light and dark modes, styling dark mode with inverted warm/medieval tones.
- [ ] Ensure all existing pages, forms, and tables render correctly without layout regression or typescript/compilation errors.

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature     | Reason         |
| ----------- | -------------- |
| Adding new components to `@tibiarise/ui` | This is a migration task; any new component development should be done separately. |
| Redesigning layouts or page structures | Only component imports and color themes are being changed, not the page content. |

---

## Assumptions & Open Questions

Every ambiguity is resolved or recorded here — nothing is left silently unclear.

| Assumption / decision | Chosen default  | Rationale | Confirmed? |
| --------------------- | --------------- | --------- | ---------- |
| Dark Mode Styling | We will implement a custom dark theme using inverted medieval tones (deep ink background `#0c0a08`, paper-colored text, sage accents) since `@tibiarise/ui` only defines light/paper color variables. | `@tibiarise/ui` lacks a dark mode theme, so we must define one in `apps/web/src/app/globals.css` that respects the brand colors. | [n] |
| Import Path | All component imports will be from the root `@tibiarise/ui` package (e.g. `import { Button } from "@tibiarise/ui"`) because `@tibiarise/ui` is configured to export all components from its entry index.ts. | Sub-path imports (like `@tibiarise/ui/components/Button`) are not exported in the package exports config and will fail. | [y] |

---

## User Stories

### P1: Component Import Migration ⭐ MVP

**User Story**: As a developer, I want to use UI components from `@tibiarise/ui` in the web application so that I write less duplicate code and build on a shared, single source of truth.

**Why P1**: This is the core requirement of the migration to remove the duplicated local components.

**Acceptance Criteria**:

1. WHEN importing any standard UI component (Button, Card, Table, Dialog, etc.) in the web application THEN the import SHALL refer to `@tibiarise/ui` instead of `@/components/ui/`.
2. WHEN the import migration is completed THEN all local component files in `apps/web/src/components/ui/` SHALL be removed.
3. WHEN running the TypeScript check (`tsc`) in the web application THEN it SHALL compile without any errors related to component imports.

**Independent Test**: Running `npm run build` or `npx tsc --noEmit` in `apps/web` compiles successfully after deleting `apps/web/src/components/ui`.

---

### P1: Color Theme Alignment ⭐ MVP

**User Story**: As a user, I want the web application to display the warm medieval fantasy brand colors (ink, paper, sage) so that the visual appearance is consistent with our brand identity.

**Why P1**: Ensures the application looks correct when using the components from `@tibiarise/ui`.

**Acceptance Criteria**:

1. WHEN rendering the application in light mode THEN the background SHALL be a warm paper tone (`var(--paper)`) and the text SHALL be a deep ink tone (`var(--ink)`), matching the core theme of `@tibiarise/ui`.
2. WHEN rendering the application in dark mode THEN the theme SHALL use inverted medieval tones (background as dark ink, text as light paper) to maintain dark mode readability while preserving the brand aesthetic.
3. WHEN using Tailwind color classes (like `bg-background`, `text-foreground`, `bg-primary`, `border-border`) THEN they SHALL map correctly to the updated CSS variables.

**Independent Test**: Open the application locally, check that the light mode background is warm paper (`#F6F4F0`) and the dark mode background is deep ink (`#0c0a08`), and inspect components to ensure no slate/blue styling remains.

---

## Edge Cases

- WHEN a component is used in a form with React Hook Form THEN validation and error states SHALL render correctly with `@tibiarise/ui` Form/Input/Label components.
- WHEN a component in `@tibiarise/ui` has a different signature (e.g. Card background prop or TableRow highlighted prop) THEN the web app integration SHALL update its usage to match the `@tibiarise/ui` properties.

---

## Requirement Traceability

Each requirement gets a unique ID for tracking across design, tasks, and validation.

| Requirement ID | Story                       | Phase  | Status  |
| -------------- | --------------------------- | ------ | ------- |
| MIGR-01        | P1: Component Import Migration | Design | Verified |
| MIGR-02        | P1: Color Theme Alignment   | Design | Verified |
| MIGR-03        | P1: Remove Local UI Components| Design | Verified |
| MIGR-04        | P1: Form and Edge Integration| Design | Verified |

**ID format:** `MIGR-[NUMBER]`

**Status values:** Pending → In Design → In Tasks → Implementing → Verified

**Coverage:** 4 total, 4 mapped to tasks, 0 unmapped ✅

---

## Success Criteria

How we know the feature is successful:

- [x] All page layouts and dialogs render correctly with the medieval ink/paper style in both light and dark themes.
- [x] No local copy of standard UI components exists in `apps/web/src/components/ui`.
- [x] Next.js build runs and succeeds without errors.
