import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { generateSecret, hashSecret } from "@/lib/companion-auth";
import { prisma } from "@/lib/db";

const claimSchema = z.object({
  deviceId: z.string().uuid(),
  claimSecret: z.string().min(1).max(128),
});

type ClaimPairingDependencies = {
  db: Pick<typeof prisma, "companionDevice">;
  now: () => number;
  newToken: () => string;
};

function sameHash(stored: string | null, value: string): boolean {
  if (!stored) return false;
  const expected = Buffer.from(stored);
  const actual = Buffer.from(hashSecret(value));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * The app polls this while it shows the code. Once the user confirms, the
 * first claim returns the device token; it is never shown again.
 */
export function createClaimPairingPost({
  db,
  now,
  newToken,
}: ClaimPairingDependencies) {
  return async function POST(request: Request) {
    const parsed = claimSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json({ error: "invalidRequest" }, { status: 400 });
    }
    const { deviceId, claimSecret } = parsed.data;

    const device = await db.companionDevice.findUnique({
      where: { id: deviceId },
      select: {
        status: true,
        claimSecretHash: true,
        tokenHash: true,
        pairingExpires: true,
      },
    });
    if (
      !device ||
      device.status === "REVOKED" ||
      !sameHash(device.claimSecretHash, claimSecret)
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (device.status === "PENDING") {
      if (!device.pairingExpires || device.pairingExpires.getTime() <= now()) {
        return NextResponse.json({ error: "expired" }, { status: 410 });
      }
      return NextResponse.json({ status: "pending" }, { status: 202 });
    }

    if (device.tokenHash) {
      return NextResponse.json({ error: "alreadyClaimed" }, { status: 409 });
    }

    const token = newToken();
    // Conditional on no token yet, so two concurrent claims cannot both get one.
    const { count } = await db.companionDevice.updateMany({
      where: { id: deviceId, status: "PAIRED", tokenHash: null },
      data: {
        tokenHash: hashSecret(token),
        claimSecretHash: null,
        pairingExpires: null,
        lastSeenAt: new Date(now()),
      },
    });
    if (count === 0) {
      return NextResponse.json({ error: "alreadyClaimed" }, { status: 409 });
    }
    return NextResponse.json({ token }, { status: 200 });
  };
}

export const POST = createClaimPairingPost({
  db: prisma,
  now: Date.now,
  newToken: generateSecret,
});
