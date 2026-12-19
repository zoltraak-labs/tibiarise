import { type NextRequest, NextResponse } from "next/server";
import { listFollows } from "@/services/social/lists";
import { getSocialViewer } from "@/services/social/viewer";

/**
 * One page of the following list. Counters are public; names follow the owner's
 * setting. Depends on who is asking, so it is never cached.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const search = request.nextUrl.searchParams;
  const page = Number.parseInt(search.get("page") ?? "1", 10);
  const result = await listFollows({
    characterName: decodeURIComponent(name),
    kind: "following",
    viewer: await getSocialViewer(),
    q: (search.get("q") ?? "").slice(0, 40),
    page: Number.isInteger(page) && page > 0 && page < 1000 ? page : 1,
  });
  if (!result) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }
  return NextResponse.json(result, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
