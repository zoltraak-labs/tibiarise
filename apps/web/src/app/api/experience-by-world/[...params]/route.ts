import { type NextRequest, NextResponse } from "next/server";
import {
  getWorldRanking,
  isRankingPeriod,
} from "@/services/world/get-world-ranking";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ params: string[] }> },
) {
  const { params: routeParams } = await params;
  const world = routeParams?.[0];
  const period = routeParams?.[1];
  if (!world || !period || !isRankingPeriod(period)) {
    return NextResponse.json(
      { error: "Invalid world or period" },
      { status: 400 },
    );
  }

  try {
    const ranking = await getWorldRanking(decodeURIComponent(world), period);
    if (!ranking) {
      return NextResponse.json({ error: "World not found" }, { status: 404 });
    }
    return NextResponse.json(ranking);
  } catch (error) {
    console.error("Error fetching experience by world:", error);
    return NextResponse.json(
      { error: "Failed to fetch experience data" },
      { status: 500 },
    );
  }
}
