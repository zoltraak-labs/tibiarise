# Package UI Migration Design

**Spec**: `.specs/features/packages-ui-migration/spec.md`
**Status**: Approved

---

## Architecture Overview

The migration shifts the source of all standard UI components from local workspace files in `apps/web/src/components/ui/` to the shared package `@tibiarise/ui` defined in `packages/ui/`. 

```mermaid
graph TD
    subgraph apps/web
        App[Web Views & Pages] -->|Imports| LocalUI[local src/components/ui/* - DELETED]
        App -->|Global CSS| GlobalsCSS[src/app/globals.css]
    end
    subgraph packages/ui
        SharedUI[Shared components/ - Button, Card, etc.]
        Styles[packages/ui/src/styles.css]
    end
    App -->|New Imports| SharedUI
    GlobalsCSS -->|@import| Styles
```

### Theme Variables Mapping
To apply the warm medieval palette to the entire application layout (not just inside individual components), the CSS variables in `apps/web/src/app/globals.css` will be mapped to the `@tibiarise/ui` tokens as follows:

| CSS Variable | Light Mode Value (Tibiarise UI core) | Dark Mode Value (Custom Inverted Medieval) |
| ------------ | ------------------------------------- | ------------------------------------------ |
| `--background` | `var(--paper)` (`#F6F4F0`)            | `#0c0a08` (deep ink)                      |
| `--foreground` | `var(--ink)` (`#16120E`)              | `#EDEAE4` (light paper)                    |
| `--card` | `var(--paper-2)` (`#EDEAE4`)          | `#16120E` (ink background)                |
| `--card-foreground`| `var(--ink-2)` (`#48443E`)          | `#C4C0B8` (light ink)                      |
| `--popover` | `var(--paper-2)` (`#EDEAE4`)          | `#16120E`                                  |
| `--popover-foreground`| `var(--ink-2)` (`#48443E`)         | `#C4C0B8`                                  |
| `--primary` | `var(--ink)` (`#16120E`)              | `var(--sage-mid)` (`#7AAD6E`)              |
| `--primary-foreground`| `var(--paper)` (`#F6F4F0`)         | `#0c0a08`                                  |
| `--secondary` | `var(--paper-3)` (`#E0DDD6`)          | `#241E18`                                  |
| `--secondary-foreground`| `var(--ink-2)` (`#48443E`)        | `#EDEAE4`                                  |
| `--muted` | `var(--paper-2)` (`#EDEAE4`)          | `#16120E`                                  |
| `--muted-foreground`| `var(--ink-3)` (`#8C887F`)          | `#8C887F`                                  |
| `--accent` | `var(--paper-2)` (`#EDEAE4`)          | `#241E18`                                  |
| `--accent-foreground`| `var(--ink)` (`#16120E`)            | `#EDEAE4`                                  |
| `--border` | `var(--border)` (rgba ink 10%)        | `rgba(246, 244, 240, 0.12)` (rgba paper)   |
| `--input` | `var(--border-strong)` (rgba 18%)     | `rgba(246, 244, 240, 0.20)`                |
| `--ring` | `var(--sage-mid)` (`#7AAD6E`)         | `var(--sage-mid)`                          |

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component            | Location                     | How to Use                |
| -------------------- | ---------------------------- | ------------------------- |
| `@tibiarise/ui` components | `packages/ui/src/components/` | Import via `@tibiarise/ui` |
| Core style theme     | `packages/ui/src/styles.css` | Imported in `globals.css` |

---

## Components

The local UI components in `apps/web/src/components/ui/` will be deleted. The imports in all frontend files will be updated to fetch from `@tibiarise/ui`:

```typescript
// Before
import { Button } from "@/components/ui/button";

// After
import { Button } from "@tibiarise/ui";
```

### Integration Points:
- **Sonner Toast**: The toaster import in `layout.tsx` will switch from `@/components/ui/sonner` to `@tibiarise/ui`.
- **Form Integration**: React Hook Form components will import `Form`, `FormControl`, `FormField`, `FormItem`, `FormMessage`, `Label` directly from `@tibiarise/ui`.

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| Signature changes in shared components | Multiple files | Layout or typescript breakages due to property differences | Verify component props (e.g. TableRow's custom highlighted prop) and adjust usages accordingly. |
| Border rounding visual shift | App-wide | Global look becomes slightly more square / boxy (rounded-sm) than original layout (rounded-full/rounded-md) | Accept the change as it is the official brand layout guideline defined in `packages/ui` (`rounded-sm`). |
| Custom styles overriding components | Local component calls | Tailwind overrides might conflict with shared component CSS values | Ensure tailwind-merge works correctly (it is included in `@tibiarise/ui`'s `cn` export, which components use to merge classes). |

---

## Tech Decisions

| Decision          | Choice          | Rationale     |
| ----------------- | --------------- | ------------- |
| Import target path | Unified `@tibiarise/ui` | All shared components are exported in the entry index, simplifying import management. |
| Inverted Dark Mode | Custom dark palette using ink and paper inversion | Provides support for dark mode users while adhering strictly to the brand elements. |
