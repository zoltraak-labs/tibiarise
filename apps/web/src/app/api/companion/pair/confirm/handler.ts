import { NextResponse } from "next/server";
import { z } from "zod";
import { hashSecret, normalizePairingCode } from "@/lib/companion-auth";
import { prisma } from "@/lib/db";
import { type RateLimitResult, rateLimit } from "@/lib/rate-limit";
import { getSessionUserId } from "@/lib/session-user";

const confirmSchema = z.object({ code: z.string().max(32) });

type ConfirmPairingDependencies = {
  db: Pick<typeof prisma, "companionDevice">;
  now: () => number;
  getUserId: () => Promise<string | null>;
  limit: (key: string) => Promise<RateLimitResult>;
};

/**
 * The signed-in user types the code the app shows. A wrong code does not
 * point to any device, so guessing is held back by the per-user rate limit.
 */
export function createConfirmPairingPost({
  db,
  now,
  getUserId,
  limit,
}: ConfirmPairingDependencies) {
  return async function POST(request: Request) {
    const userId = await getUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { allowed } = await limit(`companion-confirm:${userId}`);
    if (!allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const parsed = confirmSchema.safeParse(
      await request.json().catch(() => null),
    );
    const code = parsed.success ? normalizePairingCode(parsed.data.code) : null;
    if (!code) {
      return NextResponse.json({ error: "invalidCode" }, { status: 400 });
    }

    const device = await db.companionDevice.findUnique({
      where: { pairingCodeHash: hashSecret(code) },
      select: { id: true, status: true, pairingExpires: true },
    });
    if (!device) {
      return NextResponse.json({ error: "invalidCode" }, { status: 404 });
    }
    if (device.status !== "PENDING") {
      return NextResponse.json({ error: "alreadyUsed" }, { status: 409 });
    }
    if (!device.pairingExpires || device.pairingExpires.getTime() <= now()) {
      return NextResponse.json({ error: "expired" }, { status: 410 });
    }

    // Conditional on PENDING so two confirmations of one code cannot both win.
    const { count } = await db.companionDevice.updateMany({
      where: { id: device.id, status: "PENDING" },
      data: { userId, status: "PAIRED", pairingCodeHash: null },
    });
    if (count === 0) {
      return NextResponse.json({ error: "alreadyUsed" }, { status: 409 });
    }
    return NextResponse.json({ deviceId: device.id }, { status: 200 });
  };
}

export const POST = createConfirmPairingPost({
  db: prisma,
  now: Date.now,
  getUserId: getSessionUserId,
  limit: (key) => rateLimit(key, 10, 10 * 60 * 1000),
});
