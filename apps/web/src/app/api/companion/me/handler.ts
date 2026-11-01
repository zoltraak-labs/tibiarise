import { NextResponse } from "next/server";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { getPetState, type PetStateDb } from "@/domains/pet/pet-state";
import { toPetSummary } from "@/domains/pet/pet-summary";
import {
  type AuthenticatedDevice,
  authenticateDevice,
} from "@/lib/companion-auth";
import { prisma } from "@/lib/db";

type MeRouteDependencies = {
  db: Pick<typeof prisma, "character" | "partyMember" | "user"> & PetStateDb;
  /** Riselings are on; off, the response has no `pet` field at all. */
  riselings?: () => boolean;
  authenticate: (request: Request) => Promise<AuthenticatedDevice | null>;
};

/**
 * What the app needs about its owner: the verified characters it may send
 * events for, and the active parties a copied hunt can be saved to.
 */
export function createMeGet({
  db,
  authenticate,
  riselings = isRiselingsEnabled,
}: MeRouteDependencies) {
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

    // Old apps ignore the field; with the feature off it is left out.
    let pet: ReturnType<typeof toPetSummary> | undefined;
    if (riselings()) {
      const owner = await db.user.findUnique({
        where: { id: device.userId },
        select: { email: true },
      });
      pet = owner ? toPetSummary(await getPetState(db, owner.email)) : null;
    }

    return NextResponse.json(
      {
        ...(pet === undefined ? {} : { pet }),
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
