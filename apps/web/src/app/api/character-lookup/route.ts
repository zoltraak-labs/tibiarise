import { type NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimitLocal } from "@/lib/rate-limit";
import {
  isCrawlerUserAgent,
  lookupLiveCharacter,
} from "@/services/character/lookup-live-character";

/**
 * Live TibiaData check for the character not-found screen. The HTML stays
 * the old copy for crawlers (this route is disallowed in robots.txt, and a
 * bot UA never reaches TibiaData). Found/missing answers are cached for an
 * hour; a timeout falls back to unavailable.
 */
export async function GET(request: NextRequest) {
  const { allowed } = rateLimitLocal(`lookup:${getClientIp(request)}`, 30);
  if (!allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  if (isCrawlerUserAgent(request.headers.get("user-agent"))) {
    return NextResponse.json({ status: "unavailable" });
  }

  const name = request.nextUrl.searchParams.get("name")?.trim() ?? "";
  if (name.length < 2 || name.length > 40) {
    return NextResponse.json({ status: "missing" });
  }

  const result = await lookupLiveCharacter(name);
  return NextResponse.json(result, {
    headers: {
      "Cache-Control":
        result.status === "unavailable"
          ? "no-store"
          : "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
