import { randomUUID } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";

const createVerifyCharacterSchema = z.object({
  characterName: z.string().min(1),
});

type VerifyRouteDependencies = {
  db: Pick<typeof prisma, "verifyCharacter">;
  uuid: () => string;
  now: () => number;
  getSession: () => Promise<{ user?: { email?: string | null } } | null>;
};

export function createVerifyCharacterPost({
  db,
  uuid,
  now,
  getSession,
}: VerifyRouteDependencies) {
  return async function POST(request: NextRequest) {
    try {
      const session = await getSession();
      if (!session?.user?.email) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }

      const body = await request.json();
      const { characterName } = createVerifyCharacterSchema.parse(body);

      const verification = await db.verifyCharacter.create({
        data: {
          characterName,
          userId: session.user.email,
          verificationCode: uuid(),
          expiresAt: new Date(now() + 1000 * 60 * 60 * 24 * 7), // 7 days
        },
      });

      return NextResponse.json(
        { code: verification.verificationCode },
        { status: 201 },
      );
    } catch (error) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: "Invalid request body", details: error.errors },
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
});
