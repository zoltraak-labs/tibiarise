import { revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import {
  isRateableTool,
  parseRating,
  summarize,
  voterHash,
} from "@/domains/tool-rating";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { TOOL_RATING_TAG } from "@/services/tool-rating/get-rating-summary";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Stores a visitor's 1–5 star rating of a tool. One vote per visitor per
 * tool (keyed by a salted hash of the IP); voting again replaces the vote.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "unavailable" },
      { status: 503, headers: NO_STORE },
    );
  }

  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.nextUrl.host) {
    return NextResponse.json(
      { error: "forbidden" },
      { status: 403, headers: NO_STORE },
    );
  }

  const ip = getClientIp(request);
  const { allowed } = await rateLimit(`tool-rating:${ip}`, 10, 60 * 60_000);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429, headers: NO_STORE },
    );
  }

  const body = await request.json().catch(() => null);
  const tool = body?.tool;
  const rating = parseRating(body?.rating);
  if (!isRateableTool(tool) || rating === null) {
    return NextResponse.json(
      { error: "invalid" },
      { status: 400, headers: NO_STORE },
    );
  }

  const hash = voterHash(secret, tool, ip);
  await prisma.toolRating.upsert({
    where: { tool_voterHash: { tool, voterHash: hash } },
    create: { tool, voterHash: hash, rating },
    update: { rating },
  });
  revalidateTag(TOOL_RATING_TAG, { expire: 0 });

  const result = await prisma.toolRating.aggregate({
    where: { tool },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return NextResponse.json(
    { summary: summarize(result._avg.rating, result._count._all) },
    { headers: NO_STORE },
  );
}
