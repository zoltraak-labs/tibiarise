import { type NextRequest, NextResponse } from "next/server";
import { buildRiseCard } from "@/domains/rise-card";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/session-user";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";

/** Overlay numbers for a character the signed-in user owns, used by the settings preview. */
export async function GET(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const characterId = request.nextUrl.searchParams.get("characterId") ?? "";
  const character = await prisma.character.findFirst({
    where: { id: characterId, userId },
    select: { name: true },
  });
  if (!character)
    return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const profile = await getCharacterProfile(character.name);
  if (!profile)
    return NextResponse.json({ error: "notFound" }, { status: 404 });

  return NextResponse.json({
    ...buildOverlayPayload(profile),
    card: buildRiseCard(profile),
  });
}
