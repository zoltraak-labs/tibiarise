import { NextResponse } from "next/server";
import {
  generatePairingCode,
  generateSecret,
  hashSecret,
  PAIRING_TTL_MS,
} from "@/lib/companion-auth";
import { prisma } from "@/lib/db";
import { getClientIp, type RateLimitResult, rateLimit } from "@/lib/rate-limit";

type StartPairingDependencies = {
  db: Pick<typeof prisma, "companionDevice">;
  now: () => number;
  limit: (key: string) => Promise<RateLimitResult>;
  newCode: () => string;
  newSecret: () => string;
};

/**
 * The companion app asks for a pairing code. The device starts PENDING; the
 * code is shown in the app, and the claim secret stays in the app so only it
 * can collect the token once the user confirms the code.
 */
export function createStartPairingPost({
  db,
  now,
  limit,
  newCode,
  newSecret,
}: StartPairingDependencies) {
  return async function POST(request: Request) {
    const { allowed } = await limit(`companion-pair:${getClientIp(request)}`);
    if (!allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const appVersion = request.headers.get("x-companion-version")?.slice(0, 32);
    const expiresAt = new Date(now() + PAIRING_TTL_MS);
    const claimSecret = newSecret();

    // A code collision is astronomically rare, but the column is unique, so
    // try a fresh code instead of failing.
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = newCode();
      try {
        const device = await db.companionDevice.create({
          data: {
            pairingCodeHash: hashSecret(code),
            pairingExpires: expiresAt,
            claimSecretHash: hashSecret(claimSecret),
            appVersion,
          },
          select: { id: true },
        });
        return NextResponse.json(
          {
            deviceId: device.id,
            code,
            claimSecret,
            expiresAt: expiresAt.toISOString(),
          },
          { status: 201 },
        );
      } catch (error) {
        if ((error as { code?: string }).code !== "P2002") {
          console.error("Error starting companion pairing:", error);
          break;
        }
      }
    }
    return NextResponse.json({ error: "pairingFailed" }, { status: 500 });
  };
}

export const POST = createStartPairingPost({
  db: prisma,
  now: Date.now,
  limit: (key) => rateLimit(key, 10, 60 * 60 * 1000),
  newCode: () => generatePairingCode(),
  newSecret: generateSecret,
});
