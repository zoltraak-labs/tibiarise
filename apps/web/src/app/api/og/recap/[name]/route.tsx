import { petSprite } from "@tibiarise/shared";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { getRecapPet } from "@/domains/pet/evolution-card";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { nameFromRiseCardSlug } from "@/domains/rise-card";
import { prisma } from "@/lib/db";
import type { StripKey } from "@/lib/riselings/strips.generated";
import { getRiseCard } from "@/services/rise-card/get-rise-card";
import { loadAlloFonts as loadShareFonts } from "../../_lib/fonts";
import { firstFrame } from "../../_lib/pet-sprite";
import {
  RECAP_IMAGE,
  RecapImage,
  resolveRiseCardArt,
} from "../../_lib/rise-card-images";
import { resolveShareLocale, type ShareLocale } from "../../_lib/share-card";

/** The weekly recap as a 1080×1920 story. 404 until there is a week to show. */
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
  if (!bundle?.recap) return new Response("Not found", { status: 404 });
  const narration = await petNarration(
    bundle.card.name,
    bundle.recap.levelsGained,
    locale,
    new URL(request.url).origin,
  );
  const art = await resolveRiseCardArt(
    bundle.card,
    new URL(request.url).origin,
  );

  return new ImageResponse(
    <RecapImage
      data={bundle.card}
      recap={bundle.recap}
      locale={locale}
      art={art}
      narration={narration}
    />,
    {
      ...RECAP_IMAGE,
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

/** The pet's first-person-plural line, or null with Riselings off or no visible pet. */
async function petNarration(
  character: string,
  levels: number,
  locale: ShareLocale,
  origin: string,
) {
  if (!isRiselingsEnabled()) return null;
  const recap = await getRecapPet(prisma, character).catch(() => null);
  if (!recap) return null;
  const t = await getTranslations({ locale, namespace: "Riselings" });
  const { card } = recap;
  const name = card.name || t(`species.${card.species}.name`);
  const levelsGained = Math.max(0, levels);
  const text =
    levelsGained > 0 || recap.bosses > 0
      ? t("recap.narration", {
          levels: levelsGained,
          bosses: recap.bosses,
          sparks: recap.sparks,
        })
      : t("recap.narrationQuiet", { sparks: recap.sparks });
  const key = petSprite({
    species: card.species,
    stage: card.stage,
    aura: card.aura,
  }).key as StripKey;
  return {
    text,
    by: t("recap.by", { name, character }),
    sprite: await firstFrame(key, origin, 160),
  };
}
