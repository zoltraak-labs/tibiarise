# Tasks: Page Header DS Conformance Sweep

## Dependencies

All six tasks are independent — no cross-dependencies. They can be executed in any order or in parallel.

Gate after all tasks: `cd apps/web && npx tsc --noEmit` must pass with zero errors.

---

## T1 — Fix Tools page header

**File:** `apps/web/src/views/tools/tools.tsx`

**What to change:**
- H1: replace `text-[34px] font-light` (with `<strong>` tag splitting "TibiaRise Arsenal") with a plain `h1 text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1` containing the full title from `t("title")` (which currently returns "Tools" — the title in the header should be "TibiaRise Arsenal", either hardcoded or via a new i18n key `ToolsPage.headerTitle`)
- Subtitle: replace `text-[14px] text-muted-foreground leading-relaxed max-w-[480px]` with `font-mono text-[12px] text-muted-foreground` on the same `t("description")` content
- Breadcrumb: already correct (inline mono pattern, just `Home › {t("title")}`) — verify and keep

**Design reference:** `ToolsScreen.jsx` — breadcrumb: `Home › TibiaRise Arsenal`, h1 "TibiaRise Arsenal" in 30px font-weight-500.

**Acceptance criteria:** AC1, AC3, AC4, AC7

---

## T2 — Fix Loot Split page header

**File:** `apps/web/src/views/tools/loot-split.tsx`

**What to change:**
- H1: `text-[40px] font-bold tracking-[-0.035em]` → `text-[30px] font-medium tracking-[-0.03em] leading-tight mb-1`
- Subtitle: `text-[13px] text-sage italic` → `font-mono text-[12px] text-muted-foreground`
- Breadcrumb: currently only 2-level (`Home › Loot split`). Add middle `Arsenal TibiaRise` segment linking to `/tools` to make it 3-level: `Home › Arsenal TibiaRise › Loot split`

**Design reference:** `LootSplitScreen.jsx` — breadcrumb path is `Home › Arsenal TibiaRise › Loot Split`.

**Acceptance criteria:** AC1, AC2, AC3, AC4, AC7

---

## T3 — Fix Charm Finder page header

**File:** `apps/web/src/views/tools/charm-finder.tsx`

**What to change:**
- H1: `text-[clamp(32px,5vw,48px)] font-light` (with `<strong>` tag) → `text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1` (plain, no `<strong>` split)
- Subtitle: add `font-mono text-[12px] text-muted-foreground` subtitle below the H1. Use a new i18n key `CharmFinderPage.subtitle` (value: "Paste your Hunt Analyzer log to find the optimal charm setup for your hunt.")
- Breadcrumb: currently correct inline pattern but only 2-level. Add middle `Arsenal TibiaRise` segment linking to `/tools`

**i18n additions required (all three locale files):**
```json
// en.json — CharmFinderPage section
"subtitle": "Paste your Hunt Analyzer log to find the optimal charm setup."

// pt.json
"subtitle": "Cole o log do Hunt Analyzer para encontrar a configuração ideal de charms."

// es.json  
"subtitle": "Pega tu log del Hunt Analyzer para encontrar la configuración óptima de charms."
```

**Design reference:** `CharmFinderScreen.jsx` — breadcrumb: `Home › Arsenal TibiaRise › Charm Finder`, h1 30px 500 weight.

**Acceptance criteria:** AC1, AC2, AC3, AC4, AC7, AC8

---

## T4 — Fix Compare Characters page header

**File:** `apps/web/src/views/compare-characters.tsx`

**What to change:**
- Remove `import { SharedBreadcrumb }` and its usage (currently rendered around line 240)
- Replace the entire header block (SharedBreadcrumb + `div.inline-flex` badge + `h2 text-3xl/5xl`) with the DS inline pattern:
  ```tsx
  <div className="px-8 pt-6 pb-6 border-b border-border/50">
    <div className="font-mono text-[11px] text-muted-foreground mb-3 flex items-center gap-1.5">
      <Link href="/" className="text-sage hover:underline">Home</Link>
      <span>›</span>
      <Link href="/tools" className="text-sage hover:underline">Arsenal TibiaRise</Link>
      <span>›</span>
      <span>{t("breadcrumb")}</span>
    </div>
    <div>
      <h1 className="text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1">
        {t("title")}
      </h1>
      <p className="font-mono text-[12px] text-muted-foreground">{t("description")}</p>
    </div>
  </div>
  ```
- Add `"breadcrumb": "Compare characters"` to `CompareCharactersPage` in all three dictionaries (or reuse an existing key that has the right text — the current `badge` key says "Compare characters" which is suitable)

**Note:** The `t("badge")` key already has "Compare characters" in en.json. Use `t("badge")` as the breadcrumb text (no new key needed) OR add a dedicated `breadcrumb` key.

