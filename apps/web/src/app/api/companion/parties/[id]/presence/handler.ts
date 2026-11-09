import { NextResponse } from "next/server";
import { partyPresence } from "@/domains/companion/presence";
import {
  type AuthenticatedDevice,
  authenticateDevice,
} from "@/lib/companion-auth";
import { prisma } from "@/lib/db";
import { type RateLimitResult, rateLimitLocal } from "@/lib/rate-limit";

type PartyPresenceDependencies = {
  db: Pick<typeof prisma, "partyMember" | "companionDevice">;
  now: () => number;
  authenticate: (request: Request) => Promise<AuthenticatedDevice | null>;
  limit: (key: string) => RateLimitResult;
};

type Context = { params: Promise<{ id: string }> };

/** Who in a party the app's owner belongs to is connected right now. */
export function createPartyPresenceGet({
  db,
  now,
  authenticate,
  limit,
}: PartyPresenceDependencies) {
  return async function GET(request: Request, context: Context) {
    const device = await authenticate(request);
    if (!device) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!limit(`companion-party-presence:${device.id}`).allowed) {
      return NextResponse.json({ error: "rateLimited" }, { status: 429 });
    }

    const { id } = await context.params;
    const members = await db.partyMember.findMany({
      where: { partyId: id, party: { isActive: true } },
      select: {
        userId: true,
        character: { select: { name: true } },
      },
      orderBy: { joinedAt: "asc" },
    });
    // Only members may look: a stranger gets the same answer as a missing party.
    if (!members.some((member) => member.userId === device.userId)) {
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }

    const devices = await db.companionDevice.findMany({
      where: {
        status: "PAIRED",
        userId: { in: members.map((member) => member.userId) },
      },
      select: { userId: true, presenceAt: true, presenceCharacter: true },
    });

    return NextResponse.json(
      {
        members: partyPresence(
          members,
          devices.flatMap((entry) =>
            entry.userId ? [{ ...entry, userId: entry.userId }] : [],
          ),
          device.userId,
          now(),
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  };
}

export const GET = createPartyPresenceGet({
  db: prisma,
  now: Date.now,
  authenticate: (request) => authenticateDevice(request, prisma),
  limit: (key) => rateLimitLocal(key, 90, 60_000),
});
