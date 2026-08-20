"use client";

import { useFormatter } from "next-intl";
import { useCallback } from "react";

/**
 * Numbers in the reader's locale.
 *
 * Every figure on the site used to render through a hardcoded `en-US`
 * formatter, so `/pt` and `/es` visitors read `887,771,178` where their
 * notation is `887.771.178`. Numbers are the product here, and a number in the
 * wrong notation is one the reader has to stop and re-parse — on the surface
 * whose whole value proposition is trustworthy figures.
 *
 * There were three formatting paths on the character profile alone: this
 * hardcoded one, a bare `new Intl.NumberFormat()` that followed the *browser*
 * locale rather than the page's, and a bare `toLocaleDateString()`. This hook
 * is the single path; `useFormatter` reads the locale next-intl already
 * resolved for the route.
 */
export function useLocalizedNumber() {
  const format = useFormatter();

  return useCallback(
    (value: number) => format.number(value, { maximumFractionDigits: 0 }),
    [format],
  );
}

/** Compact form (`1.2B`, `340M`) in the reader's locale. */
export function useCompactNumber() {
  const format = useFormatter();

  return useCallback(
    (value: number) =>
      format.number(value, {
        notation: "compact",
        compactDisplay: "short",
        maximumFractionDigits: 1,
      }),
    [format],
  );
}
