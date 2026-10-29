import { NextResponse } from "next/server";
import {
  type AuthenticatedDevice,
  authenticateDevice,
} from "@/lib/companion-auth";
import { prisma } from "@/lib/db";

type MeRouteDependencies = {
  db: Pick<typeof prisma, "character" | "partyMember">;
  authenticate: (request: Request) => Promise<AuthenticatedDevice | null>;
};

/**
 * What the app needs about its owner: the verified characters it may send
 * events for, and the active parties a copied hunt can be saved to.
 */
export function createMeGet({ db, authenticate }: MeRouteDependencies) {
  return async function GET(request: Request) {
    const device = await authenticate(request);
    if (!device) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [characters, memberships] = await Promise.all([
      db.character.findMany({
        where: { userId: device.userId, verified: true },
        select: { name: true, world: true, vocation: true, level: true },
        orderBy: { level: "desc" },
      }),
      db.partyMember.findMany({
        where: { userId: device.userId, party: { isActive: true } },
        select: {
          party: {
            select: {
              id: true,
              name: true,
              _count: { select: { members: true } },
            },
          },
        },
        orderBy: { joinedAt: "desc" },
      }),
    ]);

    return NextResponse.json(
      {
        characters,
        parties: memberships.map(({ party }) => ({
          id: party.id,
          name: party.name,
          memberCount: party._count.members,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  };
}

export const GET = createMeGet({
  db: prisma,
  authenticate: (request) => authenticateDevice(request, prisma),
});
