import { type NextRequest, NextResponse } from "next/server";
import { requirePartyMembership } from "@/domains/party-tracking/authenticated-party";
import { prisma } from "@/lib/db";
import { serializeBigInt } from "@/lib/serialize";
import { getDateFilterRange } from "@/utils/date-filter";
import { postPartyDrop } from "./handler";

// GET - List drops for a party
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

    const drops = await prisma.partyDrop.findMany({
      where: {
        partyId: id,
        ...(filterRange ? { droppedAt: filterRange } : {}),
      },
      orderBy: { droppedAt: "desc" },
      // Bounded like the public page; a period filter narrows it further.
      take: 500,
    });

    return NextResponse.json(serializeBigInt(drops));
  } catch (error) {
    console.error("Error fetching drops:", error);
    return NextResponse.json(
      { error: "Failed to fetch drops" },
      { status: 500 },
    );
  }
}

// POST - Create a drop for a party
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return postPartyDrop(request, id);
}
