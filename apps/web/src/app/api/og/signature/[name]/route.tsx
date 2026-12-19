import { ImageResponse } from "next/og";
import { nameFromRiseCardSlug } from "@/domains/rise-card";
import { getRiseCard } from "@/services/rise-card/get-rise-card";
import { loadAlloFonts as loadShareFonts } from "../../_lib/fonts";
import {
  resolveRiseCardArt,
  SIGNATURE_IMAGE,
  SignatureImage,
} from "../../_lib/rise-card-images";
import { resolveShareLocale } from "../../_lib/share-card";

/**
 * The live signature: a PNG that redraws from the latest snapshot, for
 * forum signatures, bios and Discord. `?size=forum` gives the 468×60 strip;
 * the default is the 1200×300 banner. Forums want an image extension, so
 * the name may end in ".png".
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const locale = resolveShareLocale(request);
  const size =
    new URL(request.url).searchParams.get("size") === "forum"
      ? "forum"
      : "banner";
  const [bundle, fonts] = await Promise.all([
    getRiseCard(nameFromRiseCardSlug(name)),
    loadShareFonts(),
  ]);
  if (!bundle) return new Response("Not found", { status: 404 });
  const art = await resolveRiseCardArt(
    bundle.card,
    new URL(request.url).origin,
  );

  return new ImageResponse(
    <SignatureImage data={bundle.card} locale={locale} art={art} size={size} />,
    {
      ...SIGNATURE_IMAGE[size],
      fonts: fonts.length ? fonts : undefined,
      // Embedded in other sites, so let the CDN absorb the traffic. The data
      // only changes on a highscore refresh, about once an hour.
      headers: {
        "Cache-Control":
          "public, max-age=900, s-maxage=1800, stale-while-revalidate=3600",
      },
    },
  );
}
