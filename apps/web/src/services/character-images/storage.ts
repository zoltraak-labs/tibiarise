import { del, put } from "@vercel/blob";

/**
 * Where character photos and banners live. One small interface so the
 * backend can change (Vercel Blob today, Cloudflare R2 later) without
 * touching the upload, removal or display code.
 */
export interface CharacterImageStore {
  /** Stores the file and returns its public URL and the key to delete it. */
  put(input: {
    characterId: string;
    kind: "avatar" | "banner";
    data: Buffer;
    contentType: string;
  }): Promise<{ url: string; key: string }>;
  /** Deletes a stored file. Missing files are not an error. */
  delete(key: string): Promise<void>;
}

// Each upload gets a new random name, so a replaced image never reuses an old
// URL. The cache is still kept short: deleting a hidden image's file must make
// it disappear, and browsers and shared caches would otherwise keep serving it
// for as long as this says.
const ONE_DAY = 60 * 60 * 24;

const vercelBlobStore: CharacterImageStore = {
  async put({ characterId, kind, data, contentType }) {
    const blob = await put(
      `character-images/${characterId}/${kind}.webp`,
      data,
      {
        access: "public",
        addRandomSuffix: true,
        contentType,
        cacheControlMaxAge: ONE_DAY,
      },
    );
    // Blob deletes by URL, so the URL doubles as the key.
    return { url: blob.url, key: blob.url };
  },
  async delete(key) {
    await del(key);
  },
};

/**
 * The configured store, or null when none is set up (local dev without a
 * token). Callers then keep the bytes in Postgres, as before.
 */
export function getCharacterImageStore(): CharacterImageStore | null {
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) {
    return vercelBlobStore;
  }
  return null;
}

/** Public URL for a stored image row, whichever backend holds it. */
/**
 * Cache tag for lists that show character photos (rankings, home). The image
 * route revalidates it so a new or removed photo shows up right away.
 */
export const CHARACTER_IMAGES_TAG = "character-images";

export function characterImageUrl(row: {
  id: string;
  url: string | null;
}): string {
  return row.url ?? `/api/character-image/${row.id}`;
}
