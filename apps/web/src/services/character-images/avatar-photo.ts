import { characterImageUrl } from "./storage";

/**
 * Prisma relation select for a character's visible avatar photo. Use it as
 * `images: AVATAR_PHOTO_SELECT` inside a Character select or include, then
 * read the URL with `avatarPhotoUrl`.
 */
export const AVATAR_PHOTO_SELECT = {
  where: { kind: "avatar", status: "visible" },
  select: { id: true, url: true },
  take: 1,
} as const;

/** URL of the photo picked by AVATAR_PHOTO_SELECT, or null when there is none. */
export function avatarPhotoUrl(
  images: Array<{ id: string; url: string | null }> | undefined,
): string | null {
  const row = images?.[0];
  return row ? characterImageUrl(row) : null;
}

/** Swaps the `images` relation picked by AVATAR_PHOTO_SELECT for a `photoUrl`. */
export function withAvatarPhoto<
  T extends { images?: Array<{ id: string; url: string | null }> },
>({ images, ...rest }: T): Omit<T, "images"> & { photoUrl: string | null } {
  return { ...rest, photoUrl: avatarPhotoUrl(images) };
}
