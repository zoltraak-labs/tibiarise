# UI Library Conformance Audit

## Overview

Comprehensive 1:1 mapping of every web app file against the `@tibiarise/ui` component library. Identifies all instances where native HTML elements or direct Radix imports are used instead of the shared UI components.

## UI Library Components Available (`@tibiarise/ui`)

| Component | Replaces |
|-----------|----------|
| `Button` | `<button>` |
| `Input` | `<input>` |
| `Textarea` | `<textarea>` |
| `Label` | `<label>` |
| `Select`, `SelectItem`, `SelectTrigger`, `SelectContent`, `SelectValue` | `<select>`, `<option>` |
| `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell` | `<table>`, `<thead>`, `<tbody>`, `<tr>`, `<th>`, `<td>` |
| `Separator` | `<hr>` |
| `Dialog` | `@radix-ui/react-dialog` direct import |
| `DropdownMenu` | `@radix-ui/react-dropdown-menu` direct import |
| `Avatar` | `@radix-ui/react-avatar` direct import |
| `Checkbox` | `<input type="checkbox">` |
| `Switch` | toggle checkbox |
| `ScrollArea` | `overflow-auto` / `overflow-y-auto` containers |
| `Tooltip` | `title="..."` attributes |
| `Badge`, `Card`, `Accordion`, `Alert`, `Breadcrumb`, `Calendar`, `Drawer`, `Popover`, `Skeleton`, `Form`, `Sonner/Toaster`, `Logo` | various patterns |

---

## Conformance Matrix

### Legend
- ✅ = Fully conforms (uses `@tibiarise/ui`)
- ⚠️ = Partially conforms (some UI lib, some raw HTML)
- ❌ = Does not conform (raw HTML or direct Radix import)
- ➖ = N/A (no interactive elements / no UI lib equivalent needed)

---

## Files with Violations (Ordered by Severity)

### V-01 · `views/experience-simulator.tsx` ❌ Heavy
**Currently imports:** `Card`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<label>` ×5 | 148, 163, 179, 195, 211 | `Label` |
| `<input>` ×4 | 152, 167, 199, 215 | `Input` |
| `<button>` (preset vocation) | ~186 (mapped loop) | `Button` |
| `<button>` (calculate) | 225 | `Button` |

---

### V-02 · `views/tools/loot-split.tsx` ❌ Heavy
**Currently imports:** `Card`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<textarea>` | ~230 | `Textarea` |
| `<input type="number">` | ~557 | `Input` |
| `<button>` (paste) | ~186 | `Button` |
| `<button>` (clear) | ~250 | `Button` |
| `<button>` (load sample) | ~257 | `Button` |
| `<button>` (player toggles) | ~302 | `Button` |
| `<button>` (copy transfer) | ~625 | `Button` |
| `<button>` (copy full) | ~646 | `Button` |
| `<button>` (copy per payer) | ~658 | `Button` |

---

