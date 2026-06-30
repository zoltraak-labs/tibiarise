# DS Visual Conformance Audit

Comparison of every web app view against its canonical design spec in `ui_kits/tibiarise-app/`.
Canonical reference: DesignSync project `6de9f1d3-a355-4cfa-9f1f-c98542d764eb`.

> **DO NOT fix issues listed here yet** — this document is the ordered adjustment backlog only.

---

## Legend

| Status | Meaning |
|--------|---------|
| ✅ Done | Fully conformant — or just updated this session |
| 🔴 High | Major layout / structural misalignment, many token violations |
| 🟡 Medium | Token swaps + minor structural gaps |
| 🟢 Low | A few token swaps, no layout issues |

---

## Screens — Status & Discrepancies

---

### ✅ Party Dashboard — `/dashboard/party/[id]`

**DS spec**: `PartyDashboardScreen.jsx`
**Web file**: `apps/web/src/views/dashboard/party-dashboard.tsx` + tab components

Updated in the previous session. All 5 tabs (Dashboard, Overview, Sessions, Drops, Balance) now use DS tokens and patterns.

---

### ✅ Public Party Page — `/party/[slug]`

**DS spec**: `PartyPublicScreen.jsx`
**Web file**: `apps/web/src/views/public-party.tsx`

Updated this session. Major changes:
- Replaced big banner header with compact party header card
- 2-column layout matching DS spec
- DS member cards, timeline indicators, drop grid, About card
- 3 remaining `text-muted-foreground`/`text-foreground` occurrences are inside `TooltipContent` from `@tibiarise/ui` (acceptable — tooltip manages its own surface)

---

### ✅ Character Profile — `/character/[name]`

**DS spec**: `CharacterProfileScreen.jsx`
**Web file**: `apps/web/src/views/character-profile.tsx` + sub-components

Updated this session (header section). Remaining sub-component issues tracked below.

**⚠ Sub-component issues not yet fixed:**

#### `apps/web/src/components/characters/xp-hero-stat.tsx`
DS spec shows: large sage number (`color: var(--color-sage)`), `font-sans text-[56px] font-light tracking-[-0.04em]`, centered, with `text-ink-3` subtitle and stats row below.
— Need to audit the actual component for `text-primary`, `text-muted-foreground` usage.

#### `apps/web/src/components/characters/character-information.tsx`
DS spec shows: card with `bg-paper-2 border border-border rounded-md`, level in large `text-ink`, avatar circle `bg-sage-light border-sage-mid`, HP/mana bars in literal hex colors (`#B85050`, `#4A7AAD`), stat chips in `bg-paper-3 border border-border rounded-sm`.
— Likely has `bg-card`, `text-primary`, `text-muted-foreground` issues.

#### `apps/web/src/components/characters/character-table-experience.tsx`
DS spec shows: table `bg-paper-2 border border-border rounded-md overflow-hidden`, header `bg-paper-2 border-b border-border font-mono text-[10px] uppercase text-ink-3`, alternating rows `paper-2`/`paper-3`, XP column `text-sage`, total `text-ink-2`.
— Likely uses `bg-card`, `text-muted-foreground`, `text-primary`.

#### `apps/web/src/components/characters/progress-timeline.tsx`
DS spec shows: bar chart container `bg-paper-2 border border-border rounded-md p-[20px]`, bars `bg-sage` (peak) / `bg-sage-mid` (others) / `bg-paper-3` (zero), rotated mono labels.
— Likely uses chart library colors or `text-primary`.

#### `apps/web/src/components/characters/badges.tsx`
DS spec shows: badges with literal tier colors (`#7C6FC9` Diamond, `#9B9B9B` Platinum, `#C49A3A` Gold, `#9A6B3A` Bronze) as border colors, `bg-paper-2`, `font-mono text-[9px] uppercase` tier label.
— Probably uses generic badge component.

#### `apps/web/src/components/progress/progress-log.tsx`
DS spec shows: 2×4 grid of stat chips (`bg-paper-3 border border-border rounded-sm`), sage for gains, terra for losses, mono labels.

---

### 🔴 My Characters — `/dashboard/characters`

**DS spec**: `MyCharactersScreen.jsx`
**Web file**: `apps/web/src/views/dashboard/characters.tsx`
**Non-DS token count**: 18

