import { NextResponse } from "next/server";
import { currentPartyUser } from "@/domains/party-tracking/authenticated-party";
import { prisma } from "@/lib/db";
import { serializeBigInt } from "@/lib/serialize";
import { withAvatarPhoto } from "@/services/character-images/avatar-photo";
import {
  PARTY_MEMBER_VIEW_SELECT,
  PARTY_VIEW_SELECT,
  viewerIsOwner,
} from "@/services/party/party-view";

// GET - List current user's parties
type PartyListDependencies = {
  db: Pick<typeof prisma, "party">;
  access: typeof currentPartyUser;
};

export function createPartyManagerGet({
  db,
  access: getAccess,
}: PartyListDependencies) {
  return async function GET() {
    try {
      const access = await getAccess();
      if (!access.allowed) {
        return NextResponse.json(
          { error: access.error },
          { status: access.status },
        );
      }

      const parties = await db.party.findMany({
        where: {
          isActive: true,
          members: {
            some: { userId: access.userId },
          },
        },
        select: {
          ...PARTY_VIEW_SELECT,
          members: { select: PARTY_MEMBER_VIEW_SELECT },
          huntSessions: { select: { balance: true } },
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      // The list cards show the balance and session count of each party;
      // the raw session rows stay on the server.
      const withTotals = parties.map(({ huntSessions, ...party }) => ({
        ...party,
        viewerIsOwner: viewerIsOwner(party, access.userId),
        members: party.members.map((member) => ({
          ...member,
          character: withAvatarPhoto(member.character),
        })),
        sessionCount: huntSessions?.length ?? 0,
        netBalance: (huntSessions ?? []).reduce(
          (total, session) => total + session.balance,
          BigInt(0),
        ),
      }));

      return NextResponse.json(serializeBigInt(withTotals));
    } catch (error) {
      console.error("Error fetching parties:", error);
      return NextResponse.json(
        { error: "Failed to fetch parties" },
        { status: 500 },
      );
    }
  };
}

export const GET = createPartyManagerGet({
  db: prisma,
  access: currentPartyUser,
});
