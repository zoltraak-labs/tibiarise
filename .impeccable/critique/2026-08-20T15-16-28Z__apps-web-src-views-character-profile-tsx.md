---
target: character profile page
total_score: 23
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 3
timestamp: 2026-08-20T15-16-28Z
slug: apps-web-src-views-character-profile-tsx
---
Method: dual-agent (A: design review, isolated · B: detector + browser evidence, isolated)

Target: `apps/web/src/views/character-profile.tsx` — public character profile, mode Read/Operate.
Authority: `apps/web/PRODUCT.md`, `apps/web/DESIGN.md`. No surface brief exists for this route.

Ordering caveat: Assessment B entered the synthesis context before Assessment A. A ran fully isolated and never saw B's output, so its design judgment is unanchored, but the ideal ordering was not preserved on the parent side.

**PRODUCT.md's "Evidence on Hand" table is stale.** Both agents independently found the running instance no longer matches it: Hiperz 126 tracked rows, Nova 238, Bobeek 237, every profile stamped `Last synced 08/19/2026 · 1 day ago`. Ingest is running again. The claims "51 days stale", "17 tracked days maximum" and "thin data is the normal case" are the stated basis for several principles below them and need rewriting. No genuinely thin profile exists in the database, so all thin-data findings here are source-reasoned plus a clock-forced stale run.

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3 | Freshness stamp and stale banner are genuinely strong, but state the same fact two ways: banner "56 days old" from `metrics.ts:126` (raw date) vs stamp "2 months ago" from `data-freshness.tsx:50` (`gainDay(lastObservedAt)`) |
| 2 | Match System / Real World | 3 | "Top 3 Royal Paladin on Ignibra **of 265**" reads as 265 paladins on the world; `get-character-profile.ts:85-87` counts only characters in TibiaRise's own table |
| 3 | User Control and Freedom | 2 | No URL state for table page or chart range, so Back undoes neither and page 3 isn't linkable. After clicking Next, `document.activeElement` is `BODY` (measured) |
| 4 | Consistency and Standards | 2 | Three number-format paths on one page: `format-number.ts:14` hardcodes `en-US`, `progress-timeline.tsx:197,261` uses browser locale, `character-information.tsx:112` uses bare `toLocaleDateString()` |
| 5 | Error Prevention | 2 | The shared metrics module plus its tests are real prevention, but `calculate-badges.ts:99` still divides by `last30.length` instead of calendar span — the exact bug that module exists to stop |
| 6 | Recognition Rather Than Recall | 2 | Badge meaning, tier threshold and progress exist only inside a Radix hover tooltip (`badges.tsx:592-640`), unreachable on touch |
| 7 | Flexibility and Efficiency | 1 | 32 desktop tab stops, no skip link, search field at stop 14 behind 10 shell stops, no sort, no sticky header over 30 rows, and one of three chart ranges does nothing |
| 8 | Aesthetic and Minimalist Design | 3 | Zero rendered box-shadows and nothing under 11px in `main` — both held. But 13 distinct font sizes render, 8 on-surface `nested-cards`, and a 1156x109 house-ad tab stop sits between achievements and the timeline |
| 9 | Error Recovery | 3 | The 404 names the top-1000 rule and leads with the search field, but `notFoundHeading` repeats the body's first sentence verbatim, no name is echoed back, and the h1→h3 jump is a real heading skip |
| 10 | Help and Documentation | 2 | `character-hero.tsx:79-84` prints the ETA naked while `goal.tsx:173-190` shows `basis`, `staleWarning` and `assumesLevelStart` for the identical `avgXpPerCalendarDay` |
| **Total** | | **23/40 (57.5%)** | **Acceptable** |

No heuristics marked n/a — this is an Operate/Read surface, so 7 and 10 both apply. Scored independently of Assessment A, landing on the same 23 with the same per-heuristic shape.

**Against the 15/40 baseline, this branch bought 8 points.** Every point came from numeric honesty and the accessibility floor. Nothing was bought by visual polish, which is the correct order.

## What the redesign actually fixed — verified, not assumed