**Issues:**
1. **Header**: `text-muted-foreground` breadcrumb → `text-ink-3`; `text-foreground` h1 → `text-ink`
2. **Character card**: Uses `bg-card rounded-xl` → DS uses `bg-paper-2 border border-border rounded-md` (with `rounded-md` not `rounded-xl`)
3. **Add character modal**: Uses `bg-muted/50` icon circle, `text-success` check, `bg-primary/5 border-primary/20` card, `rounded-xl` inputs → DS uses `bg-paper-2`/`bg-paper-3`, `text-sage`, `border border-border`, `rounded-sm` inputs
4. **Level/XP chips in card**: Uses `bg-muted/50` style → DS uses `bg-paper-3 border border-border rounded-sm`
5. **Verification code box**: Uses `bg-primary/5` → DS uses `bg-paper-3 border border-border`
6. **Add character button**: Should be DS primary (`bg-ink text-paper`) with `rounded-sm`; the card hover uses `rounded-xl` borders
7. **Empty state**: Uses `bg-muted/50 rounded-full` icon container → DS uses plain `bg-paper-2 border border-border-strong rounded-full`

**DS-specific patterns missing:**
- Initial avatar: `w-10 h-10 rounded-full bg-sage-light border-2 border-sage-mid font-mono text-sage`
- Character grid: `grid-template-columns: repeat(auto-fill, minmax(280px, 1fr))`
- Stats mini-grid: `grid grid-cols-2 gap-[10px]` with `bg-paper-3 border border-border rounded-sm`
- Add slot: dashed border card (`border-dashed border-border`) with plain circle icon

---

### 🔴 Loot Split — `/tools/loot-split`

**DS spec**: `LootSplitScreen.jsx`
**Web file**: `apps/web/src/views/tools/loot-split.tsx`
**Non-DS token count**: 37

**Issues:**
1. **Header**: `text-muted-foreground`, `text-foreground` → `text-ink-3`, `text-ink`
2. **Layout**: DS uses `grid grid-cols-[420px_1fr]` (input panel left, results right); current likely uses different structure
3. **Input panel**: `bg-paper-2 border border-border rounded-md` with paste button `bg-ink text-paper`; textarea in plain paper bg
4. **Dropzone**: DS uses `border-[1.5px] dashed border-border-strong` → likely using `border-primary` or similar
5. **Error state**: DS uses `oklch(0.55 0.15 25)` red/terra-adjacent, `oklch(0.97 0.02 25)` bg; likely using `text-destructive`
6. **Result section**: `bg-paper-2 border border-border rounded-md`; session totals in `bg-paper-3 border border-border rounded-sm`; fair share callout in `bg-sage-light border-sage-mid`
7. **Player table header**: `bg-paper-3 border-b border-border font-mono text-[9px] uppercase text-ink-4`
8. **Transfer rows**: DS uses bordered rows with `text-ink` from, `text-sage` to, arrow SVG, pill-copy button `bg-ink text-paper rounded-full`
9. **Copy button**: `bg-ink text-paper rounded-full px-[12px]` for individual; big `bg-ink text-paper rounded-sm` for "Copy Full"
10. **Adjustment badges**: DS uses custom oklch colors for pay/receive/even — not `text-success`/`text-destructive`

---

### 🔴 Charm Finder — `/tools/charm-finder`

**DS spec**: `CharmFinderScreen.jsx` (not yet fetched)
**Web file**: `apps/web/src/views/tools/charm-finder.tsx`
**Non-DS token count**: 38

**Issues (from token count):**
- Highest non-DS token count across all pages (38)
- Likely heavy use of `bg-card`, `text-primary`, `text-muted-foreground`, `rounded-xl`
- Need to fetch `CharmFinderScreen.jsx` to document specific structural gaps

**Action**: Fetch `CharmFinderScreen.jsx` before implementing fixes.

---

### 🔴 Experience Simulator — `/tools/experience-simulator`

**DS spec**: `XpSimulatorScreen.jsx` (not yet fetched)
**Web file**: `apps/web/src/views/experience-simulator.tsx`
**Non-DS token count**: 36

**Issues (from token count):**
- Heavy use of `bg-card`, `text-primary`, `text-muted-foreground`, `rounded-xl`
- Need to fetch `XpSimulatorScreen.jsx` before implementing fixes

