---
target: character profile page
total_score: 15
max_score: 40
na_heuristics: 
p0_count: 2
p1_count: 3
timestamp: 2026-08-20T01-30-05Z
slug: apps-web-src-views-character-profile-tsx
---
Method: dual-agent (A: design review · B: detector + browser evidence)

Target: `apps/web/src/views/character-profile.tsx` — public character profile, mode Read/Operate.
No PRODUCT.md, no DESIGN.md. Incumbent code is the design authority. `CLAUDE.md` names `ui_kits/tibiarise-app/index.html` as canonical; **that path does not exist in the repo.**

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | Hero reads "XP THIS MONTH · 1,204,017,855" over data whose newest row is 29/06/2026 against a today of 19/08/2026. No last-synced stamp anywhere. |
| 2 | Match System / Real World | 2 | "DAY STREAK" is wired to `activeDays` (`xp-hero-stat.tsx:23-25`), not to `character.streak`. HP/Mana are guessed from a hardcoded formula (`character-information.tsx:59-71`) and drawn as always-100% bars. No XP/h, no world rank — the two things Tibia players actually speak in. |
| 3 | User Control and Freedom | 2 | The page's own search box routes a typo to the stock Next 404: no shell, no sidebar, no brand, no `<html lang>`, 105 DOM nodes. Only exit is browser Back. |
| 4 | Consistency and Standards | 1 | Hiperz shows six numbers for three facts in one viewport: Level 567 / Lv. 454, 17 DAYS TRACKED / ACTIVE DAYS 14 / 16, 14 DAY STREAK / 0 STREAK MILESTONES. |
| 5 | Error Prevention | 1 | Search accepts any string ≥2 chars and hard-navigates (`character-profile.tsx:29-31`). No autocomplete against 170,292 known characters, no existence check, on a surface where accented multi-word names are normal. |
| 6 | Recognition Rather Than Recall | 2 | Verified status — the flag that gates SEO indexing (`get-character-profile.ts:95`) — is a 16×16 unlabeled `<button>` with no `aria-label`, explained only on hover. |
| 7 | Flexibility and Efficiency | 1 | The 30-day window is hardcoded in three files. No range control, no `/`-to-search, no share/copy/compare. The chart contributes 13 focusable nodes that do nothing. |
| 8 | Aesthetic and Minimalist Design | 2 | Hero's three stats are restated verbatim four tiles down; 794,303,130 appears three times under three labels; an ad card sits mid-read between achievements and chart; the cookie banner lands on top of the progress log. |
| 9 | Error Recovery | 1 | `CharacterPage.notFound` — good plain-language copy about top-1000 coverage — exists in en/pt/es and is referenced by **zero** components. `page.tsx:66` calls bare `notFound()`; no `not-found.tsx` exists anywhere under `apps/web/src/app`. |
| 10 | Help and Documentation | 1 | The only help is the achievements dialog, which renders in Portuguese on `/en`, and documents 8 achievements while `calculate-badges.ts:3-8` defines 5 `BadgeId`s. |
| **Total** | | **15/40 (37.5%)** | **Poor** |

No heuristics marked n/a. The score is driven almost entirely by data-integrity contradictions, the dead-end 404, and untranslated UI. The visual craft is well above this number.

## Design Specificity Verdict

**LLM assessment.** This is a competent analytics dashboard wearing a parchment skin. The composition sequence — hero KPI, three-stat strip, identity card, eight-tile KPI grid, 30-bar chart, paginated table — is what every SaaS metrics page ships. Swap "Royal Paladin · Ignibra" for "Enterprise · US-East" and nothing about the arrangement objects. The medieval identity is one sage accent, DM Mono micro-labels, and a deep-ink palette: pleasant, disciplined, and applied to a layout with no product-specific ideas in it.

