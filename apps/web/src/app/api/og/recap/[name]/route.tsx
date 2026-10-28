import { ImageResponse } from "next/og";
import { nameFromRiseCardSlug } from "@/domains/rise-card";
import { getRiseCard } from "@/services/rise-card/get-rise-card";
import {
  RECAP_IMAGE,
  RecapImage,
  resolveRiseCardArt,
} from "../../_lib/rise-card-images";
import { loadShareFonts, resolveShareLocale } from "../../_lib/share-card";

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
    />,
    {
      ...RECAP_IMAGE,
      fonts: fonts.length ? fonts : undefined,
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      },
    },
  );
}