**Action**: Fetch `XpSimulatorScreen.jsx` before implementing fixes.

---

### 🔴 Boss Companion — `/tools/boss-companion` + `/tools/boss-companion/[inviteCode]`

**DS spec**: `BossCompanionScreen.jsx` (not yet fetched)
**Web files**: `apps/web/src/views/tools/boss-companion.tsx` + `boss-room.tsx`
**Non-DS token count**: 29 + 31 = 60 combined

**Issues (from token count):**
- Highest combined total across tool pages
- Both entry and room views need fixes
- Need to fetch `BossCompanionScreen.jsx` before implementing fixes

**Action**: Fetch `BossCompanionScreen.jsx` before implementing fixes.

---

### 🔴 Compare Characters — `/tools/compare-characters`

**DS spec**: `CompareCharactersScreen.jsx` (not yet fetched)
**Web file**: `apps/web/src/views/compare-characters.tsx`
**Non-DS token count**: 25

**Issues (from token count):**
- `text-primary`, `bg-card`, `text-muted-foreground`, `rounded-xl` usage
- Need to fetch `CompareCharactersScreen.jsx` before implementing fixes

**Action**: Fetch `CompareCharactersScreen.jsx` before implementing fixes.

---

### 🟡 Profit Manager — `/dashboard/profit-manager`

**DS spec**: `ProfitManagerScreen.jsx`
**Web file**: `apps/web/src/views/dashboard/profit-manager.tsx`
**Non-DS token count**: 13

**Issues:**
1. **Breadcrumb**: `text-muted-foreground` → `text-ink-3`
2. **Title**: `text-foreground` → `text-ink`; subtitle `text-muted-foreground` → `text-ink-3`
3. **Character select label**: `text-muted-foreground` → `text-ink-3`
4. **SelectTrigger**: `bg-card border-border/70` → `bg-paper-2 border-border-strong`
5. **Dialog**: `bg-card text-card-foreground border-border/60` → `bg-paper-2 border border-border`
6. **Empty state**: `border-border/60 border-dashed bg-card/30` → `border-dashed border-border bg-paper-2`; icon circle `bg-muted/50` → `bg-paper-3 border border-border`; `text-foreground` → `text-ink`, `text-muted-foreground` → `text-ink-3`
7. **Month group headers**: `text-muted-foreground bg-muted/30 border-border/50` → `text-ink-4 bg-paper-3 border border-border`

**DS-specific patterns missing:**
- Metric cards: DS shows `bg-paper-2 border border-border rounded-md p-[18px_20px]` with label `font-mono text-[10px] uppercase text-ink-3`, value `font-sans text-[28px] font-light text-sage`(up) or `text-ink`
- Table: `bg-paper-2 border border-border rounded-md overflow-hidden`, header `bg-paper-2 border-b border-border font-mono text-[10px] uppercase text-ink-3`
- Alternating rows: `paper-2` / `paper-3`
- Current implementation appears to use a different layout (entries list vs table)

---

### 🟡 Party List — `/dashboard/party`

**DS spec**: `PartyTrackerScreen.jsx` (list view)
**Web file**: `apps/web/src/views/dashboard/party-list.tsx`
**Non-DS token count**: 7

**Issues:**
1. **Title**: `text-foreground` → `text-ink`; subtitle `text-muted-foreground` → `text-ink-3`
2. **Empty state**: `border-border/60 rounded-[var(--radius-md)] bg-card/20` → `border-dashed border-border rounded-md bg-paper-2`; icon circle `bg-muted/50` → `bg-paper-3 border border-border`; `text-foreground` → `text-ink`; `text-muted-foreground` → `text-ink-3`
3. **Party card**: DS uses `bg-paper-2 border border-border rounded-md` (not `/60` opacity variants); hover `border-border-strong`
4. **Avatar stack**: DS uses `bg-sage-light border-sage-mid` overlapping circles

**DS-specific patterns missing:**
- Party card footer buttons: `Ver Dashboard` → DS primary (`bg-ink text-paper rounded-sm`), `Invite` → DS secondary (`border border-border-strong text-ink-2 rounded-sm`)
- Avatar stack: 28px circles with `font-mono text-[10px] text-sage`, overlapping with negative margin

---

### 🟡 Settings — `/dashboard/settings`

**DS spec**: `SettingsScreen.jsx`
**Web file**: `apps/web/src/views/dashboard/settings.tsx`
**Non-DS token count**: 9