The page also refuses to spend domain knowledge the repo already holds. `vocationRankLabel` — "Top {rank} {vocation} on {world}" — is written in all three dictionaries and rendered nowhere (verified: zero matches in `apps/web/src`). `ExperienceTableValue` carries a `vocationRank` field the table never renders. There is no "XP to level 568" on a page whose subject is levelling — a number every Tibia player reads in the game client daily. Level 567 renders as a bare 34px figure in a card while a month's XP sum gets 64px in sage: the aggregate outranks the milestone, which inverts how the culture actually keeps score. And the character is rendered as a SaaS initials circle, in a game with a 20-year-old public sprite identity.

Two of the few genuinely Tibia-native elements are fabrications presented as fact. HP and Mana are computed from level and vocation with a hardcoded formula, then drawn as full-width bars filled to 100% in red and blue — the only two saturated non-palette colors on the page. They read as gauges, they are not gauges, and a player whose real numbers differ will discount everything else on the page.

The one composition that *is* authored for this domain, the achievements system, is the worst-executed thing on the surface: Portuguese UI on the English locale, documenting three achievements nobody can earn.

**Deterministic scan.** The static CLI detector returned **exit 0, zero findings** across `character-profile.tsx`, `components/characters`, `components/progress`, `components/partnerships`, and the route directory. A control file with a bounce easing returned exit 2 with 1 finding, so the detector is live — the clean result is real. That is itself the headline: none of this page's problems are source-level anti-patterns. They are computed, runtime, and semantic.

The injected browser build found **67 findings on Hiperz** (66 on Nova Holindor, 65 on Bobeek):

| rule | count |
|---|---|
| undersized-ui-text | 40 |
| nested-cards | 18 |
| low-contrast | 3 |
| tiny-text | 3 |
| line-length | 1 |
| skipped-heading | 1 |
| layout-transition | 1 |

**False positives / misattributed:** 5 of 67 belong to global chrome, not this surface — the `skipped-heading` h3 is the cookie banner's (a real defect, wrong owner), and one `nested-cards`, one `tiny-text`, and the 2.26:1 wordmark contrast are all the left sidebar. `layout-transition` is attributed to `body` itself. That leaves **62 findings genuinely on the profile surface.**

**Visual overlays.** Injection succeeded on all three data pages: mutation preflight passed, live server came up on port 8400, `detect.js` loaded (390,381 B), `div.impeccable-overlay` nodes were created, and the console reported `[impeccable] 66 anti-patterns found`. The live server was stopped and confirmed down. **No overlay is visible to you** — every run was headless, so the evidence is DOM nodes and PNGs, not a browser tab you can look at. Overlay screenshots are at `scratchpad/agent-b/Hiperz-overlay-1440x900.png`.

## Overall Impression

The typography is the best thing here and it is genuinely good: 30px/-0.03em h1, 12px mono subtitle, 9-11px uppercase tracked mono labels, mono numerics throughout, held consistently across five components. That discipline is why the page reads as a product rather than a template.

Everything that discipline buys, the numbers spend. In a single 900px viewport a visitor reads "14 DAY STREAK" and "0 STREAK MILESTONES", "17 DAYS TRACKED" and "ACTIVE DAYS 14 / 16", "Level 567" and a newest table row of "Lv. 454", and "TOTAL XP GAINED 1,204,017,855" repeating the hero verbatim. A tracker's only asset is numeric credibility. This page spends it in one screen.

**The single biggest opportunity is not visual.** It is that this page has no way to say when it last saw the character — and right now the answer is 51 days ago. Fix the honesty of the numbers and this becomes a good page at its current visual level. Polish the visuals first and you have a beautiful page that lies.

**Product alarm outside design scope:** the newest experience row for the richest profile in the database is 29/06/2026. Every world ranking sampled (`Antica`, `Gladera`, `Secura`, weekly) returns `topGainers: []`. The database holds 170,292 characters and **9 verified** ones. The ingest pipeline appears to have stopped roughly seven weeks ago. No design change fixes that, and every design change is built on it.

## What's Working

