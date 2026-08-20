---
name: TibiaRise
platform: web
---

# TibiaRise — Design System

> Documented from the running application on 2026-08-20, measured in the browser
> rather than read off the source. Where the rendered result disagrees with
> intent, this file records the rendered result and flags the drift, because the
> rendered result is what users get.
>
> Token definitions live in two places: `packages/ui/src/styles.css` holds the
> light palette and the `@theme` mapping; `apps/web/src/app/globals.css` imports
> it and overrides for dark mode. `CLAUDE.md` also references a canonical kit at
> `ui_kits/tibiarise-app/index.html` — **that path does not exist in the
> repository**. Either restore it or drop the reference; until then this file is
> the reference.

## Overview

A warm medieval-parchment system for a Tibia progression tracker. Two surfaces
of character: **ink on paper** for structure, and **sage green** for anything
that represents progress or gain. Terra red is reserved for loss — deaths,
negative balances, staleness.

The system is typographically led. There are no shadows anywhere; depth comes
entirely from 1px borders and from stepped paper surfaces. Numbers are always
monospaced, which is what makes columns of experience figures readable and is
the single most identity-carrying decision in the system.

**Dark mode is the default and always has been.** `providers.tsx` sets
`defaultTheme="dark"` via next-themes, using a class rather than a media query,
so `prefers-color-scheme` has no effect on first load. The light palette is
reachable only through the explicit theme control. Both are maintained; dark is
what almost every visitor sees.

## Colors

Four ink steps and four paper steps per theme, plus two accents. Every value
below is the literal token, and every contrast figure was computed against the
paper surface the token actually appears on.

### Light

| Token | Value | Role |
|---|---|---|
| `--ink` | `#16120e` | Primary text |
| `--ink-2` | `#48443e` | Secondary text |
| `--ink-3` | `#5f5b53` | Muted text, labels, `--muted-foreground` |
| `--ink-4` | `#c4c0b8` | Placeholders, disabled, chart gaps |
| `--paper` | `#f6f4f0` | Page ground |
| `--paper-2` | `#edeae4` | Card |
| `--paper-3` | `#e0ddd6` | Inset / nested surface |
| `--paper-4` | `#d4d0c8` | Hover / deepest inset |
| `--sage` | `#4a6741` | Accent, gain, links |
| `--sage-mid` | `#7aad6e` | Chart fill, rings |
| `--sage-light` | `#ebf0e8` | Tinted accent background |
| `--sage-dark` | `#324728` | Accent text on tint |
| `--sage-contrast` | `#ffffff` | Text on a solid sage fill (6.35:1) |
| `--terra` | `#a05040` | Loss, as a fill |
| `--terra-text` | `#8a4534` | Loss, as text (4.58:1 worst case) |
| `--terra-light` | `#f0e8e4` | Tinted loss background |

### Dark (default)

| Token | Value | Role |
|---|---|---|
| `--ink` | `#f0ede8` | Primary text |
| `--ink-2` | `#aaa59c` | Secondary text |
| `--ink-3` | `#bebebe` | Muted text (7.7:1 on `--paper-2`) |
| `--ink-4` | `#8f8e8d` | Placeholders, chart gaps |
| `--paper` | `#24211a` | Page ground |
| `--paper-2` | `#2d2a22` | Card |
| `--paper-3` | `#363228` | Inset / nested surface |
| `--paper-4` | `#403d35` | Hover / deepest inset |
| `--sage` / `--sage-mid` | `#7aad6e` | Accent, gain |
| `--sage-light` | `rgba(74,103,65,0.28)` | Tinted accent background |
| `--sage-dark` | `#a8d69c` | Accent text on tint |
| `--sage-contrast` | `#24211a` | Text on a solid sage fill (6.14:1) |
| `--terra` | `#c46b58` | Loss, as a fill |
| `--terra-text` | `#e09a88` | Loss, as text (4.72:1 worst case) |

**Why `--sage-contrast` and `--terra-text` exist.** An accent that works as a
fill in one theme does not work as a fill in the other. White on the dark-mode
sage measures 2.62:1; near-black on it measures 6.14:1. Likewise `--terra` as a
foreground failed AA on the darker paper surfaces in both themes. Use
`text-sage-contrast` on a solid sage fill and `text-terra-text` for terra as a
foreground; never `text-terra` and never `text-white` on sage.

