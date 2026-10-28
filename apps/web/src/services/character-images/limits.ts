/** Upload rules shared by the server pipeline and the browser pre-check. */
export const CHARACTER_IMAGE_LIMITS = {
  maxBytes: 5 * 1024 * 1024,
  avatar: { minSide: 400, size: 512 },
  banner: { minWidth: 1000, width: 1500, height: 400 },
} as const;

export const CHARACTER_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type CharacterImageKind = "avatar" | "banner";
