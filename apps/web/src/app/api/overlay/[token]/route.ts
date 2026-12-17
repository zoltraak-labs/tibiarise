import { NextResponse } from "next/server";
import { reportOverlayActivity } from "@/domains/analytics/activity";
import { parseColor, parseLook } from "@/domains/overlay";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { loadPublicPets } from "@/domains/pet/pet-state";
import { buildRiseCard } from "@/domains/rise-card";
import { trackServer } from "@/lib/analytics-server";
import { prisma } from "@/lib/db";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";

const SEEN_EVERY_MS = 10 * 60 * 1000;

/** Public overlay data for OBS, looked up by the secret token. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const config = await prisma.overlayConfig.findUnique({
    where: { token },
    select: {
      id: true,
      userId: true,
      alertsEnabled: true,
      characterId: true,
      style: true,
      color: true,
      opacity: true,
      blocks: true,
    },
  });
  if (!config) {
    return NextResponse.json({ error: "notFound" }, { status: 404 });
  }

  // Marks the overlay as on air. The condition keeps it to one write per
  // ten minutes however often OBS polls.
  const seenBefore = new Date(Date.now() - SEEN_EVERY_MS);
  const seen = await prisma.overlayConfig
    .updateMany({
      where: {
        id: config.id,
        OR: [{ lastSeenAt: null }, { lastSeenAt: { lt: seenBefore } }],
      },
      data: { lastSeenAt: new Date() },
    })
    .catch(() => undefined);
  // The same gate keeps the daily usage note to one cheap check per ten minutes.
  if (seen && seen.count > 0) {
    await reportOverlayActivity(
      { db: prisma, track: trackServer },
      { userId: config.userId, alertsEnabled: config.alertsEnabled },
    ).catch((error) => console.error("Overlay activity failed", error));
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

  // The pet shows only if it may appear on the overlay (not hidden, allowed).
  const pet = isRiselingsEnabled()
    ? (await loadPublicPets(prisma, [config.userId], "overlay")).get(
        config.userId,
      )
    : undefined;

  return NextResponse.json(
    {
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
      ...parseLook(config.style, config.blocks),
      color: parseColor(config.color),
      opacity: config.opacity,
    },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