**Issues:**
1. **Breadcrumb**: `text-muted-foreground` → `text-ink-3`
2. **Title**: `text-foreground` → `text-ink`; subtitle `text-muted-foreground` → `text-ink-3`
3. **Section title**: `text-foreground` → `text-ink` (should NOT use `text-destructive` for danger sections — DS uses `text-terra`)
4. **Section description**: `text-muted-foreground` → `text-ink-3`
5. **Row labels**: `text-foreground` → `text-ink`; `text-muted-foreground` → `text-ink-3`
6. **Delete dialog**: `text-destructive` → should use terra or a specific warning style; `bg-card border-border/60` → `bg-paper-2 border border-border`
7. **Toggle**: DS uses `bg-sage` (on) / `bg-paper-3` (off) with knob

**DS-specific patterns missing:**
- Section wrapper: `bg-paper-2 border border-border rounded-md overflow-hidden` with section header icon + title above
- Export button: `border border-border-strong text-ink-2 rounded-sm` (DS secondary style)
- Delete button: `bg-terra text-white rounded-sm` (DS uses `var(--color-terra)` which maps to `bg-terra`)

---

### 🟡 World Rankings — `/world`

**DS spec**: `WorldRankingsScreen.jsx`
**Web file**: `apps/web/src/views/experience-by-world.tsx`
**Non-DS token count**: 3

**Issues:**
1. **Breadcrumb**: `text-muted-foreground` → `text-ink-3`
2. **Title**: `text-foreground` → `text-ink`; subtitle `text-muted-foreground` → `text-ink-3`

**DS-specific patterns missing:**
- **Podium section**: DS has a 3-col podium display (2nd/1st/3rd) before the full table. The current web app may not have this visual.
- **World selector**: DS shows `bg-paper-2 border border-border-strong rounded-sm` select dropdown with mono label above
- **Table header**: DS uses `bg-paper-3 border-b border-border font-mono text-[10px] uppercase text-ink-3`
- **Rank number**: top 3 in `text-sage font-medium`, others in `text-ink-4`
- **Vocation badge**: `bg-paper-3 text-ink-2 font-mono text-[10px] rounded-full` (neutral, no brand color)
- **XP column**: `text-sage font-medium text-right`

---

### 🟢 Tools Home — `/tools`

**DS spec**: `ToolsScreen.jsx`
**Web file**: `apps/web/src/views/tools/tools.tsx`
**Non-DS token count**: 5

**Issues:**
1. **Breadcrumb**: `text-muted-foreground` → `text-ink-3`
2. **Title**: `text-foreground` → `text-ink`; subtitle `text-muted-foreground` → `text-ink-3`
3. **Tool card title hover**: `text-foreground mb-1.5 group-hover:text-sage` → DS uses `text-ink mb-[7px]` (no hover color change on title — hover is border only)
4. **Tool card description**: `text-muted-foreground` → `text-ink-2`

**DS-specific patterns missing:**
- Tool icon circle: DS uses `bg-sage-light` circle with `text-sage` icon, not `bg-primary/10`
- "New" badge: DS uses `bg-ink text-paper font-mono text-[9px] px-[8px] py-[3px] rounded-full` (not colored)
- Card grid: DS uses `grid-cols-3` (not `grid-cols-2` or auto-fill); card `bg-paper-2 border border-border rounded-md p-[20px]` with `hover:border-border-strong`

---

### 🟢 Dashboard Home — `/dashboard`

**DS spec**: `DashboardScreen.jsx` (uses high-level DS component library — `Metric`, `RankTable`, `Banner`, `Button`)
**Web file**: `apps/web/src/views/dashboard/dashboard.tsx`
**Non-DS token count**: 2

**Issues:**
1. `text-muted-foreground` × 2 — likely breadcrumb or subtitle
2. DS shows: greeting `text-ink font-light`, metrics in 3-col `Metric` cards, `Banner` with sage tone, `RankTable`, action buttons

**Note**: This screen uses DS abstract components (`Metric`, `RankTable`, `Banner`) that are implemented in `packages/ui` or inline. The web app implements these directly. Minor token-level conformance needed.

---

### 🟢 Party Invite — `/dashboard/party/invite`

