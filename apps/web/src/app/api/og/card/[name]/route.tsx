import { petSprite } from "@tibiarise/shared";
import { ImageResponse } from "next/og";
import { getEvolutionCard } from "@/domains/pet/evolution-card";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { nameFromRiseCardSlug } from "@/domains/rise-card";
import { prisma } from "@/lib/db";
import type { StripKey } from "@/lib/riselings/strips.generated";
import { getRiseCard } from "@/services/rise-card/get-rise-card";
import { loadAlloFonts as loadShareFonts } from "../../_lib/fonts";
import { firstFrame } from "../../_lib/pet-sprite";
import {
  CARD_IMAGE,
  CardImage,
  resolveRiseCardArt,
} from "../../_lib/rise-card-images";
import { resolveShareLocale } from "../../_lib/share-card";

// Fonts, the photo re-encode and the render can take a while on a cold start;
// the default 10s limit made the stream kit preview fail intermittently.
export const maxDuration = 60;

/**
 * The RiseCard as a 1080×1350 PNG (feed and chat size). Accepts the name
 * with or without ".png"; pass `?locale=pt|en|es|pl`.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const locale = resolveShareLocale(request);
  const [bundle, fonts] = await Promise.all([
    getRiseCard(nameFromRiseCardSlug(name)),
    loadShareFonts(),
  ]);
  if (!bundle) return new Response("Not found", { status: 404 });
  const art = await resolveRiseCardArt(
    bundle.card,
    new URL(request.url).origin,
    ["card"],
  );

  // The pet in the corner, only if its owner lets it show on RiseCards.
  const pet = isRiselingsEnabled()
    ? await getEvolutionCard(prisma, bundle.card.name).catch(() => null)
    : null;
  const sprite = pet
    ? await firstFrame(
        petSprite({
          species: pet.species,
          stage: pet.stage,
          aura: pet.aura,
        }).key as StripKey,
        new URL(request.url).origin,
        192,
      )
    : null;

  return new ImageResponse(
    <CardImage
      data={bundle.card}
      locale={locale}
      art={art}
      petSprite={sprite}
    />,
    {
      ...CARD_IMAGE,
      fonts: fonts.length ? fonts : undefined,
      headers: {
        // s-maxage lets the Vercel CDN keep the image; max-age alone only reaches
        // browsers, so every crawler fetch rendered the PNG again.
        "Cache-Control":
          "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400",
      },
    },
  );
}
