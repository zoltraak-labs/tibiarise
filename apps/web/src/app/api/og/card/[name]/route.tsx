import { ImageResponse } from "next/og";
import { nameFromRiseCardSlug } from "@/domains/rise-card";
import { getRiseCard } from "@/services/rise-card/get-rise-card";
import {
  CARD_IMAGE,
  CardImage,
  resolveRiseCardArt,
} from "../../_lib/rise-card-images";
import { loadShareFonts, resolveShareLocale } from "../../_lib/share-card";

// Fonts, the photo re-encode and the render can take a while on a cold start;
// the default 10s limit made the stream kit preview fail intermittently.
export const maxDuration = 60;

/**
 * The RiseCard as a 1080×1350 PNG (feed and chat size). Accepts the name
 * with or without ".png"; pass `?locale=pt|en|es`.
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

  return new ImageResponse(
    <CardImage data={bundle.card} locale={locale} art={art} />,
    {
      ...CARD_IMAGE,
      fonts: fonts.length ? fonts : undefined,
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      },
    },
  );
}
