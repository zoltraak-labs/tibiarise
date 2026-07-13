import { type NextRequest, NextResponse } from "next/server";
import { calculatePartyBalance } from "@/domains/party-tracking";
import { requirePartyMembership } from "@/domains/party-tracking/authenticated-party";
import { prisma } from "@/lib/db";
import { serializeBigInt } from "@/lib/serialize";
import { getDateFilterRange } from "@/utils/date-filter";

// GET - Computed party balance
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

    const dateWhere = filterRange ? { huntDate: filterRange } : {};
    const dropDateWhere = filterRange ? { droppedAt: filterRange } : {};

    const [sessions, drops] = await Promise.all([
      prisma.huntSession.findMany({
        where: { partyId: id, ...dateWhere },
      }),
      prisma.partyDrop.findMany({
        where: { partyId: id, ...dropDateWhere },
      }),
    ]);

    return NextResponse.json(
      serializeBigInt(calculatePartyBalance(sessions, drops)),
    );
  } catch (error) {
    console.error("Error computing balance:", error);
    return NextResponse.json(
      { error: "Failed to compute balance" },
      { status: 500 },
    );
  }
}
