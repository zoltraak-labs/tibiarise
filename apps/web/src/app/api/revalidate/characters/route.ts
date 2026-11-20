import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { revalidateCharacterNames } from "@/services/character/character-cache";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  names: z.array(z.string().trim().min(1).max(64)).min(1).max(1000),
});

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Constant-time check of `Authorization: Bearer <REVALIDATE_SECRET>`. */
function authorized(request: Request): boolean {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return timingSafeEqual(digest(token), digest(secret));
}

/**
 * Called by the cron after a seed run: expires the cached profile of each
 * character it changed. Character pages revalidate only once a day, so this is
 * what keeps them fresh.
 */
export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  revalidateCharacterNames(parsed.data.names);
  return NextResponse.json(
    { revalidated: parsed.data.names.length },
    { headers: { "Cache-Control": "no-store" } },
  );
}
