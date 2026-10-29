import { type NextRequest, NextResponse } from "next/server";
import { isTimelineFilter } from "@/domains/companion/timeline";
import { getCharacterTimeline } from "@/services/character/get-character-timeline";

/** The public companion timeline of a character, one page at a time. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const search = request.nextUrl.searchParams;
  const filter = search.get("filter") ?? "all";

  const page = await getCharacterTimeline(decodeURIComponent(name), {
    filter: isTimelineFilter(filter) ? filter : "all",
    cursor: search.get("cursor"),
  });
  if (!page) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }
  return NextResponse.json(page, {
    headers: { "Cache-Control": "public, max-age=30" },
  });
}