**Design reference:** `CompareCharactersScreen.jsx` — breadcrumb: `Home › Arsenal TibiaRise › Comparar Personagens`.

**Acceptance criteria:** AC1, AC2, AC3, AC4, AC5, AC7

---

## T5 — Fix Boss Companion page header

**File:** `apps/web/src/views/tools/boss-companion.tsx`

**What to change:**
- Remove `import { SharedBreadcrumb }` and its usage (currently around line 145)
- Replace the SharedBreadcrumb + `h1 text-4xl/5xl` block with the DS inline pattern:
  ```tsx
  <div className="px-8 pt-6 pb-6 border-b border-border/50">
    <div className="font-mono text-[11px] text-muted-foreground mb-3 flex items-center gap-1.5">
      <Link href="/" className="text-sage hover:underline">Home</Link>
      <span>›</span>
      <Link href="/tools" className="text-sage hover:underline">Arsenal TibiaRise</Link>
      <span>›</span>
      <span>{t("BossCompanionPage.title")}</span>
    </div>
    <div>
      <h1 className="text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1">
        {t("BossCompanionPage.title")}
      </h1>
      <p className="font-mono text-[12px] text-muted-foreground">{t("BossCompanionPage.subtitle")}</p>
    </div>
  </div>
  ```
- Add `BossCompanionPage.title` and `BossCompanionPage.subtitle` i18n keys if not already present

**i18n additions required (all three locale files) — add only if keys don't exist:**
```json
// en.json — BossCompanionPage
"title": "Boss Companion",
"subtitle": "Real-time rooms with voice alerts to coordinate boss mechanics with your team."

// pt.json
"title": "Boss Companion",
"subtitle": "Salas em tempo real com alertas de voz para coordenar mecânicas de boss com seu grupo."

// es.json
"title": "Boss Companion",
"subtitle": "Salas en tiempo real con alertas de voz para coordinar mecánicas de jefe con tu equipo."
```

**Note:** Check `ToolsPage.tools.bossCompanion.title` which returns "Boss companion" — this text can be reused via that key if preferred, but a dedicated `BossCompanionPage.title` is cleaner.

**Design reference:** `BossCompanionScreen.jsx` — breadcrumb: `Home › Arsenal TibiaRise › Boss Companion`.

**Acceptance criteria:** AC1, AC2, AC3, AC4, AC5, AC7, AC8

**Also check:** `views/tools/boss-room.tsx` uses `SharedBreadcrumb` with `h1 text-2xl font-bold`. While not in the design kit, apply the same header fix for consistency (3-level breadcrumb: `Home › Arsenal TibiaRise › Boss Companion`, then the room name as a 4th level or subtitle).

---

## T6 — Fix Experience Simulator page header

**File:** `apps/web/src/views/experience-simulator.tsx`

**What to change:**
- Remove `import { SharedBreadcrumb }` and the entire centered hero section. The hero section spans from after the `HydrationBoundaryCustom` open tag through the badge + h2 + p block (currently uses Compass, Zap, TrendingUp, Calendar, Sparkles, Award, Target Lucide icons in a centered hero layout — these are all for the hero only and can be removed from imports if unused elsewhere).
- Replace with the DS inline header:
  ```tsx
  <div className="px-8 pt-6 pb-6 border-b border-border/50">
    <div className="font-mono text-[11px] text-muted-foreground mb-3 flex items-center gap-1.5">
      <Link href="/" className="text-sage hover:underline">Home</Link>
      <span>›</span>
      <Link href="/tools" className="text-sage hover:underline">Arsenal TibiaRise</Link>
      <span>›</span>
      <span>{t("title")}</span>
    </div>
    <div>
      <h1 className="text-[30px] font-medium tracking-[-0.03em] text-foreground leading-tight mb-1">
        {t("title")}
      </h1>
      <p className="font-mono text-[12px] text-muted-foreground">{t("description")}</p>
    </div>
  </div>
  ```
- Add `import { Link } from "@/i18n/routing"` if not already imported
- Remove unused imports: `SharedBreadcrumb`, and any of `{ Calendar, Target, Award, Sparkles, TrendingUp, Compass, Zap }` from `lucide-react` that are only used in the hero section (check before removing — some may be used in the results area)

**Design reference:** `XpSimulatorScreen.jsx` — breadcrumb: `Home › Arsenal TibiaRise › Simulador de XP`, clean 2-col layout follows directly below the header border.

**Acceptance criteria:** AC1, AC2, AC3, AC4, AC5, AC6, AC7

---

## Gate

After all six tasks are complete:

```bash
cd apps/web && npx tsc --noEmit
```

Must produce **zero errors**. All pages should render the DS header pattern visually verified by loading each route in the dev server.
