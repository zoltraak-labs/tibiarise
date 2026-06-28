# Tasks — DS Adherence Sweep

**Gate legend:** `AC` = adherence check (`bash scripts/check-ds-adherence.sh [scope]`),
`TS` = `npx tsc --noEmit` (or `next lint`) in `apps/web`, `BUILD` = `next build`.
One atomic commit per task. Each task: edit → gate passes → commit.

## Phase 1 — Typography foundation (DSA-01)

- [x] **T1.1** Swap fonts in `(public)/layout.tsx` + `(private)/layout.tsx` to
  `DM_Sans` + `DM_Mono` (vars `--font-dm-sans`, `--font-dm-mono`); update
  `<body>` className; remove Sora/Geist/JetBrains imports.
  → Gate: grep no `Sora|Geist|JetBrains` in layouts; TS. Commit.
- [x] **T1.2** `globals.css` `@theme inline`: `--font-sans`→`var(--font-dm-sans)`,
  `--font-mono`→`var(--font-dm-mono)`; delete `--font-heading`.
  → Gate: grep; TS. Commit.
- [x] **T1.3** Replace all `font-heading` usages (~15) → `font-sans` + weight
  (`font-medium`; `font-light` for hero/display).
  → Gate: grep no `font-heading` in `apps/web/src`; TS. Commit.

## Phase 2 — Token foundation: radius + dark mode (DSA-02, DSA-05)

- [x] **T2.1** `globals.css` radius → DS scale (sm6/md10/lg14/xl20/pill100); remove
  `--radius` calc base; map stray `rounded-2xl/3xl` → `rounded-xl`.
  → Gate: grep radius values; TS. Commit.
- [x] **T2.2** `globals.css` `.dark` → DS dark palette (`#16120E` surfaces, ink
  inversions, sage-mid accent, `--sage-light` rgba). Remove `#0c0a08`.
  → Gate: grep no `#0c0a08`; TS. Commit.

## Phase 3 — Adherence gate + Shell + Home (DSA-06, DSA-07)

- [x] **T3.1** Add `scripts/check-ds-adherence.sh` (fonts / off-palette colors /
  premium-effects greps; exit 1 on violation; accepts optional path scope).
  → Gate: script runs; reports current violation set. Commit.
- [ ] **T3.2** Shell: `desktop-sidebar.tsx` width → 220px, drop any gradient;
  verify section labels / nav active / user card vs `index.html`;
  `mobile-bottom-dock.tsx` de-slop (effects → flat).
  → Gate: `AC components/layout`; TS. Commit.
- [ ] **T3.3** Home: `page.tsx` hero clamp → 40→72; `home/home-dashboard.tsx` +
  `home/features-section.tsx` → flat DS cards (remove glass/gradient/shadow).
  → Gate: `AC components/home app/[locale]/(public)/page.tsx`; TS. Commit.

## Phase 4 — Characters / Compare / Tools (DSA-08/09)

- [ ] **T4.1** `characters/badges.tsx` (tiers → DS palette; drop `badge-tier-*` +
  oklch) + `characters/progress-timeline.tsx`. → Gate: `AC components/characters`; TS. Commit.
- [ ] **T4.2** `views/compare-characters.tsx` (rose→terra) +
  `components/compare-characters/character-card.tsx`. → Gate: `AC`; TS. Commit.
- [ ] **T4.3** `views/character-profile.tsx` (amber→terra/neutral). → Gate: `AC`; TS. Commit.
- [ ] **T4.4** `views/tools/*` (boss-companion, boss-room + flagged) emerald→sage,
  effects→flat; `views/experience-simulator.tsx`. → Gate: `AC views/tools views/experience-simulator.tsx`; TS. Commit.

## Phase 5 — Party / Dashboard / Profit (DSA-08/09)

- [ ] **T5.1** `components/party/*` (balance-tab, drops-tab, hunt-sessions-tab,
  party-overview-tab, invite-dialog, create-party-dialog): blue→sage/ink,
  effects→flat. → Gate: `AC components/party`; TS. Commit.
- [ ] **T5.2** `views/dashboard/*` (party-dashboard, party-invite, characters) +
  `components/dashboard/*` + `views/public-party.tsx`. → Gate: `AC views/dashboard components/dashboard views/public-party.tsx`; TS. Commit.
- [ ] **T5.3** Profit-manager files flagged by AC. → Gate: `AC components/profit-manager`; TS. Commit.

## Phase 6 — Header / utils + globals purge + final gate (DSA-03/04/10)

- [ ] **T6.1** `components/header/*` (header, mobile-header) + `components/utils/*`
  (cookie-consent, cookie-preferences-dialog). → Gate: `AC components/header components/utils`; TS. Commit.
- [ ] **T6.2** Purge `globals.css`: delete `.glass*`, `.shimmer`, `.hover-lift`,
  `.pulse-glow`, `.bg-gradient-*`, `.stat-card-*`, `.badge-tier-*`, noise overlay,
  `--color-gold/forest/magic/tprimary`, gold `--warning`.
  → Gate: `AC` globals section clean; TS. Commit.
- [ ] **T6.3** Final: repo-wide `bash scripts/check-ds-adherence.sh` exits 0;
  `next build` passes. → Gate: `AC` (whole tree) = 0; BUILD. Commit.

## Then: Verifier (auto, never prompted)

Fresh sub-agent re-derives coverage: re-runs `check-ds-adherence.sh` + `next
build`, spec-anchors each AC's grep to DS token values, runs the discrimination
sensor (reintroduce one off-palette class → gate must fail), writes
`validation.md`, distills lessons from any grounded failure.
