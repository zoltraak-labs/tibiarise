# Visual Sobriety Redesign

**Date:** 2026-05-25  
**Scope:** `apps/web`  
**Goal:** Dark-only mode, remove excessive glow effects, preserve gamified identity.

---

## 1. Dark Mode Only

**Decision:** Remove light mode entirely. Force dark permanently.

### Changes

- **`globals.css`**: Delete entire `:root { ... }` block (light mode variables). Delete `@custom-variant dark (&:is(.dark *))`.
- **Layout root** (`apps/web/src/app/layout.tsx` or equivalent): Set `forcedTheme="dark"` on `ThemeProvider` (next-themes), or add `className="dark"` on `<html>` and remove ThemeProvider if unused.
- **`switch-theme.tsx`**: Delete file entirely.
- **Headers/sidebar** (`header.tsx`, `mobile-header.tsx`, `sidebar.tsx`, `desktop-sidebar.tsx`): Remove the `block dark:hidden` logo element (light logo). Keep only the `hidden dark:block` element, simplified to just render always.

### What stays

- All `.dark { ... }` variables in `globals.css` become the sole theme — no rename needed, `@custom-variant dark` removal means dark vars apply via `.dark` class forced on `<html>`.

---

## 2. Glow Effects Removal

**Decision:** Remove ambient/radial glows. Keep: `pulse-glow` on status indicator, `nav-active-indicator` border glow, `GlowCard` tilt + border gradient hover.

### `globals.css` — remove utility classes

Remove definitions entirely:
- `.glow-primary`
- `.glow-primary-sm`  
- `.glow-secondary`
- `.glow-success`
- `.glow-danger`
- `.text-glow-primary`
- `.hover-glow`

Keep:
- `.pulse-glow` + `@keyframes pulse-glow`
- `.nav-active-indicator` and its `::before` (includes subtle box-shadow on the indicator bar)
- All other utilities (`glass`, `glass-premium`, `stat-card-*`, `shimmer`, `hover-lift`, gradients, shadows)

### `button.tsx`

| Before | After |
|--------|-------|
| `hover:glow-primary shadow-soft-primary` | `shadow-soft` |
| `hover:glow-danger shadow-soft` | `shadow-soft` |
| `hover:glow-secondary shadow-soft` | `shadow-soft` |

### `glow-card.tsx`

Remove layers:
- `{/* Dynamic Glow Spot */}` — the `radial-gradient` background that follows cursor
- `{/* Glare Glass Effect */}` — the white shimmer overlay

Keep:
- `rotateX` / `rotateY` spring tilt on mouse move (3D effect, desktop only)
- `{/* Dynamic Border Gradient */}` — periwinkle/violet border that lights up on hover (subtle, elegant)
- `hover:shadow-2xl hover:border-primary/30` on the card wrapper

### Inline glow classes (scattered files)

Remove `hover:glow-primary` and replace `shadow-soft-primary` → `shadow-soft` in:

| File | Change |
|------|--------|
| `components/party/drops-tab.tsx` | Remove `hover:glow-primary`, replace `shadow-soft-primary` |
| `components/party/hunt-sessions-tab.tsx` | Same |
| `components/party/create-party-dialog.tsx` | Same |
| `views/dashboard/profit-manager.tsx` | Same |
| `views/dashboard/characters.tsx` | Same (3 occurrences) |
| `components/search/search.tsx` | Remove `hover:glow-primary`, replace `shadow-soft-primary` |
| `components/home/home-search.tsx` | Same |
| `components/experience-by-world/search-bar.tsx` | Same |
| `components/profit-manager/card.tsx` | Remove `text-glow-primary` |

---

## 3. Dark: Class Cleanup

**Decision:** With light mode gone, `dark:` prefixed classes that duplicate or override light values become plain classes.

### Pattern: simplify `dark:` overrides

Where a class appears as `light-value dark:dark-value` and the dark value is now the only value, collapse to just the dark value without prefix.

Examples:
- `border-border/40 dark:border-white/5` → `border-white/5`
- `bg-muted/20 dark:bg-white/[0.01]` → `bg-white/[0.01]`
- `text-foreground/75 dark:text-primary/90` → `text-primary/90`
- `bg-background dark:bg-white/[0.02]` → `bg-white/[0.02]`
- `hover:bg-muted/40 dark:hover:bg-white/[0.02]` → `hover:bg-white/[0.02]`
- `bg-black/5 dark:bg-white/5` → `bg-white/5`
- `border-border/50 dark:border-white/5` → `border-white/5`

Files affected: `progress-log.tsx`, `character-information.tsx`, `search.tsx`, `experience-by-world/search-bar.tsx`, `bento-grid.tsx`, `character-profile.tsx`

### Keep as-is

`dark:aria-invalid:*` in shadcn/ui components (`textarea.tsx`, `checkbox.tsx`, `dropdown-menu.tsx`) — these are library defaults, leave untouched.

---

## What Is NOT Changed

- `glass-premium` utility (backdrop-blur glassmorphism — premium feel, not a glow)
- `stat-card-profit`, `stat-card-danger`, `stat-card-primary` (colored gradient backgrounds on stat cards)
- `hover-lift` (translateY on hover — physical, not luminous)
- `shimmer` animation (loading skeleton effect)
- `bg-gradient-*` utilities
- Border radius system, shadow tokens
- All `.dark` CSS variable values

---

## File Inventory

| File | Action |
|------|--------|
| `src/app/globals.css` | Remove `:root` block, remove `@custom-variant dark`, remove 7 glow utilities |
| `src/app/layout.tsx` | Force dark theme |
| `src/components/utils/switch-theme.tsx` | Delete |
| `src/components/ui/button.tsx` | Remove hover glows, replace shadow-soft-primary |
| `src/components/shared/glow-card.tsx` | Remove glow/glare layers, keep tilt + border gradient |
| `src/components/header/header.tsx` | Remove light logo element, simplify dark logo |
| `src/components/header/mobile-header.tsx` | Same |
| `src/components/sidebar/sidebar.tsx` | Same |
| `src/components/layout/desktop-sidebar.tsx` | Same |
| `src/components/profit-manager/card.tsx` | Remove `text-glow-primary` |
| `src/components/party/drops-tab.tsx` | Remove inline glows |
| `src/components/party/hunt-sessions-tab.tsx` | Remove inline glows |
| `src/components/party/create-party-dialog.tsx` | Remove inline glows |
| `src/components/search/search.tsx` | Remove inline glows, simplify dark: classes |
| `src/components/home/home-search.tsx` | Remove inline glows |
| `src/components/experience-by-world/search-bar.tsx` | Remove inline glows, simplify dark: classes |
| `src/components/progress/progress-log.tsx` | Simplify dark: classes |
| `src/components/characters/character-information.tsx` | Simplify dark: classes |
| `src/components/home/bento-grid.tsx` | Simplify dark: classes |
| `src/views/dashboard/profit-manager.tsx` | Remove inline glows |
| `src/views/dashboard/characters.tsx` | Remove inline glows |
| `src/views/character-profile.tsx` | Simplify dark: classes |
