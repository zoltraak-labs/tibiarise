# TibiaRise Design System

## Visual Identity

- **Palette**: Warm parchment (paper, paper-2, paper-3), ink hierarchy (ink, ink-2, ink-3, ink-4), sage (action/gain), terra (error/loss)
- **Typography**: DM Sans (light/medium) for UI, DM Mono (11-12px) for data
- **Shape**: Medium radius on controls, hairlines for borders, cards without shadows
- **Iconography**: Low icon density, monograms preferred

## Design Tokens

Defined in `packages/ui/src/styles.css` and `apps/web/src/app/globals.css`:
- `--paper`, `--paper-2`, `--paper-3`: background hierarchy
- `--ink`, `--ink-2`, `--ink-3`, `--ink-4`: text hierarchy (ink-4 decorative only)
- `--sage`, `--sage-light`, `--sage-mid`: action/gain color
- `--terra`, `--terra-light`: error/loss color
- `--border`, `--border-strong`: border colors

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

## Reduced Motion

- `motion-reduce:animate-none` on all decorative animations
- Global fallback in `globals.css` disables CSS animations
- Spinners preserved (functional, not decorative)

## Accessibility

- WCAG AA contrast for informative text (ink-3 minimum)
- `role="status"` / `role="alert"` for dynamic content
- `aria-label` on icon-only buttons
- `aria-live="polite"` on result containers
- Focus-visible ring (sage) on all interactive elements
- Keyboard navigation with tab order

## Voice & Copy

- Warm, precise, no hype
- No "journey" as marketing hyperbole
- No emoji in tooling UI
- Localized messages (EN/PT/ES), no concatenation