1. **The share-XP sentence** (`character-information.tsx:214-225`) — "This character can share XP with players between levels **378** and **850**". Derived, actionable, unmistakably Tibia-native, written as a sentence rather than a tile, with only the two numbers bolded. This is the one element on the page that could not appear in a generic dashboard, and it is the model the rest should follow.
2. **The goal dialog's error and result copy.** An invalid target returns "The target level must be greater than your current level." inline, without wiping the field. A valid one returns a full sentence with the assumed rate, the target, the day count, and a date. It identifies the problem, states the constraint, and preserves work — the only flow on the page that does all three.
3. **Rendering integrity.** Measured CLS = 0 on all four pages. Numbers, chart, and achievements are all server-rendered, so there is no skeleton flash, no chart mount jank, no hydration warning, and no failed request. The `General.loading` fallback effectively never shows. This is a well-built page badly informed.

## Priority Issues

**[P0] The page presents seven-week-old data as current, and forecasts from it**
- **What**: Nothing on the surface says when the character was last synced. The hero is labelled "XP THIS MONTH" and sums a window whose newest row is 29/06/2026; today is 19/08/2026. Every derived figure inherits that staleness: `avgPerDay`, `bestDay`, "LEVELS ACHIEVED ↑174", and the goal simulator's output — "you will reach level 600 in approximately 27 days. Estimated date 15/09/2026" — computed from an average inflated by one 794M outlier day against a table that stopped 51 days ago.
- **Why it matters**: The product's entire pitch is that these numbers are right. A visitor cannot tell a dormant character from a dead pipeline, and the page volunteers a confident dated forecast built on both.
- **Fix**: Stamp `experienceTable[0].date` directly under the h1 as "last synced 29/06 · 51 days ago", and give it the muted-warning treatment past a threshold. Re-label the hero from "XP this month" to the actual window it covers. Gate the goal simulator behind data freshness, or state its input assumption in the result sentence. Add a stale-data state to `character-profile.tsx` alongside the existing `notTracked` banner at line 106.
- **Suggested command**: `/impeccable harden`

**[P0] The page contradicts itself on streak, days tracked, and level**
- **What**: `xp-hero-stat.tsx:23-25` computes `activeDays` and labels it `t("dayStreak")` (reads 14) while `character-information.tsx:197` renders the real `character.streak` as "Streak milestones" (reads 0). `progress-log.tsx:105` reports "ACTIVE DAYS 14 / 16" against a card chip reading "17 DAYS TRACKED" (`pagination.total` vs the `PAGE_SIZE + 1` slice at `get-character-profile.ts:65-66`). The card shows live TibiaData level 567; the table's newest row shows stored level 454. "LEVELS ACHIEVED ↑174" is `table[0].level - table[last].level` (`progress-log.tsx:44-46`) across a 7-week gap. `averageXPByWeek` divides by a hardcoded `4` (`progress-log.tsx:40`) regardless of row count, and `averageXPByDay` divides by row count rather than elapsed days — on Bobeek (3 rows spanning 02/05 to 29/06) that yields "AVERAGE XP PER DAY 7,197,048,001", off by roughly 20×. On Bobeek and Nova, "TOTAL XP GAINED" and "LAST WEEKLY XP GAINED" print byte-identical values under different labels, because `slice(0,7)` of a 3-row table is the whole table.
- **Why it matters**: One spotted contradiction discounts every number on the page, including the correct ones. This is the fastest way a tracker loses a user permanently.
- **Fix**: Define each metric once in `@tibiarise/shared` or a single derivation module and consume it in all three components. Wire the hero stat to the real streak or rename it "active days". Give "days tracked" and "active days" one denominator. When `character.level` disagrees with `experienceTable[0].level`, label the column "level at last track" and date the table title. Suppress weekly tiles below 7 rows instead of printing a duplicate.
- **Suggested command**: `/impeccable clarify`

