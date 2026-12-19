import { STRIPS, type StripKey } from "@/lib/riselings/strips.generated";
import { firstFrame } from "../../_lib/pet-sprite";

const SIZE = 5;

/**
 * First frame of a Riseling strip as a still PNG, for places that cannot play
 * a strip (the weekly recap e-mail). Only the public sprite art: nothing about
 * any account.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  if (!Object.hasOwn(STRIPS, key)) {
    return new Response("Not found", { status: 404 });
  }
  const uri = await firstFrame(
    key as StripKey,
    new URL(request.url).origin,
    SIZE * 32,
  );
  if (!uri) return new Response("Not found", { status: 404 });
  const png = Buffer.from(uri.slice(uri.indexOf(",") + 1), "base64");
  return new Response(png, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400, s-maxage=604800, immutable",
    },
  });
}
