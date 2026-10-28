import { NextResponse } from "next/server";
import {
  type BossRoomProjection,
  PARTICIPANT_TTL_MS,
  projectBossRoom,
} from "@/domains/boss-room";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

/**
 * Server-Sent Events for a Boss Room, built for serverless instances that
 * share nothing but Postgres.
 *
 * A host action may land on any instance, so this stream doesn't wait for an
 * in-memory broadcast: it polls the room's version (and the presence rows)
 * once per second and emits what changed. It closes itself before the
 * function's maxDuration; EventSource reconnects after `retry` and sends the
 * last version it saw as Last-Event-ID, so a companion that missed an update
 * while reconnecting gets it as a room-update.
 *
 * Why not plain client polling: the latency is the same (~1s), but a stream
 * costs one invocation per ~50s per companion instead of one per second, and
 * the client keeps EventSource's built-in reconnection.
 */

export const EVENTS_STREAM_LIFETIME_MS = 50_000;
const POLL_INTERVAL_MS = 1000;
const PING_INTERVAL_MS = 15_000;
const RECONNECT_DELAY_MS = 1000;

type EventsDependencies = {
  db: Pick<typeof prisma, "bossRoom">;
  now: () => Date;
  sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  limit: typeof rateLimit;
  lifetimeMs?: number;
  pollMs?: number;
};

function abortableSleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
  });
}

function roomEvent(
  name: "room-sync" | "room-update",
  room: BossRoomProjection,
) {
  // The id is the room version: it is what EventSource sends back on reconnect.
  return `id: ${room.version}\nevent: ${name}\ndata: ${JSON.stringify(room)}\n\n`;
}

export function createRoomEventsGet({
  db,
  now,
  sleep,
  limit,
  lifetimeMs = EVENTS_STREAM_LIFETIME_MS,
  pollMs = POLL_INTERVAL_MS,
}: EventsDependencies) {
  return async function GET(
    request: Request,
    { params }: { params: Promise<{ inviteCode: string }> },
  ) {
    const { inviteCode } = await params;

    // A healthy tab reconnects about once per lifetime; this only stops floods.
    const { allowed } = await limit(
      `room-events:${getClientIp(request)}`,
      30,
      60_000,
    );
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many requests." },
        { status: 429 },
      );
    }

    const room = await db.bossRoom.findUnique({
      where: { inviteCode },
      include: { mechanics: true },
    });
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    const lastEventId = Number(request.headers.get("last-event-id") ?? "NaN");
    const missedUpdate =
      Number.isInteger(lastEventId) && lastEventId < room.version;

    const encoder = new TextEncoder();
    const stop = new AbortController();
    if (request.signal.aborted) stop.abort();
    request.signal.addEventListener("abort", () => stop.abort(), {
      once: true,
    });

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (chunk: string) => {
          if (!stop.signal.aborted) controller.enqueue(encoder.encode(chunk));
        };

        const run = async () => {
          const startedAt = now().getTime();
          let version = room.version;
          let presenceKey = "";
          let lastPingAt = startedAt;

          send(`retry: ${RECONNECT_DELAY_MS}\n\n`);
          send(
            roomEvent(
              missedUpdate ? "room-update" : "room-sync",
              projectBossRoom(room, now()),
            ),
          );

          while (!stop.signal.aborted) {
            const at = now().getTime();
            const current = await db.bossRoom.findUnique({
              where: { id: room.id },
              select: {
                version: true,
                participants: {
                  where: {
                    lastSeenAt: { gt: new Date(at - PARTICIPANT_TTL_MS) },
                  },
                  orderBy: { createdAt: "asc" },
                  select: { id: true, name: true, audio: true },
                },
              },
            });
            if (!current) {
              // Deleted by the cleanup cron: tell the client not to reconnect.
              send("event: room-closed\ndata: {}\n\n");
              return;
            }

            if (current.version !== version) {
              const latest = await db.bossRoom.findUnique({
                where: { id: room.id },
                include: { mechanics: true },
              });
              if (latest) {
                version = latest.version;
                send(roomEvent("room-update", projectBossRoom(latest, now())));
              }
            }

            const key = JSON.stringify(current.participants);
            if (key !== presenceKey) {
              presenceKey = key;
              send(`event: room-presence\ndata: ${key}\n\n`);
            }

            if (at - lastPingAt >= PING_INTERVAL_MS) {
              lastPingAt = at;
              send(": ping\n\n");
            }

            if (at - startedAt >= lifetimeMs) return;
            await sleep(pollMs, stop.signal);
          }
        };

        run()
          .catch((error) => {
            console.error("Boss room event stream failed:", error);
          })
          .finally(() => {
            const aborted = stop.signal.aborted;
            stop.abort();
            if (!aborted) {
              try {
                controller.close();
              } catch {
                // Already closed by the client.
              }
            }
          });
      },
      cancel() {
        stop.abort();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "Content-Encoding": "none",
        "X-Accel-Buffering": "no",
      },
    });
  };
}

export const GET = createRoomEventsGet({
  db: prisma,
  now: () => new Date(),
  sleep: abortableSleep,
  limit: rateLimit,
});
