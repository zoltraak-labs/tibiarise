import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { trackServer } from "@/lib/analytics-server";
import { prisma } from "@/lib/db";
import { type RateLimitResult, rateLimit } from "@/lib/rate-limit";

const createVerifyCharacterSchema = z.object({
  characterName: z.string().trim().min(1).max(64),
});

/** Codes a user can have open at once, across all character names. */
export const MAX_OPEN_VERIFICATIONS = 5;
const VERIFICATION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

type VerifyRouteDependencies = {
  db: Pick<typeof prisma, "verifyCharacter">;
  uuid: () => string;
  now: () => number;
  getSession: () => Promise<{ user?: { email?: string | null } } | null>;
  limit: (key: string) => Promise<RateLimitResult>;
  /** Product analytics: a new verification code was issued to this email. */
  onStarted?: (email: string) => void;
};

export function createVerifyCharacterPost({
  db,
  uuid,
  now,
  getSession,
  limit,
  onStarted,
}: VerifyRouteDependencies) {
  return async function POST(request: NextRequest) {
    try {
      const session = await getSession();
      const email = session?.user?.email;
      if (!email) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const { allowed } = await limit(`verify-post:${email}`);
      if (!allowed) {
        return NextResponse.json({ error: "rateLimited" }, { status: 429 });
      }

      const body = await request.json();
      const { characterName } = createVerifyCharacterSchema.parse(body);
      const openWhere = { userId: email, expiresAt: { gt: new Date(now()) } };

      // Asking again for the same character returns the open code instead
      // of piling up new ones.
      const open = await db.verifyCharacter.findFirst({
        where: {
          ...openWhere,
          characterName: { equals: characterName, mode: "insensitive" },
        },
        select: { verificationCode: true },
      });
      if (open) {
        return NextResponse.json(
          { code: open.verificationCode },
          { status: 200 },
        );
      }

      const openCount = await db.verifyCharacter.count({ where: openWhere });
      if (openCount >= MAX_OPEN_VERIFICATIONS) {
        return NextResponse.json({ error: "tooManyCodes" }, { status: 429 });
      }

      const verification = await db.verifyCharacter.create({
        data: {
          characterName,
          // VerifyCharacter.userId holds the email (see the schema).
          userId: email,
          verificationCode: uuid(),
          expiresAt: new Date(now() + VERIFICATION_TTL_MS),
        },
      });

      onStarted?.(email);
      return NextResponse.json(
        { code: verification.verificationCode },
        { status: 201 },
      );
    } catch (error) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: "Invalid request body", details: error.issues },
          { status: 400 },
        );
      }
      console.error("Error creating verification:", error);
      return NextResponse.json(
        { error: "Failed to create verification" },
        { status: 500 },
      );
    }
  };
}

export const POST = createVerifyCharacterPost({
  db: prisma,
  uuid: randomUUID,
  now: Date.now,
  getSession: auth,
  limit: (key) => rateLimit(key, 5, 60_000),
  onStarted: (email) =>
    trackServer({ email }, "verification_started", { surface: "dashboard" }),
});

/** Open (unexpired) verifications of the signed-in user, newest first. */
export function createVerifyCharacterGet({
  db,
  now,
  getSession,
}: Pick<VerifyRouteDependencies, "db" | "now" | "getSession">) {
  return async function GET() {
    try {
      const session = await getSession();
      const email = session?.user?.email;
      if (!email) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const rows = await db.verifyCharacter.findMany({
        where: { userId: email, expiresAt: { gt: new Date(now()) } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          characterName: true,
          verificationCode: true,
          expiresAt: true,
        },
      });

      return NextResponse.json(
        rows.map((row) => ({
          id: row.id,
          characterName: row.characterName,
          code: row.verificationCode,
          expiresAt: row.expiresAt.toISOString(),
        })),
      );
    } catch (error) {
      console.error("Error listing verifications:", error);
      return NextResponse.json(
        { error: "Failed to list verifications" },
        { status: 500 },
      );
    }
  };
}

export const GET = createVerifyCharacterGet({
  db: prisma,
  now: Date.now,
  getSession: auth,
});
