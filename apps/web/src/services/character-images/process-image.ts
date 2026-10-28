import sharp, { type Metadata } from "sharp";

export const CHARACTER_IMAGE_LIMITS = {
  maxBytes: 5 * 1024 * 1024,
  avatar: { minSide: 400, size: 512 },
  banner: { minWidth: 1000, width: 1500, height: 400 },
} as const;

export type CharacterImageKind = "avatar" | "banner";

export class CharacterImageError extends Error {
  constructor(
    readonly code: "unsupportedFormat" | "tooLarge" | "tooSmall" | "unreadable",
  ) {
    super(code);
  }
}

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);

/**
 * Validates an uploaded image and converts it to WebP. Avatars are cropped to
 * a centred square; banners are cropped to the 1500×400 strip.
 */
export async function processCharacterImage(
  input: Buffer,
  kind: CharacterImageKind,
): Promise<{ data: Buffer; width: number; height: number }> {
  if (input.byteLength > CHARACTER_IMAGE_LIMITS.maxBytes) {
    throw new CharacterImageError("tooLarge");
  }

  let meta: Metadata;
  try {
    meta = await sharp(input).metadata();
  } catch {
    throw new CharacterImageError("unreadable");
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) {
    throw new CharacterImageError("unsupportedFormat");
  }
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;

  if (kind === "avatar") {
    if (Math.min(width, height) < CHARACTER_IMAGE_LIMITS.avatar.minSide) {
      throw new CharacterImageError("tooSmall");
    }
    const size = CHARACTER_IMAGE_LIMITS.avatar.size;
    const data = await sharp(input)
      .rotate()
      .resize(size, size, { fit: "cover", position: "centre" })
      .webp({ quality: 82 })
      .toBuffer();
    return { data, width: size, height: size };
  }

  if (width < CHARACTER_IMAGE_LIMITS.banner.minWidth) {
    throw new CharacterImageError("tooSmall");
  }
  const { width: bw, height: bh } = CHARACTER_IMAGE_LIMITS.banner;
  const data = await sharp(input)
    .rotate()
    .resize(bw, bh, { fit: "cover", position: "centre" })
    .webp({ quality: 82 })
    .toBuffer();
  return { data, width: bw, height: bh };
}
