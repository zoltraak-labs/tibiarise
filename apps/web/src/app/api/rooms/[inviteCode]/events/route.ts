import type { NextRequest } from "next/server";
import { projectBossRoom } from "@/domains/boss-room";
import { prisma } from "@/lib/db";
import {
  listParticipants,
  PARTICIPANT_ID_PATTERN,
  removeParticipant,
  sseClients,
  upsertParticipant,
} from "@/lib/sse-registry";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ inviteCode: string }> },
) {
  const { inviteCode } = await params;
  // Random per-tab id so the room can list who is connected.
  const pidParam = request.nextUrl.searchParams.get("pid");
  const participantId =
    pidParam && PARTICIPANT_ID_PATTERN.test(pidParam) ? pidParam : null;

  // Verify that the room actually exists
  const room = await prisma.bossRoom.findUnique({
    where: { inviteCode },
    include: { mechanics: true },
  });

  if (!room) {
    return new Response(JSON.stringify({ error: "Room not found." }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  let controllerRef: ReadableStreamDefaultController | null = null;

  const stream = new ReadableStream({
    start(controller) {
      controllerRef = controller;
      if (!sseClients[inviteCode]) {
        sseClients[inviteCode] = new Set();
      }
      sseClients[inviteCode].add(controller);

      // Send initial SYNC event to establish baseline clocks
      const initialPayload = JSON.stringify(projectBossRoom(room));

      controller.enqueue(
        new TextEncoder().encode(
          `event: room-sync\ndata: ${initialPayload}\n\n`,
        ),
      );

      controller.enqueue(
        new TextEncoder().encode(
          `event: room-presence\ndata: ${JSON.stringify(listParticipants(inviteCode))}\n\n`,
        ),
      );
      if (participantId) upsertParticipant(inviteCode, { id: participantId });

      // Send an initial ping to ensure stream starts
      controller.enqueue(new TextEncoder().encode(`: ping\n\n`));
    },
    cancel() {
      if (participantId) removeParticipant(inviteCode, participantId);
      if (controllerRef && sseClients[inviteCode]) {
        sseClients[inviteCode].delete(controllerRef);
        if (sseClients[inviteCode].size === 0) {
          delete sseClients[inviteCode];
        }
      }
    },
  });

  // Periodically send ping comments to keep serverless connection alive (avoid edge timeout)
  const encoder = new TextEncoder();
  const keepAliveInterval = setInterval(() => {
    if (controllerRef && sseClients[inviteCode]?.has(controllerRef)) {
      try {
        controllerRef.enqueue(encoder.encode(`: ping\n\n`));
      } catch (_err) {
        // Stream closed already, clear interval
        clearInterval(keepAliveInterval);
      }
    } else {
      clearInterval(keepAliveInterval);
    }
  }, 15000);

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "Content-Encoding": "none",
    },
  });
}