- **The chart axis is now calendar-spaced, proven to the pixel.** 37.0px per calendar day at 1440, label pitch `74, 74, … 74, 111` matching exactly `2x37` and `3x37`. Hiperz's zero-XP day on 07/28 produces a 74px gap in the `xp` series with a 2px marker stub in its place; Nova renders 29 marker stubs beside 1 real bar. Index-spaced plotting cannot produce either shape.
- **The 11px floor holds on the surface.** Font-size histogram for `main`: `{11:65, 12:134, 13:10, 14:3, 15:6, 16:4, 18:1, 20:4, 30:1, 72:1}`. All 8 `undersized-ui-text` hits are global chrome. Previous run: 71 of 216 elements sub-11px.
- **Contrast is close to clean.** Full sweep of every text-bearing element in `body`, both themes: one AA failure each. Dark is the documented sidebar wordmark at 2.26:1 (chrome). Light is a badge tier label at 3.98:1. "Simulate level goal" went from 2.62:1 to **6.14:1**.
- **The heading outline exists.** `h1 Hiperz` → four real `h2`s, no level skips on the profile.
- **`moment` and `luxon` are absent from the route.** Confirmed in the network trace.
- **CLS is exactly 0** with zero layout-shift entries across six passes, two viewports, two themes. No hydration warnings, no page errors, no failed requests.
- **The missed lookup is a real page** in all three locales, leading with the search field and the coverage rule.

Static detector: **exit 0, zero findings** across all six targets, with the detector proven live by three control files (a planted `bounce-easing` returned exit 2, including from inside `apps/web/src/components/characters`). Read that zero correctly: for `.tsx` the detector is regex-only and cannot resolve Tailwind classes to computed values. **Exit 0 means "no literal anti-pattern strings in source", not "clean surface."** The HTML/CSS analysis path is also degraded on this machine — `css-select` and `css-tree` are missing repo-wide, so custom properties, selector matching and computed contrast are not evaluated on HTML targets.

## Design Specificity Verdict

**LLM assessment.** The specificity in this product lives in its arithmetic and its typography, not in its composition. Strip the labels and the page is a generic analytics profile: KPI hero, two-column identity-plus-metrics pairing, badge row, house ad, 30-day bar chart, paginated four-column table. An MRR tracker ships that arrangement unchanged.

What couldn't exist elsewhere is narrow but real, and it grew on this branch. `packages/shared/src/utils/vocations.ts:14-20` merges Paladin with Royal Paladin so "Top 3 Royal Paladin on Ignibra" ranks the promotion line the way players read the highscores. `metrics.ts:24-27` encodes that a snapshot at T reports T-1's gain, a fact about how this game's highscores work. The share-XP sentence and the `Lv. 569` column beside a running total are Tibia reads. The mono-for-every-quantity rule earns its keep: 30 rows of nine-digit figures are scannable because the digits line up.

Everything around those is category-interchangeable, and the achievements block is the clearest case — a Novice → Hunter → Veteran → Master → Legendary ladder in bronze/silver/gold/sapphire with a "How to earn" modal is an off-the-shelf gamification kit with analytics-generic metrics. It is also the only block that has produced a factually perverse output.

The interaction language is the weakest part of the case. This audience reads dense tabular data fluently and lives in highscores tables. The page gives it hover-only badge tooltips, a chart whose "All" option is inert, a table with no sort and no URL state, and a hero whose dominant element is a number the visitor already had in the link they clicked. **The composition is still a landing page's idea of a data page.**

**Deterministic scan.** Static: exit 0, zero findings, detector proven live. In-browser: 25 findings at 1440 dark, of which **13 are genuinely on the profile surface** — `nested-cards` 8, `tiny-text` 2, `layout-transition` 1, `low-contrast` 1, `line-length` 1. The other 12 belong to the sidebar, mobile dock and cookie banner. Down from 62 on-surface findings in the previous run, a 79% reduction.

Three false positives worth adding to `.impeccable/critique/ignore.md`: `nested-cards` misfires on `thead.bg-paper-2` (a table header row inheriting a surface shade from `packages/ui/src/components/table.tsx:43` is not a card); `undersized-ui-text` counts the mobile dock at 1440 with `isHidden: true` and a 0x0 box, then counts the hidden sidebar at 390 — real at one viewport, phantom at the other, counted at both; `cream-palette` fires on the light-mode body background, which is the documented parchment identity.

