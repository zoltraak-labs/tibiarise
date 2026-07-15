import { type NextRequest, NextResponse } from "next/server";
import { getPublicParty } from "@/services/party/get-public-party";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const party = await getPublicParty(decodeURIComponent(slug));
  if (!party) {
    return NextResponse.json({ error: "Party not found" }, { status: 404 });
  }
  return NextResponse.json(party);
}