**Focus.** `Button` draws a 2px `outline` in `--sage` at a 2px offset, on
`focus-visible` only. It previously used a `focus:` ring in `--sage-light`,
which in dark mode is `rgba(74,103,65,0.28)` over `--paper-2` and composites to
roughly **1.2:1** — only the 1px white ring-offset hairline was visible, and it
fired on mouse clicks too. An outline needs no offset colour, so it works on
every paper step instead of assuming one.

**Text on a sage tint is `--sage-dark`, never `--sage`.** Measured: `--sage` on
the dark-mode `--sage-light` tint is **4.43:1**, which fails AA at the 11–14px
these elements use. `--sage-dark` is 7.04:1 dark and 8.78:1 light. The avatar
initial and the streak pill were both using `--sage`.

**Known drift.** The sidebar wordmark renders `--sage` on `--paper-2` at
**2.26:1** and is the one remaining AA failure in the shell. Badge tier colors
were audited against their own tints on 2026-08-20: light-mode bronze measured
3.98:1 and gold 3.66:1 at 11px, and both foregrounds were darkened
(`#9b6b38` → `#7d5326`, `#907830` → `#6f5c1f`) to clear 5.5:1. Silver (5.29:1)
and sapphire (4.85:1) already passed. The dark-mode values pass throughout.

## Typography

Two families, both from `next/font/google`, exposed as `--font-sans` and
`--font-mono`:

- **DM Sans** — prose, headings, button labels. Weights 300/400/500/600.
- **DM Mono** — every number, every uppercase micro-label, breadcrumbs, dates,
  legends. Weights 400/500.

The split is the rule that carries the identity: **if it is a quantity, a date,
or a label, it is mono.** Measured on the character profile, mono outnumbers sans
inside `<main>` roughly 4:1.

### Scale as rendered

| Size | Use |
|---|---|
| 72px / 300–500, `-0.04em` | Hero figure (level). `clamp(44px,7vw,72px)` |
| 30px / 500, `-0.03em` | Page title (`h1`) |
| 20px / 400–500 | Supporting hero figures |
| 15px / 500 | Card and section titles (`h2`) |
| 13–14px / 400–500 | Body, stat values |
| 12px / 400 | Mono body, table cells, captions |
| 11px / 400–500, `0.06–0.12em` uppercase | Mono micro-labels, legends, axis ticks |

**11px is the floor.** Nothing inside `<main>` renders below it. This is a
deliberate change: the profile previously rendered 71 of 216 text elements at
9px or 10px, including every table header. Some global chrome — the sidebar
section labels and the mobile dock — is still 9–10px and has not been brought up.

Ten distinct sizes render on the profile. That is more than the scale above
implies and is worth consolidating, but every one of them is now legible.

## Layout

- **Page rhythm**: `px-8` gutters, `mb-[14px]` between stacked cards. 14px is
  the system's block gap and appears throughout rather than a Tailwind step.
- **Shell**: a 220px fixed left sidebar at desktop, replaced by a bottom dock at
  mobile widths. `<main>` is the only landmark the page content owns; there is
  **no `header` and no `footer` landmark** anywhere in the public shell.
- **Content columns**: full-bleed hero, then a `md:grid-cols-2` pairing of
  identity card and progress log, then full-width blocks.
- **Reading measure**: hero prose is capped at `max-w-[620px]`, recovery copy at
  `max-w-[560px]`.