**Detector false negatives, measured independently** — none appear in any detector run: the `::placeholder` contrast at **1.51:1** in light mode, the two unnamed 28x28 pagination buttons, the focusable `role="application"` SVG inside an `aria-hidden` wrapper, the h3-larger-than-h2 inversion, and the cookie banner covering 100% of a stat tile.

**Visual overlays.** Injection succeeded on all five URLs: mutation preflight passed, live server on port 8400, `detect.js` loaded at 390,381 bytes, overlay nodes rendered. Live server stopped and confirmed down. **No overlay is visible to the user** — every run was headless Chromium, so the evidence is return values and PNGs. Captures in `scratchpad/agent-b/` as `overlay-{hiperz,nova,bobeek,notreal,pt-hiperz}-{1440,390}.png`.

Methodological catch: the first pass reported 32 findings per page, of which 6-7 were `text-occlusion` **on the detector's own overlay labels**. Re-run with `autoScan:false`, reading findings from the return value before any overlay drew. Any 32-per-page figure contains 7 phantoms.

## Overall Impression

The engineering underneath this page is now better than the page. `packages/shared/src/domains/character-progression/metrics.ts` is the best-built thing in the repo: one derivation, every field either sourceable or `null`, `trackedDays` kept rigorously distinct from `spanDays`, and tests naming the exact bug each guard prevents — `metrics.test.ts:40-60` proves the average divides by calendar span rather than row count, commented "dividing by 3 overstates the daily rate by 20x, which is the bug this module exists to prevent." It refuses to guess: `metrics.ts:165-173` withholds `xpToNextLevel` when the live level disagrees with the stored one, and the hero honours that by swapping in prose instead of a bar.

**Then `calculate-badges.ts` reintroduces exactly that bug and renders the result in gold.** The comment at `character-data.queries.ts:74-79` records that three components used to do their own arithmetic over the same table. Badges is still one of them, and it is the one whose output is a medal.

The other theme: the page now tells the truth in four places and undoes it in five. The stale banner says "every figure below describes that window, not today" — and four inches down, five tiles say `XP OVER LAST 30 DAYS`, `Last 30 days`, `22 DAY STREAK` and `about 1 days at the current rate`, all present tense. **Recency was added as a component when it needed to become a property of every label.**

Biggest opportunity: the page still never states its answer. A visitor's job is "understand how this character has progressed", and the largest element — 72px, sage, dominant — is `569`, which was in the link they clicked.

## What's Working

1. **`metrics.ts` plus its test suite is why the metric-derived figures no longer contradict each other.** The tests are the artifact: `metrics.test.ts:98-112` guards specifically against the weekly total silently restating the monthly total, a previous P0. This is the pattern the rest of the page should consume.
2. **`data-freshness.tsx:60-102` is a pattern most trackers don't have at all.** Renders nothing when fresh, a bordered tinted `role="status"` block naming the exact day when not. It works because the copy states the *consequence* ("Every figure below describes that window, not today") rather than just the fact. Verified by forcing the clock to 2026-10-15.
3. **`not-found.tsx:44-49` turns a dead end into a working control** — the same search field that produced the miss, then the top-1000 rule in one sentence, in three locales. The source comment at `:9-14` records that this copy already existed "and had no reader." The dictionary diff across en/pt/es now returns **zero missing keys**.

## Priority Issues

### [P0] The `Predator` badge awards LEGENDARY for inactivity

**What.** `apps/web/src/utils/calculate-badges.ts:95-108` computes `hunterRatio = maxXPDay / avgDailyXP` where `avgDailyXP = sum / last30.length` — row count, not calendar span. Measured live on `/en/character/Nova%20Holindor`: one day of 91,272 XP and 29 days of zero gives a ratio of exactly 30.0, hitting the `lendario` threshold. `badges.tsx:103-105` sorts by tier weight, so **`LEGENDARY Predator` renders first** in the achievements row, on the same screen as `0 DAY STREAK` and `ACTIVE DAYS 1 / 30`.

