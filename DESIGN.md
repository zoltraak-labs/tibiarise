# tibiarise Design System

## Visual Identity

- **Palette**: Neutral paper surfaces (paper, paper-2, paper-3, paper-4), ink hierarchy (ink, ink-2, ink-3, ink-4), indigo brand, gold for highlights, danger red for errors and losses
- **Typography**: Allo everywhere (variable font: the site serves a Latin subset from `apps/web/src/app/fonts`, the companion the `allo-font` package). No mono and no serif. Logo and headings are Allo 600 with `ROND` 50; text, numbers, labels and tags are Allo 400/500. Numbers use tabular figures (`tabular-nums`)
- **Shape**: Medium radius on controls, hairlines for borders, cards without shadows in dark mode
- **Iconography**: Low icon density, monograms preferred. The brand mark is three squares, two in ink on the ground and one stepped up in indigo (#4B4CD6 on light, #8C8DFF on dark), with the lowercase wordmark `tibiarise` as outlines. The symbol never gets a background square except as an app icon or avatar tile. Source of truth: `packages/ui/src/components/Logo.tsx` (variants `light`/auto, `dark`, `ink`, `mono`, `white`, `icon`, `editorial`); favicon `apps/web/public/mark.svg`

## Design Tokens

Defined in `apps/web/src/app/globals.css` (light on `:root`, dark on `.dark`):

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--paper` | #F2F2EF | #0D0E10 | page background |
| `--paper-2` | #FFFFFF | #16171A | cards and surfaces |
| `--paper-3` | #F2F2EF | #202227 | soft fills |
| `--paper-4` | #E6E6E0 | #2A2C31 | stronger fills, control borders |
| `--ink` | #15161A | #F2F2EF | primary text |
| `--ink-2`, `--ink-3` | #6B6E76 | #9A9DA5 | muted text |
| `--ink-4` | #DADAD4 | #34363C | decorative only |
| `--line`, `--border` | #ECEBE6 | #26282D | hairlines |
| `--brand` | #8C8DFF | #8C8DFF | actions, focus ring, primary buttons (text on it is #0D0E10) |
| `--brand-text` | #4B4CD6 | #A9AAFF | brand-colored text |
| `--brand-tint` | #ECECFF | #1E1F38 | brand-tinted backgrounds |
| `--gold-text`, `--gold-tint` | #8A5A08, #FBF1D6 | #F6D365, #2A2414 | highlights and warnings |
| `--danger` | #B3261E | #FF8A80 | errors and losses |

- `--sage*` and `--terra*` are legacy aliases. They point to the brand and danger tokens.
- Vocation colors: `--voc-knight`, `--voc-paladin`, `--voc-sorcerer`, `--voc-druid`, `--voc-monk`, each with `-text` and `-tint`.
- Radius: `--radius-sm` 6px, `--radius-md` 10px, `--radius-lg` 14px, `--radius-xl` 20px, `--radius-pill`.
- Fonts: `--font-sans`, `--font-mono` and `--font-display` all resolve to Allo, from `apps/web/src/app/fonts/allo.css` (Latin subset, 300 to 700, how to rebuild it in the file), imported in `apps/web/src/app/[locale]/layout.tsx`. The `font-mono` and `font-display` classes are kept as names for "data" and "heading" text; `font-mono` adds tabular figures. Satori (OG images) uses static TTF cuts in `apps/web/assets/og-fonts`.

The companion app (`apps/companion/src/styles.css`) copies the dark tokens, since it has no Tailwind build.

## Component Library

Internal UI components in `packages/ui/src/components/`:
- Radix UI primitives + Tailwind CSS
- Exports from `packages/ui/src/index.ts`
- Storybook for development (`npm run ui:storybook`)

## Responsiveness

- Base: `px-4`, scales to `sm:px-8`
- Flex/grid children: `min-w-0` to prevent overflow
- Touch targets: 44x44px minimum for coarse pointer
- Mobile safe area: `pb-[calc(6rem+env(safe-area-inset-bottom))]`
- Tables: horizontal scroll in named regions with `overflow-x-auto`

## Loading States

Every wait gets feedback within 150ms. Pick the state by what is already on screen:

| Situation | Pattern |
| --- | --- |
| Route has nothing to show yet | `loading.tsx` with a `Skeleton` shaped like the final layout (same cards, same row heights) |
| Component's first fetch | Same: a layout-shaped `Skeleton`, wrapped in `role="status"` with a label |
| Filter, tab, period or page change with data on screen | Keep the old result, wrap it in `Pending` (dims after 150ms, `LoadingBar` above, `aria-busy`) |
| Button that submits or mutates | Disable it and show the in-flight label or spinner on the button itself |
| Clicked control | Shows its new selected state immediately, before the data lands |

- Never blank the page or swap to a skeleton when the user changes a filter; the old data is the best placeholder.
- Filters that live in the URL update it with `window.history.pushState` and fetch on the client (React Query with `placeholderData: keepPreviousData`). `router.push` re-renders the server page and gives no feedback until it finishes. When a server round trip is needed, wrap it in `useTransition` and drive `Pending` from `isPending`.
- Headings and counts describe the rows on screen, not the filter that is still loading.

## Reduced Motion

- `motion-reduce:animate-none` on all decorative animations
- Global fallback in `globals.css` disables CSS animations
- Spinners preserved (functional, not decorative)

## Accessibility

- WCAG AA contrast for informative text (ink-3 minimum)
- `role="status"` / `role="alert"` for dynamic content
- `aria-label` on icon-only buttons
- `aria-live="polite"` on result containers
- Focus-visible ring (brand) on all interactive elements
- Keyboard navigation with tab order

## Voice & Copy

- Warm, precise, no hype
- No "journey" as marketing hyperbole
- No emoji in tooling UI
- Localized messages (EN/PT/ES), no concatenation
