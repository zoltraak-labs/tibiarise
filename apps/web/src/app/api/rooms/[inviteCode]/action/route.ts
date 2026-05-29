import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import { broadcastToRoom } from "@/lib/sse-registry";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ inviteCode: string }> }
) {
  try {
    const { inviteCode } = await params;
    const hostToken = request.headers.get("x-host-token");

    if (!hostToken) {
      return NextResponse.json({ error: "Unauthorized: Missing host token." }, { status: 401 });
    }

    // Load the room to verify ownership and grab current state
    const room = await prisma.bossRoom.findUnique({
      where: { inviteCode },
      include: { mechanics: true },
    });

    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    if (room.hostToken !== hostToken) {
      return NextResponse.json({ error: "Forbidden: Invalid host token." }, { status: 403 });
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

    if (action === "START") {
      const now = new Date();
      updatedRoom = await prisma.bossRoom.update({
        where: { inviteCode },
        data: {
          status: "RUNNING",
          startedAt: now,
          pausedAt: null,
        },
        include: { mechanics: true },
      });
    } else if (action === "PAUSE") {
      const now = new Date();
      let additionalElapsed = 0;
      if (room.status === "RUNNING" && room.startedAt) {
        additionalElapsed = now.getTime() - new Date(room.startedAt).getTime();
      }

      updatedRoom = await prisma.bossRoom.update({
        where: { inviteCode },
        data: {
          status: "PAUSED",
          pausedAt: now,
          startedAt: null,
          elapsedMs: room.elapsedMs + additionalElapsed,
        },
        include: { mechanics: true },
      });
    } else if (action === "RESET") {
      updatedRoom = await prisma.bossRoom.update({
        where: { inviteCode },
        data: {
          status: "IDLE",
          startedAt: null,
          pausedAt: null,
          elapsedMs: 0,
        },
        include: { mechanics: true },
      });
    } else if (action === "UPDATE_MECHANICS") {
      if (!mechanics || !Array.isArray(mechanics)) {
        return NextResponse.json({ error: "Missing mechanics array for update action." }, { status: 400 });
      }

      // Re-create the mechanics for this room
      await prisma.$transaction([
        prisma.bossMechanic.deleteMany({ where: { roomId: room.id } }),
        prisma.bossRoom.update({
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
      updatedRoom = (await prisma.bossRoom.findUnique({
        where: { inviteCode },
        include: { mechanics: true },
      }))!;
    } else {
      return NextResponse.json({ error: "Invalid action." }, { status: 400 });
    }

    // Broadcast update payload to all connected EventSource clients in room
    const broadcastPayload = {
      status: updatedRoom.status,
      startedAt: updatedRoom.startedAt,
      pausedAt: updatedRoom.pausedAt,
      elapsedMs: updatedRoom.elapsedMs,
      mechanics: updatedRoom.mechanics,
      bossName: updatedRoom.bossName,
    };

    broadcastToRoom(inviteCode, "room-update", broadcastPayload);

    return NextResponse.json({ success: true, room: broadcastPayload });
  } catch (error) {
    console.error("Error managing room action:", error);
    return NextResponse.json({ error: "Failed to apply action." }, { status: 500 });
  }
}