The module bypasses the derivation layer four more times: `pagination.total` as days (`:48`), `table.slice(0,7)` as a week (`:59`), `table[0].totalExperience` as trustworthy (`:79`) when `metrics.ts:165` explicitly refuses to trust it.

**Why it matters.** PRODUCT.md's first principle is that numeric credibility is the whole asset. This is that failure in the loudest visual register the page owns — a gold award, sorted first, for a character that stopped playing. It is the most screenshot-able thing on the page, and a dead character wearing a LEGENDARY badge is exactly the artifact that circulates in a Discord.

**Fix.** Change the signature to `calculateBadges(metrics: ProgressionMetrics)` and delete every local computation. Predator uses `bestDayInWindow.xp / avgXpPerCalendarDay`. Ascension uses a real 7-calendar-day slice. Presence uses `trackedDays`. Grand Count returns `none` when `metrics.levelDisagrees`. Gate Predator behind `activeDays >= 7 && spanDays >= 14` so a ratio from one active day cannot tier at all.

**Suggested command:** `/impeccable harden`

### [P1] Every number renders `en-US` in all three locales

**What.** `apps/web/src/utils/format-number.ts:14` hardcodes `Intl.NumberFormat("en-US")`. Measured on `/pt/character/Hiperz` and `/es/character/Hiperz`: `887,771,178`, `3,038,917,060`, `15,304,240`. Both pt-BR and es-ES require `.` as thousands separator. Two more paths coexist: `new Intl.NumberFormat()` at `progress-timeline.tsx:197,261` uses the *browser* locale; `toLocaleDateString()` at `character-information.tsx:112` puts `7/14/2025` in the verified-seal tooltip on every locale.

Adjacent copy defects, measured on rendered pages: `CharacterPage.hero.etaDays` has no ICU plural, so all three locales render a broken singular — "about 1 days at the current rate", "cerca de 1 dias no ritmo atual", "unos 1 días al ritmo actual". `CharacterPage.achievements` in `es.json` is `"Conquistas"`, which is Portuguese. The Spanish cookie banner links to "Política de Privacidade". `shareInfo` in `pt.json` reads "entre os leveis".

**Why it matters.** PRODUCT.md: "A hardcoded string is not a cosmetic defect here — it ships to two thirds of the audience as a bug." Numbers *are* the product. A number in the wrong notation is one the reader must re-parse, on the surface whose value proposition is trustworthy figures. This is a formatting problem, not a translation gap — key coverage is complete.

**Fix.** Replace `formatNumberToLocale` with `useFormatter().number()` throughout and delete the `en-US` literal. Route the timeline tooltip and clipped note through the same formatter. Pass the active locale to `verifiedAt`. Add ICU `plural` to `etaDays`, `xpOverDays`, `windowLabel`, `staleTitle`. Fix `achievements` in `es.json` to "Logros", plus the two other pt/es defects.

**Suggested command:** `/impeccable clarify`

### [P1] Window labels name periods the data doesn't cover, and "All" shows 30 of 237 days

**What.** `CharacterPage.experienceTable.title` is the literal "Experience on last 30 days" (and "últimos 30 dias" / "últimos 30 días") over a table paginating the entire history — measured: clicking Next produced rows `07/20/2026` and `07/19/2026` with the pill reading `Page 2 of 5`, `h2` unchanged. On the clock-forced stale run the hero still read `XP OVER LAST 30 DAYS`, the progress-log pill still read `Last 30 days`, and `22 DAY STREAK` was still present tense, for a window that closed 56 days earlier.

The range toggle compounds it. `All` measured **byte-identical to `30d`** — same 30 bars, same labels — with `aria-pressed` confirming `All` selected, while the table reports `Page 1 of 8`. `metrics.window` is `experienceTable.slice(0, 30)` and `experienceTable` is page 1 only, so `allDays = min(max(spanDays,1),120)` can never exceed 30. `ALL_RANGE_CAP_DAYS = 120` at `progress-timeline.tsx:22` is unreachable code.

DESIGN.md already says: "Name the window a number describes ('last 56 days'), never a calendar period the data does not actually cover." The rule is written; the labels don't follow it.