**[P1] Character-not-found is the stock Next 404, discarding recovery copy already written in three languages**
- **What**: `page.tsx:66` calls bare `notFound()`. No `not-found.tsx` exists anywhere under `apps/web/src/app` (verified by `find`). The result: white page, "404 | This page could not be found.", no shell, no sidebar, no search, no brand, **no `<html lang>` at all**, 105 DOM nodes, English-only on `/pt` and `/es` too. Meanwhile `CharacterPage.notFound` — "TibiaRise only tracks players in the top 1000 of their world's highscores. If you are below this rank, keep levelling and check back later." — exists in all three dictionaries and is referenced by zero components. The page's own most prominent control routes typos straight into it: "Zzzznotreal" → `/en/character/Zzzznotreal` → raw 404.
- **Why it matters**: This is the most likely outcome of the page's most prominent interactive element, on a search-landed surface where names carry spaces and accents. It strands the visitor outside the app entirely, and the reassurance that would keep them was already written and paid for.
- **Fix**: Add `apps/web/src/app/[locale]/(public)/character/[name]/not-found.tsx` rendering inside the shell: the requested name as h1, the existing `CharacterPage.notFound` string, the same search input prefilled with the failed query, and links to World XP rankings and Home. Better: render it as a soft state from `page.tsx` so header, breadcrumb, and search persist. Then add autocomplete to the search so this path is rare.
- **Suggested command**: `/impeccable harden`

**[P1] Portuguese UI on the English and Spanish locales, documenting three achievements nobody can earn**
- **What**: `badges.tsx` has 7 `t()` calls in 729 lines and hardcodes the rest: "Como Obter?" (line 702, a visible button measured at 122×30 on mobile), "Guia de Conquistas" (708), "Alcance cada tier para desbloquear molduras de perfil exclusivas." (711-712), `RARITY_LABEL` COMUM/RARO/ÉPICO/LENDÁRIO (326-331), and every section, tier, and description across lines 96-324 — "Consistência", "Caçador", "Lendário", "Presença", "Ascensão", "Força do Grupo", "Sessões de party registradas no Party Tracker." Verified live on `/en/character/Hiperz`. Separately, `GUIDE_SECTIONS` documents 8 achievements with full tier ladders while `calculate-badges.ts:3-8` defines 5 `BadgeId`s — `elite`, `cacador_de_ouro`, and `forca_do_grupo` are advertised and unreachable.
- **Why it matters**: Untranslated help on a page that takes Google traffic in three languages reads as abandonment. Advertising unearnable achievements is a promise the product cannot keep, on the one component that was actually designed for this domain.
- **Fix**: Move every string in `badges.tsx` into the `Badges` namespace of all three dictionaries — the per-badge names already live there correctly, so extend that existing pattern to sections, tiers, rarities, guide descriptions, dialog title, and button label. Then delete the three phantom entries or implement them.
- **Suggested command**: `/impeccable clarify`

**[P2] The 30-day chart misrepresents time, hides 40% of itself on mobile, and is a keyboard trap**
- **What**: `progress-timeline.tsx:54-63` maps only existing rows onto evenly spaced bars, so the x-axis is row index dressed as dates: Hiperz's 24/05→29/06 gap renders as one bar-width, and Bobeek's 3 rows spread across the full plot. A single 794M day flattens the other 15 bars to 2-4px — visible in the desktop screenshot as one tower over a row of stubs. Zero-XP days render at height 0, indistinguishable from days never tracked. The container is `minWidth: 560` inside `overflow-x-auto` (lines 70-71), so at 390px the chart's right edge measures 613px — **+223px clipped with no fade, shadow, or scroll hint.** The recharts `<svg>` plus 12 `<g>` nodes are tab-focusable and do nothing on activation.
- **Why it matters**: The chart's only job is showing rhythm over time. It shows neither the rhythm (missing days invisible) nor the time (spacing false), and on mobile it silently hides a third of the month.
- **Fix**: Build the 30-slot domain from calendar dates, not rows, and render untracked days as an explicit empty slot distinct from a tracked zero. Cap or annotate the outlier — log scale, or clip the bar with a "best day" callout. On mobile switch to a 7-day view with a range toggle, or add an edge fade. Set `focusable="false"` / `tabIndex={-1}` on the chart surface and expose the data through the table.
- **Suggested command**: `/impeccable shape`

