import { STRIPS, type StripKey } from "@/lib/riselings/strips.generated";

/**
 * First frame of a Riseling strip as a pixel-exact PNG data URI, scaled to
 * `size` px per 32 px cell. A plain data URI because Satori cannot fetch
 * from the app's own origin in dev. Null when the strip cannot be loaded.
 */
export async function firstFrame(
  key: StripKey,
  origin: string,
  size: number,
): Promise<string | null> {
  try {
    const response = await fetch(`${origin}/riselings/${key}.png`, {
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return null;
    const { default: sharp } = await import("sharp");
    const source = Buffer.from(await response.arrayBuffer());
    const { frames, cellsWide, cellsHigh } = STRIPS[key];
    const meta = await sharp(source).metadata();
    const png = await sharp(source)
      .extract({
        left: 0,
        top: 0,
        width: Math.floor((meta.width ?? 0) / frames),
        height: meta.height ?? 0,
      })
      .resize({
        width: size * cellsWide,
        height: size * cellsHigh,
        kernel: "nearest",
      })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}