**Why it matters.** A stale profile is exactly when a visitor most needs labels to carry the caveat rather than delegating it to a banner they may have scrolled past. And a control offering "All" that silently returns a 30-day slice tells a visitor it has shown them everything when it has shown them an eighth.

**Fix.** Derive every window label from `lastObservedAt`: "30 days to 08/19/2026". Change the table heading to describe what it holds ("XP history · 125 tracked days"). Suffix the streak with its as-of date when `isStale`. Either make `All` fetch full history or remove it — an inert control is worse than an absent one.

**Suggested command:** `/impeccable clarify`

### [P1] The honesty conventions are applied unevenly

**What.** `character-information.tsx:201` renders `lastTrackXp !== 0 ? compactXP(...) : "—"`. Measured on Nova: the card shows `LAST TRACK —` while the progress log shows `XP IN LAST 7 DAYS 0` and the table's newest row shows `08/19/2026 · 0`. DESIGN.md reserves `—` for "a figure the data cannot support." Here it overwrites a real measurement and contradicts a real zero rendered twice more on the same screen.

`character-hero.tsx:79-84` prints `hero.etaDays` with no provenance while `goal.tsx:173-190` prints `basis`, `staleWarning` and `assumesLevelStart` for the identical `avgXpPerCalendarDay`. The right copy is already written, one component away.

`character-hero.tsx:125-127` labels `bestDayInWindow` simply `best day`, undated, at 20px, while `progress-log.tsx:69-71` labels `bestDayAllTime` `Best day ever`, dated, at 13px. On Hiperz those are 62,033,325 and 101,823,756 — **the less-true figure renders 54% larger.**

**Why it matters.** Selective rigour reads worse than uniform looseness, because a reader who catches one of these stops trusting the ones that are right. That is the asset PRODUCT.md says the product cannot afford to lose.

**Fix.** Render `0` for a measured zero, reserve `—` for `metrics.window.length === 0`. Reuse the Goal dialog's three provenance lines under the hero ETA, and suppress the ETA when `isStale` or `activeDays < 3`. Rename the hero tile to name its window, or drop it given the true record lives below.

**Suggested command:** `/impeccable harden`

### [P2] Accessibility cluster on the two controls that answer the page's question

**What.** All measured; both assessments landed on the first two independently.

The recharts `<svg>` carries `tabIndex="0"`, `role="application"` and `aria-label: null`, *inside* the `aria-hidden="true"` wrapper set at `progress-timeline.tsx:158`. A focusable node inside an `aria-hidden` subtree, announcing concatenated axis ticks: "212325272931020406081012141619". Tab stop 25 of 33, measured 1114x140 focus box. DESIGN.md's claim that the timeline is properly `aria-hidden` is true of the wrapper and false of the rendered result. `role="application"` additionally hijacks virtual cursor mode on a decorative element.

Table pagination buttons (`character-table-experience.tsx:132-149`) measure **28x28 with accessible name `(none)`** — the only two unnamed interactive elements on the surface, against DESIGN.md's documented 44px minimum. After activation `document.activeElement` is `BODY`, with no live region announcing "Page 2 of 5".

The hero (level, progress bar, vocation rank, four stat tiles) and the entire identity card have **no heading at all** — the two blocks above the fold are unreachable by heading navigation, against DESIGN.md's "Give every section a real h2." No `header` and no `footer` landmark anywhere in the public shell. Of three `<nav>` elements only the breadcrumb is labeled; both `<aside>`s are unlabeled.

Placeholder contrast, which no detector caught: `main input` (`character-search-form.tsx:52`, `placeholder:text-ink-4`) computes **1.51:1 in light mode** and 4.38:1 in dark, at 13px.

Light-mode badge tiers below AA on the surfaces they render on: bronze `#9b6b38` on `#f5ede4` = 3.98:1, gold `#907830` on `#f5edd8` = 3.66:1, both at 11px. Exactly the "not audited against all four paper steps" drift DESIGN.md flagged about itself.

At 390px the experience table overflows by 116px (`scrollWidth 440` / `clientWidth 324`) with **zero affordance** — no `mask-image`, no `background-image` fade, no styled scrollbar, `offsetHeight − clientHeight = 0` (overlay scrollbar). 83px of `TOTAL EXPERIENCE` sits off-screen. The identity card truncates the subject's own name to `Hi…` because two `flex-shrink-0` pills claim the row first.