### Grouped P1: the accessibility floor

Both assessments landed on these independently, with matching measurements.

- **The page body contains zero headings.** The entire document outline is `h1 "Hiperz"` → `h3 "Your privacy matters"` (the cookie banner). "Your progress log", "Achievements", "Last 30 days", and "Experience on last 30 days" are all plain `div.text-[15px].font-medium` (`progress-log.tsx:113`, `badges.tsx:694`, `progress-timeline.tsx:67`, `character-table-experience.tsx:64`). A screen-reader user cannot navigate this page by heading at all, and the one `h3` present is an orphan.
- **The only primary button on the page fails AA.** "Simulate level goal" is `#ffffff` on `#7aad6e` = **2.62:1** at 13px/500, in both themes. Two agents measured it to the same decimal.
- **Light mode — the documented parchment palette — fails almost everywhere.** `--ink-3` resolves to `#8c887f`: 2.61:1 on `#e0ddd6` (every 12px date, level, and total-experience table cell), 2.94:1 on `#edeae4` (LEVEL/HEALTH/MANA labels, vocation·world subtitle, the share-XP sentence), 3.22:1 on `#f6f4f0` (header subtitle, the 9px "SEARCH FOR ANOTHER CHARACTER" label). This is currently hidden because `providers.tsx:45` sets `defaultTheme="dark"`, so light mode is unreachable on first load — the failures are latent, not absent.
- **71 of 216 text-bearing elements render below 11px** (50 at 9px, 11 at 10px), including every table column header, every stat label, and the whole nav. 40 trip the detector's `undersized-ui-text` floor.
- **10 of 25 interactive elements are under 44×44 at 390px**: breadcrumb "Home" 26×17, guild pill 78×20, search button 38×36, "Como Obter?" 122×30, "Privacy Policy" 78×16. On Nova Holindor the verified-badge trigger is a **16×16 `<button>` with no accessible name at all** — the smallest target measured anywhere, gating the page's trust signal.
- **The header search input has no label.** Its only accessible name comes from `placeholder="Type another character name"`; the visible "Search for another character" text at `character-profile.tsx:59-61` is an unassociated `div`.
- **No `header`, no `footer` landmark** on any public page. Legal links live inside the sidebar's login card.
- Focus rings on buttons compute `outline-style: none` with a 1px white halo plus a 28%-alpha sage ring — visible on dark surfaces, marginal on light parchment cards.

## Persona Red Flags

**Alex (impatient power user)** — arrives from a Discord link, wants XP/h and rank in ten seconds.
- No XP/h anywhere on the page, despite the achievements guide advertising an "Elite" tier measured in 500K/h → 10M/h.
- No vocation or world rank rendered, though `vocationRankLabel` is written in all three dictionaries and `ExperienceTableValue` carries `vocationRank` that the table's column loop never reads.
- No `/`-to-focus-search. Alex tabs past 11 sidebar and breadcrumb stops to reach the search box, or mouses to the far top-right corner.
- 30 days hardcoded in three files. No copy-link, no share card, no compare-with-another-character.
- Tabbing into the chart yields 13 consecutive focus stops that do nothing.

**Sam (screen reader + keyboard)** — needs structure and contrast.
- Two headings in the whole document, one of them a cookie-banner orphan. No heading navigation is possible.
- Verified status is a 16×16 unlabeled `<button>` — meaning by icon alone, date reachable only on hover.
- Badge tier and rarity are conveyed by background color plus a 9px uppercase label; tooltip progress bars have no `role="progressbar"` and no aria value.
- HP/Mana bars are permanently 100% filled with no text alternative describing what they represent.
- Light-mode secondary text at 2.61-3.22:1, and at 200% zoom the 9px mono labels are the page's primary wayfinding.

