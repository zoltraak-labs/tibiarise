---
name: bug-fixes-design
description: Fix theme toggle, i18n incomplete translations, broken links — prerequisite for fansite application
metadata:
  type: project
---

# Bug Fixes — TibiaRise Fansite Application

## Context

Feedback from Cipsoft fansite reviewer (Rejana) identified three blocking bugs:
1. Theme toggle (dark/light) has no effect
2. Language switching leaves some strings in Portuguese
3. Profit analytics links to wrong route

## Bug 1: Theme Toggle

### Root Cause
No `ThemeProvider` in the app. The `.dark` class is never applied to `<html>`, so CSS custom properties for dark mode never activate.

### Fix
- Install `next-themes`
- Wrap `Providers` with `ThemeProvider` (`attribute="class"`, `defaultTheme="system"`)
- Add sun/moon toggle button to `Header` (desktop) and `MobileHeader`
- Remove any existing non-functional toggle UI

### Files
- `src/components/utils/providers.tsx` — add ThemeProvider
- `src/components/header/header.tsx` — add toggle button
- `src/components/header/mobile-header.tsx` — add toggle button

## Bug 2: i18n Incomplete

### Root Cause
Two issues:
1. Hardcoded strings in components not routed through `next-intl`
2. `router.push(`/${value}`)` in `LanguageSelector` does not trigger Server Component rerender — server still renders with old locale

### Fix
- Run grep audit: `grep -r '"[A-Z]' src/components src/views --include="*.tsx"` to find hardcoded strings
- Move all found strings to `en.json` and `pt.json`
- In `LanguageSelector`, call `router.refresh()` after `router.push()` to force rerender
- Priority areas: header nav, loot-split labels, dashboard cards, profit-manager, footer

### Files
- `dictionaries/en.json` — add missing keys
- `dictionaries/pt.json` — add missing keys
- `src/components/language-selector/language-selector.tsx` — add router.refresh()
- Any component found with hardcoded strings

## Bug 3: Broken Links

### Root Cause
Profit analytics tool links to char tracking route instead of `/dashboard/profit-manager`.

### Fix
- Audit all `<Link href>` in `tools.tsx` and `header-links.ts`
- Correct profit-manager route
- Add custom 404 page (`src/app/[locale]/not-found.tsx`) with Tibia-themed message and asset (Gravestone or Death sprite from fankit) so broken links have appropriate UX instead of blank error

### Files
- `src/views/tools/tools.tsx` — fix href
- `src/data/header-links.ts` — audit all links
- `src/app/[locale]/not-found.tsx` — create custom 404

## Success Criteria
- Dark/light toggle visibly changes site appearance immediately
- Switching to EN shows 100% English across all pages
- Profit analytics card navigates to correct page
- 404 page shows instead of blank error for broken routes