Badge chips are `<button>`s whose only behaviour is opening a hover tooltip. Enter does nothing; on touch the achievements row is five opaque invented nouns.

The `Button` focus ring is `focus:ring-2 focus:ring-sage-light`, and in dark mode `--sage-light` is `rgba(74,103,65,0.28)` over `#2d2a22` — roughly 1.2:1. Only the 1px white `ring-offset` hairline is visible. It uses `focus:` not `focus-visible:`, so it fires on mouse clicks too. The search input's only indicator is a 1px border recolor.

**Why it matters.** The chart and the table are the two elements that actually answer the page's question. For a keyboard or screen-reader user, one is an unnamed application-role trap and the other cannot be paged without losing your place.

**Fix.** Move `aria-hidden` onto the `<svg>` itself, or pass `accessibilityLayer={false}`. Give the caret buttons `aria-label` from the dictionary, raise to 44px, wrap the row count in `aria-live="polite"`, return focus to the activated button. Add an `h2` to the hero and identity card. Add `header`/`footer` landmarks. Raise `placeholder:text-ink-4` to `ink-3` or darker. Audit the eight badge tier tokens against all four paper steps. Add a fade or styled scrollbar to the table scroller and `min-w-0` to the name wrapper. Convert badge tooltips to click-triggered popovers. Switch the Button ring to `focus-visible:` with a visible color.

**Suggested command:** `/impeccable audit`

## Persona Red Flags

**Alex (impatient power user, arrives from a pasted Discord link, keyboard-driven)**
- The hero's dominant answer is `569`, already in the link he clicked. What he wants — "is this guy still grinding?" — is split across `22 DAY STREAK` in the hero and `ACTIVE DAYS 29 / 30` in a different card ~700px away.
- `Last synced 08/19/2026 · 1 day ago` is the most decision-relevant line on the page and renders at 12px `--ink-3`, the lowest visual weight in the header.
- 32 tab stops, no skip link, search field at stop 14 behind 10 shell stops. Stop 23 is the partnership card as a single 1156x109 link, between achievements and the timeline controls. Stop 25 is the chart, which does nothing.
- No sort, no sticky header over 30 rows, no URL state, no compare, no copy-link.
- `BEST DAY 62,033,325` in the hero is not the best day. The real one is 64% higher, 13px, and much further down.

**Sam (screen reader plus keyboard)**
- Heading outline reaches nothing above the fold: `h1 Hiperz` then `h2 Progress log`. Hero and identity card have no heading.
- No `header`, no `footer`, one `main`. Unlabeled sidebar nav, mobile dock, and both asides.
- The timeline `<svg>` is `tabIndex=0`, `role="application"`, unnamed, inside `aria-hidden="true"`, announced as "212325272931020406081012141619".
- Table prev/next: no accessible name, 28x28, focus lands on `BODY` after use with no announcement.
- Button focus ring composites to ~1.2:1 in dark mode; only the 1px white offset hairline is visible. Bound to `focus:` not `focus-visible:`.
- The `h3` at 18px is larger than every `h2` at 15px, and it belongs to the cookie banner, DOM-nested inside `<main>`.

**Riley (deliberate stress tester)**
- `All` does nothing. Nova's `All` and `30d` charts are identical while the table paginates 8 pages.
- `about 1 days at the current rate` on Hiperz and Bobeek, in all three locales.
- Bobeek at level 3106: `share XP with players between levels 2071 and 4659`, `HEALTH 15,675`, `MANA 93,030` — `character-information.tsx:64-74` extrapolating a level-8 base formula 3,098 steps. The provenance note is correct, but nobody validated a linear formula at that range.
- Nova renders `91,272` under both `XP OVER LAST 30 DAYS` and `BEST DAY`, three tiles apart. DESIGN.md: "Don't state the same figure twice under two labels."
- `LEVELS ACHIEVED — 0` renders a Minus glyph immediately before a `0` (`progress-log.tsx:109`) — two glyphs that both mean nothing.
- Two dead ends tell contradictory stories: the 404 says only the top 1000 are tracked; `CharacterPage.notTracked` says "We are tracking your daily progress, come back tomorrow" — for a below-rank character, a promise the ingest cannot keep.
- `packages/shared/src/utils/vocations.ts:1-4` throws on any single-word name (`splittedName[1][0]`). Not called on this page, but live in shared code with 170k names flowing through the product.
- Timeline axis crosses a month boundary as bare day numbers (`29 31 02 04`) with no month indicator.

