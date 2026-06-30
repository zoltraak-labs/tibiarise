# Spec: Page Header DS Conformance Sweep

## Problem Statement

Six app views have page headers that deviate from the DS pattern established in `ui_kits/tibiarise-app/` and implemented correctly in `character-profile.tsx`, `experience-by-world.tsx`, and `profit-manager.tsx`. Deviations include wrong font sizes (34–56px vs 30px), wrong weights (bold/light vs medium), non-mono subtitles, and `SharedBreadcrumb` (a heavy ShadcN component with Home icon + text-sm) instead of the lightweight inline mono breadcrumb.

## Reference Implementation

`character-profile.tsx` is the canonical example. The DS pattern:

```
px-8 pt-6 pb-6 border-b border-border/50
  font-mono text-[11px] text-muted-foreground mb-3 flex items-center gap-1.5
    <Link href="/" class="text-sage hover:underline">Home</Link>
    <span>›</span>
    <span>[Parent Section]</span>     ← sage link when page is 3 levels deep
    <span>›</span>                    ← only for 3-level paths
    <span>[Page Title]</span>

  [Title row — left: title+subtitle, right: optional actions/filters]
  flex justify-between items-end gap-6
    <div>
      <h1 class="text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1">
      <p class="font-mono text-[12px] text-muted-foreground">
    </div>
    [optional: right-side controls]
```

## Design Sources (DesignSync MCP, project 6de9f1d3-a355-4cfa-9f1f-c98542d764eb)

| Design File | Breadcrumb Path |
|-------------|----------------|
| `ToolsScreen.jsx` | Home › TibiaRise Arsenal |
| `LootSplitScreen.jsx` | Home › Arsenal TibiaRise › Loot Split |
| `XpSimulatorScreen.jsx` | Home › Arsenal TibiaRise › Simulador de XP |
| `BossCompanionScreen.jsx` | Home › Arsenal TibiaRise › Boss Companion |
| `CompareCharactersScreen.jsx` | Home › Arsenal TibiaRise › Comparar Personagens |
| `CharmFinderScreen.jsx` | Home › Arsenal TibiaRise › Charm Finder |

## Scope

**In scope:** Fix page-level header section (breadcrumb row + title + subtitle) in the six affected views. Content areas below the header are out of scope.

**Out of scope:** Full page layout rewrites, dashboard private views, `experience-by-world.tsx` (already correct), `profit-manager.tsx` (already correct), `character-profile.tsx` (fixed in prior session).

## Affected Files

| # | File | Current Issue |
|---|------|--------------|
| T1 | `views/tools/tools.tsx` | H1 `text-[34px] font-light` + `<strong>` split; subtitle `text-[14px] leading-relaxed` non-mono |
| T2 | `views/tools/loot-split.tsx` | H1 `text-[40px] font-bold`; subtitle `text-sage italic` |
| T3 | `views/tools/charm-finder.tsx` | H1 `clamp(32px,5vw,48px) font-light` + `<strong>` split; missing mono subtitle |
| T4 | `views/compare-characters.tsx` | `SharedBreadcrumb` component; `h2 text-3xl/5xl`; missing mono subtitle |
| T5 | `views/tools/boss-companion.tsx` | `SharedBreadcrumb` component; `h1 text-4xl/5xl`; missing mono subtitle |
| T6 | `views/experience-simulator.tsx` | `SharedBreadcrumb` component; centered hero layout with decorative icons; no standard header |

## Acceptance Criteria

**AC1** — Breadcrumb rendering: WHEN a user visits any affected page THEN the breadcrumb SHALL render as `font-mono text-[11px] text-muted-foreground` with Home as a `text-sage` link to `/`, a `›` text separator, and current page text (not bold, not foreground).

**AC2** — 3-level breadcrumb: WHEN a user visits a tool sub-page (Loot Split, XP Simulator, Boss Companion, Compare Characters, Charm Finder) THEN the breadcrumb SHALL include a middle segment `Arsenal TibiaRise` as a `text-sage` link to `/tools`.

**AC3** — Page title typography: WHEN a user visits any affected page THEN the primary page title SHALL be an `h1` with classes `text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight`.

**AC4** — Page subtitle typography: WHEN a user visits any affected page THEN the page subtitle SHALL be a `p` or `div` with classes `font-mono text-[12px] text-muted-foreground`.

**AC5** — No SharedBreadcrumb: WHEN any affected page is visited THEN the `SharedBreadcrumb` component SHALL NOT be rendered on the page (verified by absence of its `<nav>` and `<ol>` ShadcN breadcrumb markup).

**AC6** — Centered hero removed (XP Simulator): WHEN a user visits `/tools/experience-simulator` THEN the centered hero section (Calendar/Sparkles/TrendingUp/Compass/Zap icons, centered title badge) SHALL NOT be rendered, replaced by the standard header.

**AC7** — TypeScript gate: `npx tsc --noEmit` in `apps/web` SHALL pass with zero errors after all changes.

**AC8** — i18n: WHEN a user visits any affected page with locale `pt` or `es` THEN the page title and subtitle SHALL render in the correct locale language. (i18n keys are added if missing; existing keys are used where present.)

## i18n Strategy

The following translation keys are already present in `en.json` and SHALL be used (not duplicated):
- `ToolsPage.title`, `ToolsPage.description`
- `LootSplitPage.title`, `LootSplitPage.description`
- `ExperienceSimulatorPage.title`, `ExperienceSimulatorPage.description`
- `CompareCharactersPage.title`, `CompareCharactersPage.description`

The following keys need to be added to all three dictionaries (`en.json`, `pt.json`, `es.json`):
- `CharmFinderPage.subtitle` — a subtitle line for the Charm Finder page
- `BossCompanionPage.title` and `BossCompanionPage.subtitle` — if not already present

The text `Arsenal TibiaRise` in breadcrumbs is a product name and SHALL NOT be translated.