### V-03 · `components/party/hunt-sessions-tab.tsx` ❌ Heavy
**Currently imports:** `Button`, `Dialog/*`, `Input`, `Label`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<textarea>` | ~248 | `Textarea` |
| `<select>` + `<option>` (player mapping) | ~288–295 | `Select` + `SelectItem` |
| `<button>` (hunt place suggestions) | ~230 | `Button` |
| `<table>` + `<thead>` + `<tbody>` + `<tr>` + `<th>` + `<td>` | 325–375 | `Table` + `TableHeader` + `TableBody` + `TableRow` + `TableHead` + `TableCell` |

---

### V-04 · `components/party/drops-tab.tsx` ⚠️ Heavy
**Currently imports:** `Button`, `Calendar`, `Checkbox`, `Dialog/*`, `Input`, `Label`, `Popover/*`, `Select/*`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<input type="radio">` ×4 (currency selectors) | ~288, ~301, ~457, ~475 | No `RadioGroup` in UI lib — consider `Select` or leave with comment |
| `<button>` (search suggestion items) | ~251 | `Button` |
| `<button>` (toggle sold) | ~653 | `Button` |
| `<table>` + `<thead>` + `<tbody>` + `<tr>` + `<th>` ×8 + `<td>` ×7 | 585–667 | `Table` + `TableHeader` + `TableBody` + `TableRow` + `TableHead` + `TableCell` |

---

### V-05 · `views/dashboard/party-dashboard.tsx` ⚠️ Medium
**Currently imports:** `Button`, `Skeleton`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<button>` (tab navigation) | ~370 | `Button` |
| `<button>` (period filter) | ~387 | `Button` |
| `<select>` + `<option>` (month selector) | ~395–397 | `Select` + `SelectItem` |

---

### V-06 · `views/public-party.tsx` ⚠️ Medium
**Currently imports:** `Button`, `Tooltip/*`, `Skeleton`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<button>` ×2 (XP/Profit mode toggle) | 874, 885 | `Button` |

---

### V-07 · `components/layout/mobile-bottom-dock.tsx` ⚠️ Medium
**Currently imports:** `Avatar/*`, `Button`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<button>` (tools trigger) | ~79 | `Button` |
| `<button>` (menu trigger) | ~91 | `Button` |
| `<button>` (close tools drawer) | ~129 | `Button` |

---

### V-08 · `views/tools/boss-room.tsx` ⚠️ Light
**Currently imports:** `Button`, `Input`, `Label`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<select>` + `<option>` (voice selector) | ~493–498 | `Select` + `SelectItem` |
| Note: `<input type="range">` ×2 has no UI lib equivalent — acceptable |

---

### V-09 · `components/tools-menu/tools-menu.tsx` ❌ Direct Radix Import
**Currently imports:** from `@radix-ui/react-dropdown-menu` directly
**Should import:** `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuItem`, etc. from `@tibiarise/ui`

---

### V-10 · `components/sidebar/sidebar.tsx` ❌ Direct Radix Import
**Currently imports:** `Avatar` from `@radix-ui/react-avatar` (L14)
**Also imports:** `AvatarFallback`, `AvatarImage` from `@tibiarise/ui` (L29)
**Fix:** Replace `import { Avatar } from "@radix-ui/react-avatar"` with `Avatar` from `@tibiarise/ui`

---

### V-11 · `views/dashboard/characters.tsx` ❌ Direct Radix Import
**Currently imports:** `Dialog` from `@radix-ui/react-dialog` (L32)
**Also imports:** `DialogContent`, `DialogTitle` from `@tibiarise/ui` (L12)
**Fix:** Replace `import { Dialog } from "@radix-ui/react-dialog"` and consolidate into the `@tibiarise/ui` import

---

### V-12 · `components/footer/footer.tsx` ❌ Light
**Currently imports:** Nothing from `@tibiarise/ui`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<button>` (cookie settings) | ~46 | `Button` |

---

### V-13 · `components/party/balance-tab.tsx` ❌ Light
**Currently imports:** Nothing from `@tibiarise/ui`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<button>` (copy) | ~190 | `Button` |

---

### V-14 · `components/party/party-card.tsx` ⚠️ Light
**Currently imports:** `Button`, `Skeleton`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<button>` ("View Party") | ~77 | `Button` (already imported but not used for this element) |

---

### V-15 · `components/compare-characters/character-card.tsx` ⚠️ Light
**Currently imports:** `Card`, `CardContent`, `CardHeader`, `CardTitle`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<hr>` | ~56 | `Separator` |

---

### V-16 · `components/characters/goal.tsx` ⚠️ Light
**Currently imports:** `Button`, `Dialog/*`, `Input`, `Form/*`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<hr>` ×2 | ~139, ~146 | `Separator` |

---

### V-17 · `views/dashboard/party-invite.tsx` ⚠️ Light
**Currently imports:** `Button`, `Select/*`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<label>` | ~85 | `Label` |

---

### V-18 · `components/ribbon/ribbon.tsx` ❌ Light
**Currently imports:** Nothing from `@tibiarise/ui`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<button>` (dismiss) | ~18 | `Button` |

---

### V-19 · `components/characters/badges.tsx` ⚠️ Light
**Currently imports:** `Dialog/*`, `Tooltip/*`, `Card`
**Missing:**
| Element | Lines | Should Use |
|---------|-------|------------|
| `<button>` (show all badges toggle) | ~615 | `Button` |

---

## Files That Fully Conform ✅

These files correctly use `@tibiarise/ui` for all interactive elements:

| File | UI Components Used |
|------|--------------------|
| `components/search/search.tsx` | `Button`, `Input`, `Dialog/*`, `Tooltip/*` |
| `components/header/header.tsx` | `Button` |
| `components/header/profile-actions.tsx` | `Button` |
| `components/header/mobile-header.tsx` | `Drawer/*` |
| `components/party/create-party-dialog.tsx` | `Button`, `Dialog/*`, `Input`, `Label`, `Select/*` |
| `components/party/invite-dialog.tsx` | `Button`, `Dialog/*`, `Input` |
| `components/party/party-visibility-toggle.tsx` | `Button` |
| `components/experience-by-world/search-bar.tsx` | `Select/*`, `Form/*`, `Button` |
| `components/experience-by-world/experience-by-world-table.tsx` | `Button`, `Label`, `Skeleton`, `Card`, `Select/*` |
| `components/general/data-table.tsx` | `Button`, `Table/*` |
| `components/characters/character-table-experience.tsx` | `Table/*`, `Card`, `Skeleton`, `Button` |
| `components/characters/character-information.tsx` | `Tooltip/*`, `Card`, `Skeleton` |
| `components/characters/progress-timeline.tsx` | `Card` |
| `components/profit-manager/card.tsx` | `Card` |
| `components/profit-manager/add-profit-entry.tsx` | `Button`, `Input`, `Label`, `Textarea` |
| `components/profit-manager/profit-table/profit-table.tsx` | `Input`, `Label`, `Button`, `Select/*` |
| `components/home/home-search.tsx` | `Button`, `Dialog/*`, `Input` |
| `components/home/bento-grid.tsx` | `Card` |
| `components/home/features-section.tsx` | `Card` |
| `components/home/home-dashboard.tsx` | `Card` |
| `components/layout/desktop-sidebar.tsx` | `Avatar/*`, `Logo`, `Button` |
| `components/sidebar/sidebar.tsx` | `Button`, `ScrollArea`, `Logo`, `Tooltip/*`, `AvatarFallback`, `AvatarImage` (partial — see V-10) |
| `components/verify-characters/how-to-verify.tsx` | `Card/*` |
| `components/verify-characters/step-indicator.tsx` | `Badge`, `Separator` |
| `components/shared/shared-breadcrumb.tsx` | `Breadcrumb/*` |
| `components/utils/switch-theme.tsx` | `Button`, `DropdownMenu/*` |
| `components/utils/cookie-consent/cookie-consent.tsx` | `Button` |
| `components/utils/cookie-consent/cookie-preferences-dialog.tsx` | `Dialog/*`, `Switch`, `Label`, `Button` |
| `components/utils/providers/providers.tsx` | `TooltipProvider` |
| `views/dashboard/settings.tsx` | `Label`, `Card`, `Switch`, `Button`, `Dialog/*` |
| `views/dashboard/profit-manager.tsx` | `Button`, `Label`, `Skeleton`, `Dialog/*`, `Select/*` |
| `views/dashboard/characters.tsx` | `Alert/*`, `Button`, `Card/*`, `Dialog/*` (partial — see V-11), `Input`, `Table/*`, `Skeleton` |
| `views/dashboard/dashboard.tsx` | `Button` |
| `views/dashboard/party-invite.tsx` | `Button`, `Select/*` (partial — see V-17) |
| `views/compare-characters.tsx` | `Skeleton`, `Dialog/*`, `Input`, `Button` |
| `views/tools/charm-finder.tsx` | `Accordion/*`, `Button`, `Card`, `Checkbox`, `Input`, `Label`, `Textarea`, `Tooltip/*` |
| `views/tools/boss-companion.tsx` | `Button`, `Input`, `Label` |
| `views/tools/tools.tsx` | `Card` |
| `app/[locale]/(public)/layout.tsx` | `Toaster` |
| `app/[locale]/(private)/layout.tsx` | `Toaster` |
| `app/[locale]/(public)/error.tsx` | `Button` |

## Files with No Interactive Elements (No UI Lib Needed) ➖

| File |
|------|
| `components/home/profit-ticker.tsx` |
| `components/shared/glow-card.tsx` |
| `components/tools/loot-split/result.tsx` |
| `components/dashboard/character-grid.tsx` |
| `components/dashboard/dashboard-header.tsx` |
| `components/party/party-overview-tab.tsx` |
| `components/characters/xp-hero-stat.tsx` |
| `views/character-profile.tsx` |
| `views/experience-by-world.tsx` |
| `views/dashboard/party-list.tsx` |
| `app/[locale]/(public)/page.tsx` (homepage) |
| Other page.tsx files (thin wrappers delegating to views) |

---

## Summary Statistics

| Category | Count |
|----------|-------|
| Total files audited | ~96 |
| ✅ Fully conforming | ~40 |
| ⚠️ Partially conforming | ~10 |
| ❌ Non-conforming | ~9 |
| ➖ No UI lib needed | ~37 |
| **Total violations** | **19** |

### Violations by Type

| Violation Type | Occurrences | Files Affected |
|----------------|-------------|----------------|
| Raw `<button>` instead of `Button` | ~25 | 10 files |
| Raw `<table>` instead of `Table/*` | 2 full tables | 2 files |
| Raw `<select>`/`<option>` instead of `Select/*` | 3 | 3 files |
| Raw `<input>` instead of `Input` | ~5 | 2 files |
| Raw `<label>` instead of `Label` | ~6 | 2 files |
| Raw `<textarea>` instead of `Textarea` | 2 | 2 files |
| Raw `<hr>` instead of `Separator` | 3 | 2 files |
| Direct `@radix-ui/*` import instead of `@tibiarise/ui` | 3 imports | 3 files |
| Raw `<input type="radio">` (no RadioGroup in UI lib) | 4 | 1 file |

### Priority Order for Fixing

1. **V-01** Experience Simulator — highest user traffic, most violations
2. **V-02** Loot Split — many raw buttons
3. **V-03** Hunt Sessions Tab — raw table, textarea, select
4. **V-04** Drops Tab — raw table, radio inputs
5. **V-09** Tools Menu — direct Radix import
6. **V-10** Sidebar — direct Radix Avatar import
7. **V-11** Characters — direct Radix Dialog import
8. **V-05** Party Dashboard — raw select
9. **V-06** Public Party — raw buttons
10. **V-07** Mobile Bottom Dock — raw buttons
11. **V-08** Boss Room — raw select
12. **V-12–V-19** Light violations (1–2 elements each)

### Note on Missing UI Components

The UI library does NOT currently export:
- `RadioGroup` — `<input type="radio">` in `drops-tab.tsx` has no direct replacement
- `Slider` — `<input type="range">` in `boss-room.tsx` has no direct replacement

These should either be added to the UI library or documented as acceptable exceptions.
