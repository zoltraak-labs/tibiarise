import { unstable_cache } from "next/cache";
import {
  type RateableTool,
  type RatingSummary,
  summarize,
} from "@/domains/tool-rating";
import { prisma } from "@/lib/db";

export const TOOL_RATING_TAG = "tool-ratings";

const getCachedSummary = unstable_cache(
  async (tool: RateableTool): Promise<RatingSummary | null> => {
    const result = await prisma.toolRating.aggregate({
      where: { tool },
      _avg: { rating: true },
      _count: { _all: true },
    });
    return summarize(result._avg.rating, result._count._all);
  },
  ["tool-rating-summary-v1"],
  { revalidate: 3600, tags: [TOOL_RATING_TAG] },
);

/**
 * Average and count of a tool's ratings. Fails closed to null, so a database
 * hiccup hides the stars instead of breaking the tool page.
 */
export async function getRatingSummary(
  tool: RateableTool,
): Promise<RatingSummary | null> {
  try {
    return await getCachedSummary(tool);
  } catch (error) {
    console.error("Tool rating summary failed", error);
    return null;
  }
}
