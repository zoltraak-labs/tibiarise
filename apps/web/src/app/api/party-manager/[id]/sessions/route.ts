import { type NextRequest, NextResponse } from "next/server";
import { requirePartyMembership } from "@/domains/party-tracking/authenticated-party";
import { prisma } from "@/lib/db";
import { serializeBigInt } from "@/lib/serialize";
import { getDateFilterRange } from "@/utils/date-filter";

// GET - List hunt sessions for a party
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const access = await requirePartyMembership(id);
    if (!access.allowed) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status },
      );
    }

    const period = request.nextUrl.searchParams.get("period");
    const filterRange = getDateFilterRange(period);

    const sessions = await prisma.huntSession.findMany({
      where: {
        partyId: id,
        ...(filterRange ? { huntDate: filterRange } : {}),
      },
      orderBy: { huntDate: "desc" },
      // Bounded like the public page; a period filter narrows it further.
      take: 500,
    });

    return NextResponse.json(serializeBigInt(sessions));
  } catch (error) {
    console.error("Error fetching hunt sessions:", error);
    return NextResponse.json(
      { error: "Failed to fetch hunt sessions" },
      { status: 500 },
    );
  }
}