- **Touch targets**: 44px minimum. The default `Button` size carries `min-h-11`;
  inline text links and the 24px verified seal are the documented exceptions (the
  seal meets WCAG 2.5.8's 24px floor, not the 44px AAA target).

  **A documented minimum is not an enforced one.** `size="sm"` carries no height
  floor at all, and the experience table's pagination carets were 28×28 with no
  accessible name — the two smallest interactive elements on the profile, on the
  control that pages its primary content. Measure the rendered box; do not read
  the intent off the variant.
- **Charts are responsive, never fixed-width.** A hardcoded `minWidth` inside
  `overflow-x-auto` silently hid 40% of the timeline at 390px.

## Elevation

**There is none.** Zero box-shadows render anywhere on the profile. Depth is
expressed by:

1. **Stepped paper**: `--paper` → `--paper-2` → `--paper-3` → `--paper-4`.
2. **1px borders**: `--border` at 10% ink, `--border-strong` at 18%.

This is coherent and worth keeping, but it has a failure mode: because a border
is the only depth cue, nesting a bordered card inside a bordered card inside a
bordered card reads as noise rather than hierarchy. The detector counted 18 such
nestings on this page. **Prefer a paper step over a new border** when expressing
containment inside an existing card.

## Shapes

| Radius | Token | Use |
|---|---|---|
| 1px | — | Chart bar caps, legend swatches |
| 6px | `rounded-sm` | Cards, inputs, chips, buttons — the default |
| 10px | `rounded-md` | Dialogs, large cards |
| 20px / 100px | `rounded-pill` | Pills and circular avatars |

**Known drift**: 20px and 100px are two different pill idioms doing the same
job, and both render on this page. Pick one.

## Components

From `@tibiarise/ui` (Radix primitives + Tailwind, exported via
`packages/ui/src/index.ts`): `Button`, `Card`, `Dialog`, `Tooltip`, `Table`,
`Badge`, `Alert`, `Skeleton`, `Input`, `Form`, `Separator`, `DropdownMenu`,
`MetricBox`, `Feedback`. Storybook is the development environment.

`Button` variants: `default` (ink fill), `accent` (sage fill — the primary
action), `outline`, `secondary`, `ghost`, `link`, `destructive`.

Surface-specific patterns on the character profile:

- **Hero** — one dominant figure, a progress bar, a rank line, then a supporting
  `<dl>` row. Leads with what the domain asks about, not with an aggregate.
- **Stat tile** — mono uppercase 11px label over a mono 13px value on
  `--paper-3` inside a bordered card. The system's default way to show a number.
- **Freshness stamp** — mono 12px under the page title, switching to
  `--terra-text` with a warning glyph past the staleness threshold.
- **Timeline** — calendar-domain bar chart, `aria-hidden` because the table below
  is the accessible reading of the same data, with a legend distinguishing
  gained / zero / untracked.

  **Correction (2026-08-20):** this file previously claimed the timeline was
  properly `aria-hidden`. That was true of the wrapper and false of what
  rendered: recharts put `tabIndex="0"` and `role="application"` on its own
  `<svg>` *inside* the hidden wrapper, producing a focusable node in an
  `aria-hidden` subtree that announced the concatenated axis ticks. Marking a
  wrapper hidden does not disarm what the chart library puts inside it — pass
  `accessibilityLayer={false}` as well.

## Do's and Don'ts

**Do**

- Put every quantity, date, and micro-label in DM Mono. It is the identity.
- Express depth with a paper step. Reach for a border only at the outermost edge.
- Use `text-sage-contrast` on solid sage, and `text-terra-text` for terra text.
- Render `—` for a figure the data cannot support, and say why nearby.
- Name the window a number describes ("last 56 days"), never a calendar period
  the data does not actually cover.
- Give every section a real `h2`. The page must be navigable by heading.
- Mark decorative charts `aria-hidden` **only** when the same data is reachable
  as text.

**Don't**

- Don't render a value below 11px inside content.
- Don't use `text-white` on a sage fill, or bare `text-terra` as a foreground.
- Don't style a section title as a `div`.
- Don't present a derived or assumed number in the visual language of a
  measurement — no full-width 100% bars for a value computed from a formula.
- Don't give a chart a fixed pixel minimum inside `overflow-x-auto`.
- Don't add a box-shadow. The system has none; one would read as a foreign body.
- Don't state the same figure twice under two labels. If two tiles would show the
  same number, drop one.
- Don't hardcode a user-facing string. Three locales or it is unfinished.
- Don't format a number, date, or plural without the route's locale. `useFormatter`
  from next-intl is the only path: a hardcoded `en-US`, a bare
  `new Intl.NumberFormat()` (which follows the *browser*), and a bare
  `toLocaleDateString()` were all live on this one page. Counts need ICU
  `plural`, or `n=1` ships as "about 1 days".
- Don't pick a string by comparing another translation to a literal. The cookie
  banner chose its link label with `t("customize") === "Personalizar"`, and
  Spanish's "customize" is also "Personalizar", so `/es` shipped a Portuguese
  label. Add a key.
- Don't put meaning in a hover-only surface. A `Tooltip` is unreachable on touch
  and its trigger does nothing on Enter; use a `Popover` when the content is the
  point rather than a hint.
- Don't stand a Unicode glyph in for an icon. Icons come from
  `@phosphor-icons/react` at a consistent size and weight.
- Don't let a control claim coverage it does not have. A range option labelled
  "All" that returns a 30-day slice of a 237-day history is worse than no option.
