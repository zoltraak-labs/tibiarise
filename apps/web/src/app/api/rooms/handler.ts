import { NextResponse } from "next/server";
import {
  createBossRoomSchema,
  generateBossRoomInviteCode,
} from "@/domains/boss-room";
import { newSecretToken } from "@/domains/boss-room/secrets";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

const INVITE_CODE_ATTEMPTS = 5;

type RoomRouteDependencies = {
  db: Pick<typeof prisma, "bossRoom">;
  inviteCode: () => string;
  hostToken: () => string;
  limit: typeof rateLimit;
};

/** Prisma's unique-constraint violation. inviteCode is the only unique column we write. */
function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export function createRoomsPost({
  db,
  inviteCode,
  hostToken,
  limit,
}: RoomRouteDependencies) {
  return async function POST(request: Request) {
    try {
      // Endpoint is anonymous (host-token flow), so the limit is keyed by IP
      // and shared across instances.
      const { allowed } = await limit(
        `rooms-post:${getClientIp(request)}`,
        20,
        60000,
      );
      if (!allowed) {
        return NextResponse.json(
          { error: "Too many requests." },
          { status: 429 },
        );
      }

      const parsed = createBossRoomSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!parsed.success) {
        return NextResponse.json(
          {
            error:
              "Invalid request payload. 'bossName' and 1 to 20 valid 'mechanics' are required.",
          },
          { status: 400 },
        );
      }
      const { bossId, bossName, mechanics } = parsed.data;
      const generatedHostToken = hostToken();

      // Let the unique index arbitrate invite codes: a check-then-create
      // would race with a concurrent request drawing the same code.
      for (let attempt = 1; ; attempt++) {
        try {
          const room = await db.bossRoom.create({
            data: {
              inviteCode: inviteCode(),
              bossId: bossId || null,
              bossName,
              hostToken: generatedHostToken,
              status: "IDLE",
              mechanics: { create: mechanics },
            },
            select: {
              id: true,
              inviteCode: true,
              bossName: true,
              status: true,
            },
          });

          // The creator is the host: the only response that carries the token.
          return NextResponse.json({
            id: room.id,
            inviteCode: room.inviteCode,
            bossName: room.bossName,
            status: room.status,
            hostToken: generatedHostToken,
          });
        } catch (error) {
          if (!isUniqueViolation(error) || attempt >= INVITE_CODE_ATTEMPTS) {
            throw error;
          }
        }
      }
    } catch (error) {
      console.error("Error creating boss room:", error);
      return NextResponse.json(
        { error: "Failed to create boss room." },
        { status: 500 },
      );
    }
  };
}

export const POST = createRoomsPost({
  db: prisma,
  inviteCode: generateBossRoomInviteCode,
  hostToken: newSecretToken,
  limit: rateLimit,
});
