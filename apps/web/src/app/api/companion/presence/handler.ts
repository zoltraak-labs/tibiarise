import { NextResponse } from "next/server";
import { z } from "zod";
import {
  type AuthenticatedDevice,
  authenticateDevice,
} from "@/lib/companion-auth";
import { prisma } from "@/lib/db";
import { type RateLimitResult, rateLimitLocal } from "@/lib/rate-limit";

const bodySchema = z.object({
  /** The character the Tibia window is logged in as; null when not. */
  character: z.string().trim().min(1).max(64).nullable(),
});

type PresencePostDependencies = {
  db: Pick<typeof prisma, "companionDevice">;
  now: () => number;
  authenticate: (request: Request) => Promise<AuthenticatedDevice | null>;
  limit: (key: string) => RateLimitResult;
};

/**
 * The companion's heartbeat for Party Live. It carries only the character
 * name read from the Tibia window title, never anything from the screen.
 */
export function createPresencePost({
  db,
  now,
  authenticate,
  limit,
}: PresencePostDependencies) {
  return async function POST(request: Request) {
    const device = await authenticate(request);
    if (!device) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!limit(`companion-presence:${device.id}`).allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
    }

    const at = new Date(now());
    await db.companionDevice.update({
      where: { id: device.id },
      data: {
        presenceAt: at,
        presenceCharacter: parsed.data.character,
        lastSeenAt: at,
      },
    });
    return NextResponse.json({ ok: true }, { status: 200 });
  };
}

export const POST = createPresencePost({
  db: prisma,
  now: Date.now,
  authenticate: (request) => authenticateDevice(request, prisma),
  // Cheap, high-frequency: a database counter per call would cost more than
  // the abuse it stops (see rateLimitLocal).
  limit: (key) => rateLimitLocal(key, 90, 60_000),
});