**Riley (deliberate stress tester)** — probes the edges.
- Typo → raw Next 404, no shell, no `lang`, no way back but browser Back.
- Bobeek (level 3106, 3 rows spanning 7 weeks) reports "AVERAGE XP PER DAY 7,197,048,001" — off by ~20× — and an "AVERAGE XP PER WEEK" divided by a hardcoded 4. Neither is flagged.
- "TOTAL XP GAINED" and "LAST WEEKLY XP GAINED" print identical values on both Bobeek and Nova.
- The `notTracked` banner keys off `experienceTable.length === 0`, so a character with exactly one row skips it and still gets `ProgressLog` computing `levelsGained` as `row[0].level - row[0].level = 0` and a weekly average of `total / 4`.
- Zero-XP days and never-tracked days render identically in the chart.

## Minor Observations

- "Your progress log" and "Find out how many days **you** need to reach **your** desired level" address the visitor as the character's owner. On a public profile it is usually someone else's character.
- "Last 30 days" (chart) and "Experience on last 30 days" (table) are near-identical titles on adjacent cards showing the same 16 data points twice.
- The breadcrumb's second crumb is "Search Character" — a page type, not a location. It is also the h1 fallback during load (`character-profile.tsx:49`), so a slow load briefly titles the page "Search Character".
- `indexEligible` requires `verified && total > 1` (`get-character-profile.ts:95`), so Hiperz — the richest profile in the database — is `noindex`. With 9 verified characters out of 170,292, this "most-linked, search-landed surface" excludes essentially all of itself from search, and nothing in the UI tells an owner that verifying is the unlock.
- `PartnershipCard` renders as one full-width `<a>` wrapping the whole block: a single 1156×106 focus stop reading "PARTNERSHIP SPACE Grow with the TibiaRise com…".
- Token sprawl, measured on the rendered page: **14 distinct font sizes** (16px appears 51× as the unstyled browser default; 18/30/34/64px are single-use), **12 text colors** with 6 single-use, **6 border radii** with 14px single-use and two competing pill idioms (20px, 100px), and **two font stacks that both resolve to DM Mono** (`"DM Mono", "DM Mono Fallback"` vs `"DM Mono", "Courier New", monospace"`), plus 5 elements falling through to raw Tailwind `ui-sans-serif`.
- **Zero visible box-shadows render anywhere.** Depth is carried entirely by 1px borders, which is exactly what produces 18 `nested-cards` hits — cards inside cards inside cards, all the same weight.
- `moment` (755 KB decoded) and `framer-motion` (789 KB decoded) both load on this public SEO surface. `moment().subtract(1, "day")` is repeated in three components but not in the JSON-LD or metadata — an off-by-one date convention held together by duplication.
- `PostHog was initialized without a token` errors on every page load.
- The desktop sidebar is 220px and roughly 60% empty below the login card.
- `goal.additionalStats` and `goal.customGoals` are two more dictionary entries with zero references in `apps/web/src`.
- Not verified, stated rather than guessed: negative-XP day rendering (no character in range had a death), table pagination (no character exceeded 30 rows), chart axis tick contrast (the 9px ticks use `--color-ink-4`, the faintest token, and are very likely worse than 2.61:1), long-name wrapping (both the h1 and card name use `truncate`, so they would clip).

## Questions to Consider

1. If the page cannot say *when* it last saw the character, why is it allowed to say anything else? What changes if "last synced 29/06 · 51 days ago" sits directly under the h1 and every derived stat visibly inherits it?
2. Tibia players don't ask "how much XP this month". They ask "how far to my next level" and "who's ahead of me on Ignibra". Both are computable from data already on the page, and one of them is already written in three languages. What would the hero look like if it answered those instead of summing a month?
3. Verification gates search indexing, and 9 characters out of 170,292 have it. If verification is the product's trust currency, why is it the smallest element on the page — and what would an honest *unverified* profile look like if it said plainly "community-tracked, not owner-confirmed"?
4. HP and Mana are guessed from a formula and drawn as full bars. If a number can't be sourced, has it earned space on a page selling accuracy — or should that slot go to the XP-to-next-level bar, which is real, derivable, and the one gauge every Tibia player already reads daily?
