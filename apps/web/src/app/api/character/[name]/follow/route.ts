import { type NextRequest, NextResponse } from "next/server";
import { followBodySchema } from "@/app/schemas/social";
import { prisma } from "@/lib/db";
import { rateLimitLocal } from "@/lib/rate-limit";
import { type FollowResult, setFollow } from "@/services/social/follow";
import { getSocialViewer } from "@/services/social/viewer";

const STATUS: Record<Extract<FollowResult, { ok: false }>["error"], number> = {
  unauthorized: 401,
  self: 400,
  not_owner: 403,
  not_found: 404,
  invalid: 400,
};

async function handle(
  request: NextRequest,
  params: Promise<{ name: string }>,
  follow: boolean,
) {
  const viewer = await getSocialViewer();
  if (!viewer) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!rateLimitLocal(`follow:${viewer.userId}`, 60, 60_000).allowed) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const body = await request.json().catch(() => ({}));
  const parsed = followBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  const { name } = await params;
  const result = await setFollow({
    targetName: decodeURIComponent(name),
    follow,
    asCharacterId: parsed.data.asCharacterId,
  });
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: STATUS[result.error] },
    );
  }
  return NextResponse.json(result);
}

/** The signed-in user follows this character as one of their own. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  return handle(request, params, true);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  return handle(request, params, false);
}

/** Whether one of the user's characters (default: the active one) follows this character. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const viewer = await getSocialViewer();
  if (!viewer) return NextResponse.json({ following: false });
  const { name } = await params;
  const as =
    request.nextUrl.searchParams.get("as") ?? viewer.active?.id ?? null;
  if (!as || !viewer.characters.some((c) => c.id === as)) {
    return NextResponse.json({ following: false });
  }
  const row = await prisma.follow.findFirst({
    where: {
      followerCharacterId: as,
      followed: {
        name: { equals: decodeURIComponent(name), mode: "insensitive" },
      },
    },
    select: { id: true },
  });
  return NextResponse.json(
    { following: !!row },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
