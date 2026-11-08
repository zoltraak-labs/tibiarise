import { createHash } from "node:crypto";

/** Tools visitors can rate. The slug is the route segment under /tools. */
export const RATEABLE_TOOLS = [
  "loot-split",
  "charm-finder",
  "experience-simulator",
  "compare-characters",
] as const;

export type RateableTool = (typeof RATEABLE_TOOLS)[number];

/**
 * Google shows review stars only for ratings it trusts; a handful of votes
 * looks fabricated. Below this count the widget still collects votes but the
 * page publishes no AggregateRating.
 */
export const MIN_RATINGS_FOR_STRUCTURED_DATA = 5;

export interface RatingSummary {
  average: number;
  count: number;
}

export function isRateableTool(value: unknown): value is RateableTool {
  return (
    typeof value === "string" &&
    (RATEABLE_TOOLS as readonly string[]).includes(value)
  );
}

/** A whole number of stars from 1 to 5, or null. */
export function parseRating(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  return value >= 1 && value <= 5 ? value : null;
}

/**
 * Stable, anonymous voter key: the same visitor gets the same hash for a
 * tool, so voting again updates their vote. The IP itself is never stored.
 */
export function voterHash(secret: string, tool: string, ip: string): string {
  return createHash("sha256")
    .update(`${secret}:tool-rating:${tool}:${ip}`)
    .digest("hex");
}

/** Average rounded to one decimal, as shown to people and to Google. */
export function summarize(
  average: number | null | undefined,
  count: number,
): RatingSummary | null {
  if (!count || average == null) return null;
  return { average: Math.round(average * 10) / 10, count };
}

export function shouldPublishRating(
  summary: RatingSummary | null,
): summary is RatingSummary {
  return (summary?.count ?? 0) >= MIN_RATINGS_FOR_STRUCTURED_DATA;
}
