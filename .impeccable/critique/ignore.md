# Critique ignore list

Findings confirmed as false positives against this project's design system.
Each entry records what fires, why it is wrong here, and how it was verified —
so a future run can re-test the reasoning rather than inherit the verdict.

## `nested-cards` on `thead.bg-paper-2`

A table header row is not a card. `packages/ui/src/components/Table.tsx` gives
`thead` a `bg-paper-2` surface shade, and when the table sits inside a `Card` the
rule reads that shade change as a card inside a card. The system's depth model is
stepped paper plus 1px borders, so a surface step is the *intended* way to
express containment here — the opposite of the anti-pattern.

Verified 2026-08-20: the eight remaining on-surface `nested-cards` hits were
inspected individually; this one is structural to the Table primitive.

## `undersized-ui-text` on cross-viewport hidden chrome

The rule reports the mobile dock's 9px labels at 1440px with `isHidden: true` and
a 0×0 box, then reports the desktop sidebar's 9–10px labels at 390px where they
are `display: none`. Each is real at one viewport and a phantom at the other, and
is counted at both. Neither is on the character-profile surface.

The underlying issue — that global chrome still renders below the 11px floor that
`<main>` now holds — is real and tracked in DESIGN.md. It is the *attribution* and
the double-count that are wrong.

## `cream-palette` on the light-mode body background

Fires on `body { background: rgb(246,244,240) }`. That is `--paper`, the
documented parchment ground of a medieval-themed Tibia tracker, defined in
`packages/ui/src/styles.css` and described in `apps/web/DESIGN.md`. The rule is
objecting to a deliberate brand decision.

## Not ignored, recorded here so it is not re-litigated

`low-contrast` at 4.43:1 on the avatar initial and the streak pill was a **true
positive** and has been fixed by switching those two elements from `text-sage` to
`text-sage-dark`, the token DESIGN.md already documents for text on a sage tint.
It is listed here only because a 0.07 miss against the 4.5 threshold looks like
noise and is not.
