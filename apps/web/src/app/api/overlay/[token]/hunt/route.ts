import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getLastHunt } from "@/services/overlay/overlay-config";

/**
 * The last hunt block's numbers for OBS. Polled more often than the rest of
 * the overlay, since a hunt saved by the companion should show within a minute.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const config = await prisma.overlayConfig.findUnique({
    where: { token },
    select: { userId: true, characterId: true },
  });
  const owned = config
    ? await prisma.character.findFirst({
        where: { id: config.characterId, userId: config.userId },
        select: { id: true },
      })
    : null;
  if (!owned) {
    return NextResponse.json(
      { error: "notFound" },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    { lastHunt: await getLastHunt(owned.id) },
    { headers: { "Cache-Control": "public, max-age=20" } },
  );
}
