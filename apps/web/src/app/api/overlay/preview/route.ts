import { type NextRequest, NextResponse } from "next/server";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { loadPublicPets } from "@/domains/pet/pet-state";
import { buildRiseCard } from "@/domains/rise-card";
import { prisma } from "@/lib/db";
import { getSessionUserId } from "@/lib/session-user";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import { getLastHunt } from "@/services/overlay/overlay-config";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";

/** Overlay numbers for a character the signed-in user owns, used by the settings preview. */
export async function GET(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const characterId = request.nextUrl.searchParams.get("characterId") ?? "";
  const character = await prisma.character.findFirst({
    where: { id: characterId, userId },
    select: { id: true, name: true },
  });
  if (!character)
    return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const [profile, lastHunt] = await Promise.all([
    getCharacterProfile(character.name),
    getLastHunt(character.id),
  ]);
  if (!profile)
    return NextResponse.json({ error: "notFound" }, { status: 404 });

  const pet = isRiselingsEnabled()
    ? (await loadPublicPets(prisma, [userId], "overlay")).get(userId)
    : undefined;

  return NextResponse.json({
    ...buildOverlayPayload(profile),
    pet: pet
      ? {
          species: pet.species,
          stage: pet.stage,
          aura: pet.aura,
          name: pet.name,
          level: pet.level,
          motion: pet.motion,
        }
      : null,
    card: buildRiseCard(profile),
    lastHunt,
  });
}