**Mara (Brazilian player, `/pt`, phone at 390px)** — derived from PRODUCT.md's three-equal-locale constraint
- Every figure uses en-US grouping: `887,771,178` where she expects `887.771.178`.
- `cerca de 1 dias no ritmo atual`, and `entre os leveis 380 e 853`.
- Her subject's name renders as `Hi…` inside a 326px card.
- `XP TOTAL`, the rightmost column, is 116px off-screen with no scroll cue.
- Badge meanings are hover-gated, so on touch the achievements row is five opaque nouns.

**Vitor (verified owner, one of the nine)** — derived from PRODUCT.md's owner audience and the verification gate
- The richest profile in the sample returns `indexEligible: false` (`total: 126`, unverified). Verification gates indexing at `get-character-profile.ts:125`, and **nothing on the profile ever asks anyone to verify.**
- His verified seal is a 24x24 button whose tooltip date comes from bare `toLocaleDateString()`, so it reads `7/14/2025` even on `/pt`.
- Nothing states what verification bought him. PRODUCT.md calls it the product's trust currency; the page renders it as an unexplained glyph.
- The Goal dialog is the most rigorous component on the page and is buried behind a 12px `--ink-3` sentence at the bottom of the identity card.

## Cognitive Load: high (5 failures)

- **Single focus: FAIL.** `<main>` states 22 distinct numeric claims before the chart. Only one is visually dominant, and it's the one the visitor already knew.
- **Chunking: FAIL.** `CharacterInformation` renders eight groups in one card; the hero renders six.
- **Visual hierarchy: FAIL.** The hero's `BEST DAY` (20px) is 54% larger than the actual record `BEST DAY EVER` (13px). Measured chip colors also invert the tier ladder: `LOCKED` is `rgb(190,190,190)` while earned `HUNTER` is `rgb(168,174,184)` — locked text is brighter than earned — and bronze `NOVICE` is warmer and more saturated than silver `HUNTER`.
- **Working memory: FAIL.** Reading `AVERAGE XP PER WEEK` against `XP IN LAST 7 DAYS` requires carrying a 30-day window stated only in a small pill in that card's header. Reading "of 265" correctly requires knowing the top-1000 rule, which appears nowhere but the 404.
- **Progressive disclosure: FAIL.** The badges are the page's only hover-gated content. Both dialogs are correct progressive disclosure, so the pattern exists in the codebase and just isn't applied to the chips.
- **Passing:** grouping (caveat: the partnership card uses the identical treatment as data cards, so an ad is grouped as data), one-thing-at-a-time.
- **Flagged decision points:** five badge chips, and five sidebar options — both over the 4-option limit.

## Minor Observations

