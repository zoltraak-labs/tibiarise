import { ImageResponse } from "next/og";
import { nameFromRiseCardSlug } from "@/domains/rise-card";
import { getRiseCard } from "@/services/rise-card/get-rise-card";
import { CARD_IMAGE, CardImage } from "../../_lib/rise-card-images";
import { loadShareFonts, resolveShareLocale } from "../../_lib/share-card";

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

  return new ImageResponse(
    <CardImage
      data={bundle.card}
      locale={locale}
      origin={new URL(request.url).origin}
    />,
    {
      ...CARD_IMAGE,
      fonts: fonts.length ? fonts : undefined,
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      },
    },
  );
}
