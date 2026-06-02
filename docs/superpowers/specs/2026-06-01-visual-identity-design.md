---
name: visual-identity-design
description: Give TibiaRise a memorable, Tibia-themed visual identity using fankit assets, medieval typography, and a thematic color palette
metadata:
  type: project
---

# Visual Identity — TibiaRise Fansite Application

## Context

Cipsoft reviewer noted that TibiaRise uses generic icons and lacks a personal look. The fansite programme requires something memorable that makes visitors want to return. Tibia's official fankit assets are available for use.

## Color Palette

Replace generic purple-heavy palette with medieval dark fantasy theme:

| Token | Hex | Usage |
|-------|-----|-------|
| `--color-gold` | `#C9A84C` | XP highlights, levelup markers, badges |
| `--color-bg-dark` | `#1A1208` | Dark mode background |
| `--color-bg-light` | `#F5EDD6` | Light mode background (parchment) |
| `--color-forest` | `#4A7C4E` | Accent, nature, druid/ranger vocations |
| `--color-magic` | `#3B5BA5` | Accent, magic, sorcerer/paladin vocations |
| `--color-tprimary` | `#5C57F2` | Keep as CTA/action color |

Add tokens to `globals.css` under `@theme`. Update Tailwind config if needed.

## Typography

- **Titles (h1–h3):** `Cinzel` from Google Fonts — Roman-medieval serif, free, excellent for headings
- **Body:** Keep `Inter` — readable, modern, good contrast with Cinzel
- Load Cinzel via `next/font/google` in layout

## Assets from Fankit

Use Tibia official fankit assets (https://www.tibia.com/forum/?action=announcement&announcementid=87&boardid=89516):

| Location | Asset | Purpose |
|----------|-------|---------|
| Homepage hero | Dragon Lord or iconic creature | Decorative background element, right side |
| Tools page cards | Already using `.gif`/`.webp` sprites — extend pattern to all cards | Contextual item icons |
| Loot split page | Treasure chest sprite | Visual cue for "paste session log here" |
| 404 page | Gravestone or Death sprite | Humorous, on-brand error page |
| Streak stat | Fire/flame sprite | Reinforce streak concept |
| Language selector | Remove generic GlobeIcon, use flag icons already imported | Already exists, just style cleanup |

All sprites go in `/public/assets/` following existing convention.

## Header

- Add subtle parchment texture to header background (CSS `background-image` pattern or lightweight SVG)
- Evaluate `logo-dark.svg` against new palette — if clashes, update stroke/fill colors to use gold
- Keep layout structure unchanged

## Components to Update

- `globals.css` — new color tokens, Cinzel import
- `src/app/[locale]/(public)/layout.tsx` — load Cinzel font
- `src/components/header/header.tsx` — parchment texture, logo review
- `src/views/tools/tools.tsx` — verify all tool cards use Tibia sprites
- `src/views/tools/loot-split.tsx` — add chest asset to textarea area
- `src/app/[locale]/not-found.tsx` — Tibia-themed 404 (coordinate with [[bug-fixes-design]])

## Success Criteria

- Visitor immediately perceives Tibia theme without reading a word
- Dark and light modes both feel cohesive with new palette
- No Lucide icons in places where a Tibia sprite is more appropriate
- Page titles render in Cinzel, body in Inter
