import { NextResponse } from "next/server";
import { generateBossRoomInviteCode } from "@/domains/boss-room";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

type RoomRouteDependencies = {
  db: Pick<typeof prisma, "bossRoom">;
  inviteCode: () => string;
  hostToken: () => string;
};

export function createRoomsPost({
  db,
  inviteCode,
  hostToken,
}: RoomRouteDependencies) {
  return async function POST(request: Request) {
    try {
      // Endpoint is anonymous (host-token flow), so the limit is keyed by IP.
      const { allowed } = rateLimit(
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

      const body = await request.json();
      const { bossId, bossName, mechanics } = body as {
        bossId?: string;
        bossName: string;
        mechanics: Array<{
          name: string;
          intervalSeconds: number;
          voiceAlert: string;
          preAlertSeconds?: number;
        }>;
      };

      if (!bossName || !mechanics || !Array.isArray(mechanics)) {
        return NextResponse.json(
          {
            error:
              "Invalid request payload. 'bossName' and 'mechanics' are required.",
          },
          { status: 400 },
        );
      }

      // Generate unique host token and invite code
      const generatedHostToken = hostToken();

      let generatedInviteCode = inviteCode();

      // Check collision just in case
      let attempts = 0;
      while (attempts < 5) {
        const existing = await db.bossRoom.findUnique({
          where: { inviteCode: generatedInviteCode },
        });
        if (!existing) break;
        generatedInviteCode = inviteCode();
        attempts++;
      }

      // Save to database in a transaction
      const room = await db.bossRoom.create({
        data: {
          inviteCode: generatedInviteCode,
          bossId: bossId || null,
          bossName,
          hostToken: generatedHostToken,
          status: "IDLE",
          mechanics: {
            create: mechanics.map((m) => ({
              name: m.name,
              intervalSeconds: m.intervalSeconds,
              voiceAlert: m.voiceAlert,
              preAlertSeconds: m.preAlertSeconds ?? 5,
            })),
          },
        },
        include: {
          mechanics: true,
        },
      });

      return NextResponse.json({
        id: room.id,
        inviteCode: room.inviteCode,
        bossName: room.bossName,
        status: room.status,
        hostToken: room.hostToken,
      });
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
  hostToken: () =>
    globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID()
      : Math.random().toString(36).substring(2) + Date.now().toString(36),
});
