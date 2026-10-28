import { NextResponse } from "next/server";
import {
  BOSS_ROOM_MAX_PARTICIPANTS,
  PARTICIPANT_TTL_MS,
  participantUpdateSchema,
} from "@/domains/boss-room";
import { hashSecretToken, newSecretToken } from "@/domains/boss-room/secrets";
import { prisma } from "@/lib/db";
import { getClientIp, rateLimit, rateLimitLocal } from "@/lib/rate-limit";

/**
 * Presence lives in Postgres so every serverless instance sees the same
 * room. Joining issues a secret participant token: only its holder can rename
 * itself, toggle its voice flag, heartbeat or leave. The events stream
 * broadcasts the public participant id, never the token.
 */

type PresenceDependencies = {
  db: Pick<typeof prisma, "bossRoom" | "bossRoomParticipant">;
  now: () => Date;
  newToken: () => string;
  limit: typeof rateLimit;
  limitLocal: typeof rateLimitLocal;
};

type Context = { params: Promise<{ inviteCode: string }> };

const tooMany = () =>
  NextResponse.json({ error: "Too many requests." }, { status: 429 });

const unknownParticipant = () =>
  NextResponse.json({ error: "Unknown participant." }, { status: 404 });

export function createPresenceHandlers({
  db,
  now,
  newToken,
  limit,
  limitLocal,
}: PresenceDependencies) {
  /** Join: creates the participant and hands its secret token to the caller. */
  async function POST(request: Request, { params }: Context) {
    const { inviteCode } = await params;
    // Joins create rows, so they share one limit across instances.
    const joinLimit = await limit(
      `room-join:${getClientIp(request)}`,
      20,
      60_000,
    );
    if (!joinLimit.allowed) return tooMany();

    const parsed = participantUpdateSchema.safeParse(
      await request.json().catch(() => ({})),
    );
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid presence." }, { status: 400 });
    }

    const room = await db.bossRoom.findUnique({
      where: { inviteCode },
      select: { id: true },
    });
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }

    const at = now();
    const active = await db.bossRoomParticipant.count({
      where: {
        roomId: room.id,
        lastSeenAt: { gt: new Date(at.getTime() - PARTICIPANT_TTL_MS) },
      },
    });
    if (active >= BOSS_ROOM_MAX_PARTICIPANTS) {
      return NextResponse.json({ error: "Room is full." }, { status: 409 });
    }

    const token = newToken();
    const participant = await db.bossRoomParticipant.create({
      data: {
        roomId: room.id,
        tokenHash: hashSecretToken(token),
        name: parsed.data.name ?? "",
        audio: parsed.data.audio ?? false,
        lastSeenAt: at,
      },
      select: { id: true },
    });

    return NextResponse.json({
      participantId: participant.id,
      participantToken: token,
    });
  }

  /** Heartbeat and update: name and voice flag of the token's holder only. */
  async function PATCH(request: Request, { params }: Context) {
    const { inviteCode } = await params;
    // Heartbeats arrive every few seconds per tab: a per-instance limit
    // avoids a second database write per request.
    if (
      !limitLocal(`room-presence:${getClientIp(request)}`, 120, 60_000).allowed
    ) {
      return tooMany();
    }

    const token = request.headers.get("x-participant-token");
    if (!token) return unknownParticipant();

    const parsed = participantUpdateSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid presence." }, { status: 400 });
    }

    const { count } = await db.bossRoomParticipant.updateMany({
      where: { tokenHash: hashSecretToken(token), room: { inviteCode } },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.audio !== undefined
          ? { audio: parsed.data.audio }
          : {}),
        lastSeenAt: now(),
      },
    });
    // Expired and deleted by the cron, or never issued: the client re-joins.
    if (count === 0) return unknownParticipant();
    return NextResponse.json({ ok: true });
  }

  /** Leave: removes the token's holder right away instead of waiting the TTL. */
  async function DELETE(request: Request, { params }: Context) {
    const { inviteCode } = await params;
    if (
      !limitLocal(`room-presence:${getClientIp(request)}`, 120, 60_000).allowed
    ) {
      return tooMany();
    }
    const token = request.headers.get("x-participant-token");
    if (!token) return unknownParticipant();

    await db.bossRoomParticipant.deleteMany({
      where: { tokenHash: hashSecretToken(token), room: { inviteCode } },
    });
    return NextResponse.json({ ok: true });
  }

  return { POST, PATCH, DELETE };
}

export const { POST, PATCH, DELETE } = createPresenceHandlers({
  db: prisma,
  now: () => new Date(),
  newToken: newSecretToken,
  limit: rateLimit,
  limitLocal: rateLimitLocal,
});
