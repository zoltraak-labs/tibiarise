# Design — DS Adherence Sweep

## Strategy

**Foundation-first, then area sweeps, then purge.** Tokens and fonts are
corrected centrally (`globals.css` + 2 layouts) so semantic-token consumers
update for free; then each of the 29 files is de-slopped (off-palette → DS
token, effect → flat); finally the now-unused legacy utilities/tokens are
deleted from `globals.css` and a repo-wide gate proves purity.

### Why this order

Deleting utilities from `globals.css` first would break the 86 component
usages mid-flight. So: (1) fix the foundation that is purely additive/corrective
(fonts, radius, dark values); (2) migrate component usages off the legacy
utilities; (3) delete the legacy utilities **last** — safe only once consumers
are gone, verified by the adherence grep.

## Where things live

- `apps/web/src/app/[locale]/(public|private)/layout.tsx` — next/font: `DM_Sans`,
  `DM_Mono` → CSS vars `--font-dm-sans`, `--font-dm-mono`; `<body>` className.
- `apps/web/src/app/globals.css` — `@theme inline` font + radius mappings;
  `.dark` palette; deletes legacy tokens/utilities (final phase).
- `packages/ui/src/styles.css` — already DS-correct; **no change** (source of
  `--ink/--paper/--sage/...`).
- 29 `.tsx` files — class-level edits per mapping tables below.
- `scripts/check-ds-adherence.sh` — **new**; greppable gate.

## Font wiring

`next/font/google` exposes `DM_Sans` (300/400/500/600) and `DM_Mono` (400/500):

```ts
const dmSans = DM_Sans({ subsets:["latin"], weight:["300","400","500","600"], variable:"--font-dm-sans" });
const dmMono = DM_Mono({ subsets:["latin"], weight:["400","500"], variable:"--font-dm-mono" });
// body className: `${dmSans.variable} ${dmMono.variable} font-sans ...`
```

`globals.css` `@theme inline`: `--font-sans: var(--font-dm-sans); --font-mono:
var(--font-dm-mono);` — delete `--font-heading`. `font-heading` usages →
`font-sans` + explicit weight (`font-medium` for headings, `font-light` for
hero/display), since DS heading = DM Sans 500 and display = 300.

## Radius

Replace in `@theme inline`:

```
--radius-sm:6px; --radius-md:10px; --radius-lg:14px; --radius-xl:20px; --radius-pill:100px;
```

Remove the `--radius:12px` calc base + `2xl/3xl`. Map stray `rounded-2xl/3xl`
→ `rounded-xl`.

## Dark-mode palette (DSA-05)

```
--paper:#F6F4F0; --paper-2:#16120E; --paper-3:#1E1A14; --paper-4:#252018;
--ink:#F6F4F0;  --ink-2:#C4BFB6;   --ink-3:#7A766E;   --ink-4:#48443E;
--background:#16120E; --sidebar:#1E1A14;
--primary:var(--sage-mid); --sage-light:rgba(122,173,110,0.14);
--border:rgba(246,244,240,0.08); --border-strong:rgba(246,244,240,0.14);
```

(Replaces the `#0c0a08` theme.)

## Color mapping (off-palette → DS)

| Found | Typical context | DS replacement |
| --- | --- | --- |
| rose / red | form errors, destructive | `text-terra` / `text-destructive`, `bg-terra-light` |
| emerald / green | positive, timers up | `text-sage`, `bg-sage-light` |
| blue / sky / indigo | TC value, "magic", info | data → `text-ink-2`; accent → `text-sage` |
| amber / yellow / gold | warning, legendary tier | caution → `text-terra`; neutral highlight → `text-ink` on `bg-paper-3` |
| purple / violet / fuchsia | epic tier, "magic" | `text-sage` (accent) or `text-ink` |
| cyan / teal | rare tier | `text-sage-mid` / `text-ink-2` |
| slate / pink | neutral tiers, misc | `text-ink-3` / `bg-paper-3` neutrals |
| `badge-tier-*` (oklch glow) | gamified badges | flat DS badge: `bg-sage-light text-sage` (earned) / `bg-paper-3 text-ink-3` (locked), no animation |

**Rule of thumb:** positive → sage, negative/caution → terra, everything else →
ink/paper neutral. **One** sage accent per view.

## Effect mapping (non-DS → DS)

| Found | DS replacement |
| --- | --- |
| glass / glass-premium / backdrop-blur | flat `bg-card border border-border` |
| bg-gradient-* | solid `bg-card` / `bg-paper-2` |
| stat-card-profit/danger/primary | flat card + subtle `bg-sage-light` / `bg-terra-light` tint, no gradient |
| shadow-* | remove (DS = no shadow) |
| hover-lift (translateY) | DS feat-card hover: `hover:bg-paper-3 hover:border-border-strong` |
| shimmer / pulse-glow | remove; use `<Skeleton>` for loading |
| nav-active-indicator gradient | sage solid left border (already in sidebar) |
| `body::after` noise overlay | remove (flat paper) |

## Adherence check (the gate)

`scripts/check-ds-adherence.sh` greps `apps/web/src` for (a) disallowed fonts,
(b) off-palette color classes, (c) premium-effect classes/shadows; prints
offending `file:line`; exits 1 on any hit. Used as the per-phase gate (scoped to
the phase's dir) and the final gate (whole tree). Re-run by the Verifier with a
**discrimination test** (reintroduce one `text-blue-500` → expect exit 1).

## Phase plan (6 phases → tasks.md)

1. Typography foundation (DSA-01)
2. Token foundation: radius + dark (DSA-02, DSA-05)
3. Adherence script + Shell + Home (DSA-06, DSA-07)
4. Characters / Compare / Tools (DSA-08/09)
5. Party / Dashboard / Profit (DSA-08/09)
6. Header / utils + `globals.css` purge + final gate (DSA-03/04/10)

## Risks

- **DM Mono weights**: only 400/500 — audit `font-mono` for 600/700 reliance.
- **Loss of depth**: removing shadows/gradients may flatten separation — lean on
  hairline borders + paper surface steps.
- **Heavy gate**: `next build` is slow; use `tsc --noEmit`/`next lint` per phase,
  full `next build` once at the end.