- **The hero progress label is anchored to the wrong place.** The bar runs x=620→1040, the fill ends at x=641 (5%), and the `"5%"` label sits at x=823 — **48.3% along the bar**. It reads as a midpoint marker. It only looks correct near 50%, which is why Nova's 69% looks fine and Hiperz's 5% looks broken.
- **The cookie banner covers profile content.** At 1440 it covers `BEST DAY EVER` **100%**, `LEVELS ACHIEVED` 54%, `ACTIVE DAYS` 54%. At 390 it covers the WARRIORS guild link 100% — and that link is tab stop 13, so it can receive keyboard focus while fully hidden.
- `badges.tsx` is 22KB with 26 inline `style={{}}` blocks outside the token system. `rgba(22,18,14,0.10)` is hardcoded light-mode ink at `:305` and `:407` and does not flip in dark mode. `0.5px` borders at `:305,:342,:407,:504` contradict the 1px border system DESIGN.md says carries all the page's depth.
- Timeline legend swatches for `No XP` (`rgb(190,190,190)`) and `Not tracked` (`rgb(143,142,141)`) are **1.77:1 from each other** at 8x8px. Distinguishing those two states is the entire reason the legend exists.
- The two-`<Bar>` design puts xp bars ~6.5px right of their own axis tick, and 07/28's marker stub renders 14px off its own day's column.
- `md:grid-cols-2` stretch forces equal heights (571x407 and 571x403), leaving a visible empty bordered region inside the shorter card.
- The streak pill measures 89x44 with `padding: 2px 8px` on 11px text — its flex parent's default `align-items: stretch` inflates a ~19px chip to 44px, and `rounded-pill` at 100px on a 44px box renders as a lozenge. DESIGN.md already flags 20px and 100px as competing pill idioms.
- `DAYS TRACKED 126` is the raw row count; `progressionDays` drops the oldest row, so derivable gain days are 125.
- `Last synced 08/19/2026` displays `gainDay(lastObservedAt)` — one day before the actual sync. The label names a different thing than the value.
- Mobile source order puts the 538px identity card between the hero and the 330px progress log, so progression numbers are the third thing a phone reader reaches on a progression page.
- `hasMore` at `get-character-profile.ts:96` uses `total > skip + PAGE_SIZE + 1`, which can disable Next one row early on a boundary-sized last page.
- The 404's `h1` repeats the body's first sentence, leaves ~500px of empty viewport below, and suggests no near-match despite 170k names and a trivially available trigram index.
- `progressLog.levelsGained` ("Levels achieved") and `experienceTable.headers.level` ("Level achieved") differ by one letter and mean a count versus a value. The Spanish page uses `racha` in the pill and `días seguidos` in the hero for the same concept.
- `progressLog.totalDays`, `progressLog.vocationRank` and `experienceTable.headers.vocationRank` exist in all three dictionaries and render nowhere.
- Token sprawl, measured: 13 font sizes, **3 font families** (two are differently-declared DM Mono stacks), 13 text colors including four ad-hoc oklab alpha variants of `--color-ink` that aren't named tokens, 6 border radii. One box-shadow declaration, fully transparent — zero rendered.
- `PostHog was initialized without a token` errors on every page load, still.
- The route reaches `framer-motion` (771KB decoded), `country-flag-icons` (648KB), `recharts` (755KB across two chunks), `posthog-js` (345KB), `react-day-picker` (305KB). These are **dev-server figures**, unminified and unbundled, and the last four come from the shared `(public)` layout rather than the profile view. Not production numbers — but `country-flag-icons` and `react-day-picker` on a public SEO surface warrant a production measurement.

**Not verified, stated as such:** the 0-row and 1-row empty states were never rendered (no thin character exists in the running database; `SEO_CONTRACT_FIXTURES` is not enabled and direct DB access was blocked), so the `EXPERIENCE 0` / `DAYS TRACKED 1` contradiction is source-reasoned. Negative-XP (death) row rendering is untested — no character in the sample had a negative day, so `--terra-text` on a table cell and `--color-terra` on a chart bar have never been seen. Touch behaviour of the badge tooltips was measured as tooltip-only but not tapped. Production bundle sizes were not measured.

## Questions to Consider

1. **The page never states its answer as a sentence.** What changes if the hero leads with a claim — "Gaining about 30M XP a day, 4 levels a week, as of 19 Aug" — and demotes `569` to a supporting figure? Every number in that sentence is already computed in `metrics.ts`.
2. **The gamification layer is the most category-interchangeable block on the page and the only one that has produced a factually perverse output.** What does the page lose if the five invented achievements and the bronze-to-sapphire ladder are deleted, and the space goes to something no other product could show — levels per week over the last eight weeks against the vocation-line median on that world?
3. **Every figure here silently means "as of the last observation", and the page handles that with a banner.** What if recency were a property of the layout instead — one dated stamp every tile visually inherits, one dated column head, window labels derived from `lastObservedAt` rather than constants — so a 56-day-old profile *structurally could not* render a present-tense label? The banner becoming redundant would be the test that it worked.
4. **Verification is 9 of 170,292 and it gates indexing.** If the public surfaces are the growth engine and the gate is a feature nobody has been asked to use, is the honest move to drop `verified` from `indexEligible`, or to make the profile itself ask — which it currently never does?
