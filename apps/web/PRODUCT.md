# TibiaRise — Product Record

<!-- impeccable:product-schema 1 -->

> **How this file was written.** Drafted from evidence in the repository and the live
> database during the `/impeccable critique` of the public character profile
> (2026-08-20), not from an interview. Every line marked **[assumed]** is inference that
> nobody has confirmed. Correct those and the design work downstream changes with them.

## Positioning

TibiaRise tracks daily experience progression for characters in **Tibia**, a 25-year-old
MMORPG. It answers one question the game client does not: *how has this character
progressed over time?* The game shows a player their current level and their XP bar right
now; it keeps no history. TibiaRise keeps the history.

The audience is Tibia players, and they are **domain-fluent**. "Vocation", "world",
"share XP", "XP/h", "highscores", "level" are not jargon to them — they are the working
vocabulary, and translating them into plainer language would make the product worse, not
friendlier. What this audience cannot be assumed to know is anything about TibiaRise
itself: what tracking means, why a character might be missing, what verification unlocks.

Two audiences use the same data through different doors:

- **Public, unauthenticated** (the larger group, and the one that arrives from Google or a
  pasted Discord link): looking up a character — often someone else's. They want a fast,
  trustworthy read and they leave.
- **Signed-in owners** (Google OAuth only): tracking their own characters, splitting loot,
  running party sessions, logging profit.

**[assumed]** The public surfaces are the growth engine and the private dashboard is the
retention engine. Nothing in the repo states this; it is inferred from the fact that public
routes carry SEO metadata, JSON-LD, and locale alternates while private ones do not.

## Operating Context

**Stack.** Turborepo monorepo, npm workspaces, Node 20. `apps/web` is Next.js 15 App
Router on Vercel; `apps/cron` is a separate ingest service on Coolify/VPS. Shared Prisma
client and pure TypeScript domain logic live in `packages/`.

**Locales.** Three, equal-weight, all publicly indexed: `en` (default), `pt`, `es`. Every
route lives under `app/[locale]/`. A hardcoded string is not a cosmetic defect here — it
ships to two thirds of the audience as a bug.

**Data provenance.** Two sources, and the distinction matters constantly:

- **TibiaData API** (external, live): name, level, world, vocation, sex, guild. Fresh on
  every request, subject to a 300s cache.
- **Postgres via Prisma** (internal, historical): `DailyExperience` rows written by the
  cron service. This is the only source of progression, and it is only as current as the
  last successful ingest.

Anything the page derives from a mix of the two can disagree with itself, because the two
halves have different clocks. The live level can be 567 while the newest stored row says
454.

**Coverage is a hard constraint, not a bug.** Ingest is limited to the top 1000 of each
world's highscores. A character below that rank cannot be tracked, and no amount of UI
work changes it. The product needs to say so plainly rather than render an empty page.

**Verification** links a character to a signed-in owner. It is the product's trust
currency, and it also gates SEO: `indexEligible` requires `verified && total > 1`.

## Evidence on Hand

**Revised 2026-08-20 (second pass).** The first version of this table described a stalled
ingest, and the design work below it was built on that reading. A re-measurement against
the running application contradicted it: ingest is running again. The rows marked
*carried over* were **not** re-measured this pass — direct database access was unavailable
— so treat them as the last known value, not as current fact.

| Fact | Value | Source |
|---|---|---|
| Freshness, every profile sampled | last synced **19/08/2026**, one day old | measured in-app |
| Tracked days, `Hiperz` | 126 | `/api/character/hiperz` |
| Tracked days, `Nova Holindor` | 238 | `/api/character/nova holindor` |
| Tracked days, `Bobeek` | 237 | measured in-app |
| `Nova Holindor` days with zero gain, last 30 | **29 of 30** | measured in-app |
| `indexEligible` on the richest profile sampled | `false` (unverified) | `/api/character/hiperz` |
| Characters in the database | 170,292 | *carried over, unconfirmed* |
| Verified characters | **9** | *carried over, unconfirmed* |
| World rankings returning `topGainers: []` | every world sampled | *carried over, unconfirmed* |

What this changes, and what it does not:

1. **Thin data is no longer the normal case; thin *activity* is.** Every profile sampled
   holds four to eight months of rows. What they do not hold is movement — `Nova Holindor`
   has one active day in thirty. The design problem moved from "render an empty page well"
   to "distinguish a tracked-but-idle character from a healthy one", which is the harder
   of the two and the one the achievements ladder got wrong.
2. **Staleness is no longer the normal case, so the honesty machinery is now insurance
   rather than everyday chrome.** It still has to be right: ingest stopped once. The
   freshness stamp and stale notice stay, and the labels around them must inherit the
   observation date rather than delegating the caveat to a banner.
3. **Verification is still effectively unused, and still gates indexing.** Unconfirmed at
   the exact count, but the richest profile sampled is `noindex` and nothing on the profile
   ever asks anyone to verify.

**No genuinely sparse profile exists in the running database.** A character with zero or
one stored rows could not be reached this pass (`SEO_CONTRACT_FIXTURES` is not enabled on
the dev server), so the zero-row and one-row states are reasoned from source and have
never been rendered. Same for a negative-XP day: no character sampled had a death, so
`--terra-text` on a table cell and `--color-terra` on a chart bar are untested in place.

Detector evidence: the source-level scan finds zero anti-patterns and the in-browser scan
finds 13 on this surface, down from 62. The remaining problems in this product are
computed, semantic, and factual rather than stylistic — which was true at 62 and is more
true at 13.

## Product Principles

1. **Numeric credibility is the whole asset.** A tracker that contradicts itself has
   nothing left to sell. One number, one definition, one place it is derived. When two
   sources disagree, say which is which and when each was read — never average them, never
   pick silently.
2. **Never render a number the product cannot source.** Derived values are fine and often
   the most valuable thing on a page, but a value that is *guessed* and presented in the
   visual language of a measurement is a lie about provenance. If it cannot be sourced or
   honestly derived, it does not ship.
3. **Recency is part of every number.** No progression figure is meaningful without the
   date it was last observed. Staleness is disclosed, not hidden, and a forecast built on
   stale input says so.
4. **Speak Tibia.** The audience's fluency is an asset. Use the game's vocabulary and the
   units players actually think in — levels, XP/h, world rank, share range — rather than
   generic analytics framing like "this month's total".
5. **Explain TibiaRise, never the game.** Assume the player knows what a Royal Paladin is.
   Assume they know nothing about tracking coverage, verification, or why a search failed.
   Every dead end owes them a reason and a next step.
6. **Three locales or none.** A string that exists in one language is unfinished work.

## Surfaces

Mode is chosen per surface and recorded in that surface's brief, not here.

| Surface | Route | Audience |
|---|---|---|
| Character profile | `/[locale]/character/[name]` | public, search-landed |
| World XP rankings | `/[locale]/world` | public |
| Tools (loot split, charm finder, simulator, boss companion) | `/[locale]/tools/*` | public |
| Public party view | `/[locale]/party/[slug]` | public, link-shared |
| Landing | `/[locale]` | public |
| Dashboard (characters, party, profit, settings) | `/[locale]/dashboard/*` | signed-in owners |
