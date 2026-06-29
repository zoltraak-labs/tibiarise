# TibiaRise — Design System

A complete visual identity and component system for **TibiaRise**, a tracking and analytics tool for serious [Tibia](https://www.tibia.com) players. The product logs daily exp progression, hunt efficiency and server rankings — and the brand exists to feel **precise, trusted, and unlike anything else in the ecosystem** (which skews dark-navy, neon, and pixel-art gaming).

> "Track your character's daily exp progression, analyse hunt efficiency across sessions and see exactly where you stand on your server — with no noise, no filler."

## Sources

- `uploads/tibiarise-brand-guide.html` — the canonical Brand Identity Guide (v1.0, 2025). Every token, type ramp, component spec, voice rule and do/don't here is derived from it.
- **No codebase or Figma file was provided.** The UI kit is built from the guide's "UI components" section and extended faithfully in the same vocabulary — see Caveats.
- Product domain referenced in the guide: `tibiarise.app`.

---

## CONTENT FUNDAMENTALS — how TibiaRise writes

The voice is **Precise · Personal · Calm · Useful**. Copy reads like a competent teammate stating facts, not a marketer.

- **Precise** — real numbers, never approximations. "You gained 1.48M exp" not "you did great today."
- **Personal** — speaks to the player's _character_ and _their_ data ("your hunt", "your rank"), never a generic "user".
- **Calm** — no hype, **no exclamation marks**. Confidence doesn't shout.
- **Useful** — every sentence earns its place. No "welcome back!" pleasantries, no filler.

**Mechanics**

- **Person:** second person ("your character", "you gained"). The product is the quiet narrator.
- **Casing:** sentence case everywhere — headings, buttons, labels. No Title Case CTAs.
- **Punctuation:** UI labels take **no terminal punctuation**; full sentences in body/banners do. Never exclamation marks.
- **Spelling:** British-leaning ("analyse"), consistent with the guide.
- **Emoji:** never in UI copy. (Listed explicitly under "words to avoid".)
- **Numbers:** abbreviate big values (1.48M, +2.15B), tabular mono, with ↑/↓ for direction.

**Words that fit:** track, analyse, compare, view, export · progression, efficiency, consistency · your character / hunt / rank · yesterday, this week, last session.
**Words to avoid:** immersive, powerful, ultimate, epic, discover, unlock, seamless, leverage, journey (as hype), adventure, battle.

| Write like this                                        | Not like this                                  |
| ------------------------------------------------------ | ---------------------------------------------- |
| Your best hunt was Monday — 1.8M exp in 4 hours.       | Discover a new level of immersion in Tibia!    |
| 3 levels from your weekly goal.                        | You're almost there! Keep going!               |
| Character not found. Check the spelling and try again. | Oops! We couldn't find that. Please try again. |
| Track your character                                   | Start Tracking Your Character Now!             |
| No hunts tracked yet. Add your first one.              | Nothing here yet. Start your journey today! 🎮 |

---

## VISUAL FOUNDATIONS

**Overall vibe** — warm, editorial, instrument-like. Closer to a well-set financial dashboard or a print specimen than a gaming UI. Restraint is the whole point.

**Color**

- Neutrals are **warm**, not grey: ink (`#16120E`) through paper (`#F6F4F0`). **The page background is always Paper — never pure `#FFFFFF`, never dark navy.** The warmth is what separates TibiaRise from generic SaaS.
- A **single accent: Sage `#4A6741`.** Used _once per view_ — the wordmark "rise", the mark's arrow, one primary CTA, and positive data. Never two sage elements competing.
- **Terracotta `#A05040` is data-only** — negative deltas and errors. Never decorative, never branding.
- No other hues. Never mix sage with blue, gold, or red as a secondary accent.

**Type**

- **DM Sans** for display & UI — weight **300 recedes** (context), weight **500 leads** (emphasis). This light→medium rhythm is the signature (see the wordmark: light "tibia", medium "rise").
- **DM Mono** for **all** data, numbers, labels, metadata, timestamps. Labels are uppercase, +0.10em, ~11px.
- Tight display tracking (−0.03em); body at 14px / 1.7 line-height. Never body below 14px or data below 12px.

**Backgrounds & texture** — flat warm fills only. **No gradients, no images, no patterns, no pixel art, no game screenshots.** Surfaces are distinguished by subtle paper steps (Paper → Paper-2 → Paper-3), not shadow.

**Borders & elevation** — **0.5px hairlines throughout** (never 1px/2px on hairlines). Elevation is communicated by border + a half-step darker surface, **never drop shadows, glows, or blur.** The one exception: a soft sage focus ring (`0 0 0 3px #EBF0E8`) on inputs.

**Corner radii** — modest: 0 (tables/dividers), 6px (buttons/inputs), 10px (cards/metrics), 14px (panels), 20px (heroes/modals). Pills (100px) for badges/avatars only.

**Cards** — Paper-2 fill, 0.5px hairline border, 10–14px radius, **no shadow**. Generous interior padding (16–24px). Density reads as "legacy" — give tables and lists room to breathe.

**Animation & states** — quiet. Short 120ms ease transitions on color/border. No bounces, no infinite loops. Hover = a step darker on the same hue (or `active` nav turning ink + medium weight). Press = no shrink theatrics. The brand never draws attention to motion.

**Imagery** — there essentially is none. Character identity is a **monogram avatar** (initials in a sage-tinted circle), not a photo or portrait. Keep it that way.

**Layout** — centered content, max-width ~900px. Fixed 52px top nav. The leaderboard table is the hero pattern.

---

## ICONOGRAPHY

TibiaRise is **deliberately icon-light** — this is part of the identity.

- **The directional arrows `↑` / `↓` (Unicode U+2191 / U+2193) are the core icon language.** They prefix deltas, badges, banners and voice examples — sage `↑` for gains, terracotta `↓` for losses. Use these literal glyphs, set in DM Mono, rather than an icon library wherever a direction is implied.
- **The brand mark** (`assets/mark.svg`) is the only bespoke graphic: a sage rise-arrow + ink stem + faint 22%-opacity echo. It is reserved for the logo — **never reused as a decorative UI icon.**
- **No icon font, no sprite sheet, no emoji.** Emoji are explicitly banned in UI copy. A `▾` chevron (Unicode) is acceptable for select menus.
- **If a screen genuinely needs UI glyphs** (search, export, settings) that the brand guide doesn't cover, substitute **[Lucide](https://lucide.dev)** at ~1.5px stroke (matches the hairline aesthetic) and recolor to ink — and **flag the substitution**, since the source brand guide specifies none. Prefer doing without.

Assets in `assets/`: `mark.svg` (light), `mark-dark.svg`, `logo-lockup.svg`.

---

## VISUAL & BRAND DO / DON'T

**Do** — use Paper as the page background; keep Sage to one element per view; set all data in DM Mono; pair DM Sans 300 with 500; give tables generous rows; sentence case with no terminal punctuation on labels; 0.5px hairlines everywhere.

**Don't** — put the logo on dark navy; use more than one accent per view; add gradients/glows/shadows; use pixel art or game screenshots; mix sage with another accent; set body <14px or data <12px; use the wordmark without the mark in primary nav; use terracotta for anything but negative data.

---

## INDEX — what's in this system

**Foundations (root)**

- `styles.css` — the one file consumers link. `@import`s only.
- `tokens/colors.css` · `tokens/typography.css` · `tokens/spacing.css` · `tokens/fonts.css` — CSS custom properties + the DM Sans / DM Mono webfont import. 78 tokens (base + semantic aliases).
- `assets/` — `mark.svg`, `mark-dark.svg`, `logo-lockup.svg`.

**Components** (`components/<group>/` — React, namespace `window.TibiaRiseDesignSystem_6de9f1`)

- `core/` — **Button**, **Badge**, **Avatar**, **Card**
- `forms/` — **Input**, **Select**
- `feedback/` — **Toast**, **Banner**
- `data/` — **Metric**, **RankTable**
- `brand/` — **Logo**

Each has `.jsx` + `.d.ts` + `.prompt.md`, and a `*.card.html` showcase per group.

**Guidelines** (`guidelines/` — Design System tab specimen cards): Colors (Ink, Paper, Sage, Semantic), Type (Display, Headings, Mono), Spacing (scale, radius), Brand (logo, voice).

**UI kit** (`ui_kits/tibiarise-app/`) — interactive product recreation: login → dashboard → rankings → character. See its `README.md`.

**Other** — `SKILL.md` (Agent-Skills wrapper), this `readme.md`.

---

## CAVEATS

- **Fonts are loaded from Google Fonts** via `@import` in `tokens/fonts.css` (DM Sans + DM Mono are free/OFL). No local `.ttf` binaries were bundled — if you need offline/self-hosted fonts, ask and I'll vendor the files.
- **No codebase or Figma** was supplied, so the UI kit's screens (login, character detail, weekly chart) are faithful extensions of the brand guide rather than verified reproductions of a shipping product. Flag anything that diverges from the real app.