**DS spec**: Part of `PartyTrackerScreen.jsx` (InviteModal)
**Web file**: `apps/web/src/views/dashboard/party-invite.tsx`
**Non-DS token count**: 7

**Issues:**
1. Token violations: `text-muted-foreground`, `bg-card` likely in the invite link input area
2. DS shows: link input row `bg-paper-2 border border-border-strong rounded-sm overflow-hidden`; Copy button `bg-paper-3 border-l border-border text-ink-2`; expiry note `font-mono text-[11px] text-ink-3`
3. Action buttons: Close = `border border-border-strong text-ink-2 rounded-sm`; Copy = `bg-ink text-paper rounded-sm`

---

## Summary: Ordered Fix Priority

| Priority | Screen | File | Issues |
|----------|--------|------|--------|
| 🔴 1 | Charm Finder | `tools/charm-finder.tsx` | 38 violations (fetch DS spec first) |
| 🔴 2 | Loot Split | `tools/loot-split.tsx` | 37 violations + layout |
| 🔴 3 | XP Simulator | `experience-simulator.tsx` | 36 violations (fetch DS spec first) |
| 🔴 4 | Boss Room | `tools/boss-room.tsx` | 31 violations (fetch DS spec first) |
| 🔴 5 | Boss Companion | `tools/boss-companion.tsx` | 29 violations (fetch DS spec first) |
| 🔴 6 | Compare Characters | `compare-characters.tsx` | 25 violations (fetch DS spec first) |
| 🔴 7 | My Characters | `dashboard/characters.tsx` | 18 violations + layout |
| 🟡 8 | Profit Manager | `dashboard/profit-manager.tsx` | 13 violations + layout |
| 🟡 9 | Party List | `dashboard/party-list.tsx` | 7 violations |
| 🟡 10 | Settings | `dashboard/settings.tsx` | 9 violations |
| 🟡 11 | World Rankings | `experience-by-world.tsx` | 3 violations + podium missing |
| 🟢 12 | Tools Home | `tools/tools.tsx` | 5 violations + icon circles |
| 🟢 13 | Party Invite | `dashboard/party-invite.tsx` | 7 violations |
| 🟢 14 | Dashboard Home | `dashboard/dashboard.tsx` | 2 violations |
| ⚠ 15 | Character sub-components | `components/characters/*.tsx` | Unknown — audit needed |

---

## DS Token → Tailwind Class Reference

| DS CSS var | Tailwind class |
|-----------|---------------|
| `--color-ink` | `text-ink` |
| `--color-ink-2` | `text-ink-2` |
| `--color-ink-3` | `text-ink-3` |
| `--color-ink-4` | `text-ink-4` |
| `--color-paper` | `bg-paper` / `text-paper` |
| `--color-paper-2` | `bg-paper-2` |
| `--color-paper-3` | `bg-paper-3` |
| `--color-sage` | `text-sage` / `bg-sage` |
| `--color-sage-light` | `bg-sage-light` |
| `--color-sage-mid` | `border-sage-mid` |
| `--color-sage-dark` | `text-sage-dark` |
| `--color-terra` | `text-terra` / `bg-terra` |
| `--border-color` | `border-border` |
| `--border-color-strong` | `border-border-strong` |
| `--radius-md` | `rounded-md` (10px) |
| `--radius-sm` | `rounded-sm` (6px) |
| `--radius-pill` | `rounded-full` |
| `var(--font-mono)` | `font-mono` |
| `var(--font-sans)` | `font-sans` |

## Common Replacements

| Old (shadcn) | New (DS) |
|---|---|
| `text-muted-foreground` | `text-ink-3` (or `text-ink-4` for very subdued) |
| `text-foreground` | `text-ink` |
| `bg-card` | `bg-paper-2` |
| `bg-muted` | `bg-paper-3` |
| `text-primary` | `text-sage` (links/accent) or `text-ink` |
| `text-destructive` | `text-terra` |
| `text-success` | `text-sage` |
| `border-border/50` → | `border-border` (no opacity) |
| `bg-card/20` → | `bg-paper-2` |
| `bg-muted/50` → | `bg-paper-3` |
| `rounded-xl` → | `rounded-md` |
| `rounded-lg` → | `rounded-md` |
| `bg-primary/10` → | `bg-sage-light` |
| `border-primary/20` → | `border-sage-mid` |
| `text-primary` hover → | `text-sage` |
