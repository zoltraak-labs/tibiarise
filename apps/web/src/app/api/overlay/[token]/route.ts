import { NextResponse } from "next/server";
import { buildRiseCard } from "@/domains/rise-card";
import { prisma } from "@/lib/db";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";

/** Public overlay data for OBS, looked up by the secret token. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const config = await prisma.overlayConfig.findUnique({
    where: { token },
    select: {
      userId: true,
      characterId: true,
      style: true,
      color: true,
      blocks: true,
    },
  });
  if (!config) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  // The link only works while the config's owner still owns the character:
  // a sold or unlinked character stops publishing to the old owner's OBS.
  const character = await prisma.character.findFirst({
    where: { id: config.characterId, userId: config.userId },
    select: { name: true },
  });
  const profile = character ? await getCharacterProfile(character.name) : null;
  if (!profile) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  return NextResponse.json(
    {
      ...buildOverlayPayload(profile),
      card: buildRiseCard(profile),
      style: config.style,
      color: config.color,
      blocks: config.blocks,
    },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
