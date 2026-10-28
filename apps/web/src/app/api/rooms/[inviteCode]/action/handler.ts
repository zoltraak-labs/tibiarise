import { NextResponse } from "next/server";
import {
  bossRoomActionSchema,
  projectBossRoom,
  sameBossRoomClock,
  sameMechanics,
  transitionBossRoom,
} from "@/domains/boss-room";
import { secretTokenMatches } from "@/domains/boss-room/secrets";
import { prisma } from "@/lib/db";

// Optimistic concurrency: every write is conditional on the version that was
// read, and bumps it. A request that loses the race re-reads and re-applies
// its action on the newer state, so concurrent actions never overwrite each
// other and companions can order events by version.
const MAX_ATTEMPTS = 3;

class VersionConflict extends Error {}

type ActionDependencies = {
  db: typeof prisma;
  now: () => Date;
};

export function createRoomActionPost({ db, now }: ActionDependencies) {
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

      const owner = await db.bossRoom.findUnique({
        where: { inviteCode },
        select: { id: true, hostToken: true },
      });

      if (!owner) {
        return NextResponse.json({ error: "Room not found." }, { status: 404 });
      }

      if (!secretTokenMatches(owner.hostToken, hostToken)) {
        return NextResponse.json(
          { error: "Forbidden: Invalid host token." },
          { status: 403 },
        );
      }

      const parsed = bossRoomActionSchema.safeParse(
        await request.json().catch(() => null),
      );
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid action or mechanics." },
          { status: 400 },
        );
      }
      const input = parsed.data;

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const room = await db.bossRoom.findUnique({
          where: { id: owner.id },
          include: { mechanics: true },
        });
        if (!room) {
          return NextResponse.json(
            { error: "Room not found." },
            { status: 404 },
          );
        }
        const at = now();

        if (input.action === "UPDATE_MECHANICS") {
          if (sameMechanics(room.mechanics, input.mechanics)) {
            return NextResponse.json({
              success: true,
              room: projectBossRoom(room, at),
            });
          }

          try {
            const updated = await db.$transaction(async (tx) => {
              const { count } = await tx.bossRoom.updateMany({
                where: { id: room.id, version: room.version },
                data: { version: room.version + 1 },
              });
              if (count === 0) throw new VersionConflict();
              await tx.bossMechanic.deleteMany({ where: { roomId: room.id } });
              await tx.bossMechanic.createMany({
                data: input.mechanics.map((mechanic) => ({
                  ...mechanic,
                  roomId: room.id,
                })),
              });
              return tx.bossRoom.findUniqueOrThrow({
                where: { id: room.id },
                include: { mechanics: true },
              });
            });
            return NextResponse.json({
              success: true,
              room: projectBossRoom(updated, at),
            });
          } catch (error) {
            if (error instanceof VersionConflict) continue;
            throw error;
          }
        }

        const nextClock = transitionBossRoom(room, input.action, at);
        if (sameBossRoomClock(room, nextClock)) {
          // No-op (START while running, PAUSE while paused...): no write, no event.
          return NextResponse.json({
            success: true,
            room: projectBossRoom(room, at),
          });
        }

        const { count } = await db.bossRoom.updateMany({
          where: { id: room.id, version: room.version },
          data: {
            status: nextClock.status,
            startedAt: nextClock.startedAt,
            pausedAt: nextClock.pausedAt,
            elapsedMs: nextClock.elapsedMs,
            version: room.version + 1,
          },
        });
        if (count === 0) continue;

        // The conditional write proves nothing changed since the read.
        return NextResponse.json({
          success: true,
          room: projectBossRoom(
            { ...room, ...nextClock, version: room.version + 1 },
            at,
          ),
        });
      }

      return NextResponse.json(
        { error: "The room changed concurrently. Try again." },
        { status: 409 },
      );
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
  now: () => new Date(),
});
