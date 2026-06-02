---
name: char-tracking-hero-design
description: Transform char tracking into a memorable hero feature with XP storytelling, progress timeline, and visual badges
metadata:
  type: project
---

# Char Tracking Hero Feature — TibiaRise Fansite Application

## Context

Char tracking is TibiaRise's core differentiator. Cipsoft reviewer identified it as the main point and suggested supporting it design-wise. Goal: make the character page feel like an RPG character sheet meets analytics dashboard — memorable enough that players bookmark and return.

## XP Hero Stat

Top of character page, above the fold:

- **XP gained this month** displayed large (e.g. `12,450,000 XP`) in gold color (`--color-gold`)
- Animated progress bar below the number — fills from 0% to current on page load (CSS animation, no JS lib)
- Context line beneath: "Top X% of [Vocation] in [World] this month"
- Secondary stats row: avg XP/day · best day · current streak · vocation rank

This replaces the current flat stats layout and makes XP the protagonist.

## Stats Cards

Four cards below hero stat in responsive grid (2x2 mobile, 4x1 desktop):

| Card | Content | Icon |
|------|---------|------|
| XP/Day Average | Number + trend arrow vs last month | Gold coin sprite |
| Best Day | Date + XP amount | Star/Sun sprite |
| Streak | Days count + fire sprite | Fire/Flame sprite from fankit |
| Vocation Rank | `#N [Vocation] in [World]` | Vocation sprite |

## Progress Timeline

Replace current flat XP table with visual timeline:

- Horizontal scrollable bar chart (one bar per day, last 30 days)
- Bar height = XP gained that day
- Best day bar: gold color
- Days with levelup: special marker above bar (crown or star sprite from fankit)
- Hover/tap: tooltip with exact XP and level if gained
- Zero-XP days: faint bar or gap, not missing — makes streaks visible
- Implemented with a lightweight charting lib (Recharts — already common in Next.js stacks) or pure CSS bars if data allows

## Badges (Phase 1 — Visual Only)

Calculated client-side from existing character data. No new API endpoints needed. Displayed as a grid of icon+label below the timeline.

### Badge Definitions

| Badge | ID | Criteria | Icon |
|-------|-----|----------|------|
| Unstoppable | `unstoppable` | 30+ day streak | 🔥 or fire sprite |
| Consistent | `consistent` | 7+ day streak | ⚡ |
| Speed Leveler | `speed_leveler` | 3+ levels in 7 days | 🚀 |
| Grinder | `grinder` | 100+ days tracked | 💀 skull sprite |
| World Elite | `world_elite` | Top 10% of world | 👑 crown sprite |
| Top Hunter | `top_hunter` | #1 XP day in vocation this month | 🏆 |
| Dedicated | `dedicated` | 30+ days tracked (any) | 📅 |

### Badge Display Rules

- Unlocked badges: full color, tooltip with criteria text
- Locked badges: grayscale + opacity 40%, tooltip shows "Reach X to unlock"
- Grid layout: unlocked first, then locked
- Max 3 rows on mobile to avoid overwhelming

### Badge Calculation

Pure TypeScript utility function:
```ts
function calculateBadges(characterData: CharacterData): Badge[]
```
Takes existing data shape, returns array of `{ id, unlocked, progress? }`. No new data fetching.

### Phase 2 (future)
Persist unlocked badges to DB, send push/email notification on unlock. Out of scope for this spec.

## Loot Split UX Fix

Separate from char tracking but same page improvement category:

- Add prominent label above textarea: "Paste your session log here"
- Placeholder text inside textarea showing example of what to paste
- Add treasure chest sprite (`/assets/chest.gif` or similar from fankit) beside the label
- One-line instruction: "In Tibia client: Battlelog → right-click session → Copy"

## Data Requirements

All data already exists in current API. No schema changes needed for Phase 1. Badge calculation is derived from existing `CharacterData` shape.

## Files to Create/Modify

- `src/components/characters/xp-hero-stat.tsx` — new hero stat component
- `src/components/characters/stats-cards.tsx` — new stats grid
- `src/components/characters/progress-timeline.tsx` — new timeline replacing table
- `src/components/characters/badges.tsx` — new badges component
- `src/utils/calculate-badges.ts` — pure badge calculation utility
- `src/views/character-profile.tsx` — compose new components, remove old flat layout
- `src/views/tools/loot-split.tsx` — UX improvements to textarea area
- `dictionaries/en.json` / `dictionaries/pt.json` — badge names, criteria descriptions

## Success Criteria

- Character page communicates progress story without user having to interpret raw numbers
- Badges incentivize return visits ("come back when you have 30-day streak")
- Locked badges visible but grayed out — creates goal-setting without friction
- XP bar animation runs once on page load, not on every render
- Loot split textarea has zero ambiguity about where to paste
