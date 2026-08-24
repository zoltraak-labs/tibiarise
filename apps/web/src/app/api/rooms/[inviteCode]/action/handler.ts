import { NextResponse } from "next/server";
import {
  projectBossRoom,
  transitionBossRoom,
  validateBossMechanics,
} from "@/domains/boss-room";
import { prisma } from "@/lib/db";
import { broadcastToRoom } from "@/lib/sse-registry";

type ActionDependencies = {
  db: typeof prisma;
  broadcast: typeof broadcastToRoom;
  now: () => Date;
};

export function createRoomActionPost({
  db,
  broadcast,
  now,
}: ActionDependencies) {
  return async function POST(
    request: Request,
    { params }: { params: Promise<{ inviteCode: string }> },
  ) {
    try {
      const { inviteCode } = await params;
      const hostToken = request.headers.get("x-host-token");

      if (!hostToken) {
        return NextResponse.json(
          { error: "Unauthorized: Missing host token." },
          { status: 401 },
        );
      }

      // Load the room to verify ownership and grab current state
      const room = await db.bossRoom.findUnique({
        where: { inviteCode },
        include: { mechanics: true },
      });

      if (!room) {
        return NextResponse.json({ error: "Room not found." }, { status: 404 });
      }

      if (room.hostToken !== hostToken) {
        return NextResponse.json(
          { error: "Forbidden: Invalid host token." },
          { status: 403 },
        );
      }

      const body = await request.json();
      const { action, mechanics } = body as {
        action: "START" | "PAUSE" | "RESET" | "UPDATE_MECHANICS";
        mechanics?: Array<{
          name: string;
          intervalSeconds: number;
          voiceAlert: string;
          preAlertSeconds?: number;
        }>;
      };

      let updatedRoom = room;

      if (action === "START" || action === "PAUSE" || action === "RESET") {
        const nextClock = transitionBossRoom(room, action, now());
        updatedRoom = await db.bossRoom.update({
          where: { inviteCode },
          data: {
            status: nextClock.status,
            startedAt: nextClock.startedAt,
            pausedAt: nextClock.pausedAt,
            elapsedMs: nextClock.elapsedMs,
          },
          include: { mechanics: true },
        });
      } else if (action === "UPDATE_MECHANICS") {
        if (!mechanics || !Array.isArray(mechanics)) {
          return NextResponse.json(
            { error: "Missing mechanics array for update action." },
            { status: 400 },
          );
        }

        const mechanicsError = validateBossMechanics(mechanics);
        if (mechanicsError) {
          return NextResponse.json({ error: mechanicsError }, { status: 400 });
        }

        // Re-create the mechanics for this room
        await db.$transaction([
          db.bossMechanic.deleteMany({ where: { roomId: room.id } }),
          db.bossRoom.update({
            where: { inviteCode },
            data: {
              mechanics: {
                create: mechanics.map((m) => ({
                  name: m.name,
                  intervalSeconds: m.intervalSeconds,
                  voiceAlert: m.voiceAlert,
                  preAlertSeconds: m.preAlertSeconds ?? 5,
                })),
              },
            },
          }),
        ]);

        // Load updated state to return and broadcast
        updatedRoom = (await db.bossRoom.findUnique({
          where: { inviteCode },
          include: { mechanics: true },
        }))!;
      } else {
        return NextResponse.json({ error: "Invalid action." }, { status: 400 });
      }

      // Broadcast update payload to all connected EventSource clients in room
      const broadcastPayload = projectBossRoom(updatedRoom);

      broadcast(inviteCode, "room-update", broadcastPayload);

      return NextResponse.json({ success: true, room: broadcastPayload });
    } catch (error) {
      console.error("Error managing room action:", error);
      return NextResponse.json(
        { error: "Failed to apply action." },
        { status: 500 },
      );
    }
  };
}

export const POST = createRoomActionPost({
  db: prisma,
  broadcast: broadcastToRoom,
  now: () => new Date(),
});
