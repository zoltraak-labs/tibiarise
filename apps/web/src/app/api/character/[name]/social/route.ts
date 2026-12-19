import { NextResponse } from "next/server";
import { getSocialProfile } from "@/services/social/profile";
import { getSocialViewer } from "@/services/social/viewer";

/**
 * Social block of a character page: public counters and, for a verified
 * character, social links, other characters and recent activity, plus what
 * depends on the viewer (follow state, mutuals). Never cached.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const profile = await getSocialProfile(
    decodeURIComponent(name),
    await getSocialViewer(),
  );
  if (!profile) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }
  return NextResponse.json(profile, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
