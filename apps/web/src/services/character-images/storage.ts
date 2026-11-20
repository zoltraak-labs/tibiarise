import { randomUUID } from "node:crypto";
import { del, put } from "@vercel/blob";
import { AwsClient } from "aws4fetch";

/**
 * Where character photos and banners live. One small interface so the
 * backend can change without touching the upload, removal or display code.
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

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Public origin serving the bucket, e.g. https://images.tibiarise.app */
  publicUrl: string;
}

type Env = Record<string, string | undefined>;

export function r2ConfigFrom(env: Env): R2Config | null {
  const {
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET,
    R2_PUBLIC_URL,
  } = env;
  if (
    !R2_ACCOUNT_ID ||
    !R2_ACCESS_KEY_ID ||
    !R2_SECRET_ACCESS_KEY ||
    !R2_BUCKET ||
    !R2_PUBLIC_URL
  ) {
    return null;
  }
  return {
    accountId: R2_ACCOUNT_ID,
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    bucket: R2_BUCKET,
    publicUrl: R2_PUBLIC_URL.replace(/\/+$/, ""),
  };
}

/** Object key for a new upload. Random per upload, like the Blob store. */
export function r2ObjectKey(
  characterId: string,
  kind: "avatar" | "banner",
  id: string = randomUUID(),
): string {
  return `character-images/${characterId}/${kind}-${id}.webp`;
}

/** Keys from the Blob era are full URLs; R2 keys are bucket paths. */
export function isBlobKey(key: string): boolean {
  return /^https?:\/\//.test(key);
}

export function createR2Store(
  config: R2Config,
  fetchImpl: typeof fetch = fetch,
): CharacterImageStore {
  const client = new AwsClient({
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    service: "s3",
    region: "auto",
  });
  const endpoint = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
  const objectUrl = (key: string) =>
    `${endpoint}/${key.split("/").map(encodeURIComponent).join("/")}`;

  return {
    async put({ characterId, kind, data, contentType }) {
      const key = r2ObjectKey(characterId, kind);
      const request = await client.sign(objectUrl(key), {
        method: "PUT",
        body: new Uint8Array(data),
        headers: {
          "content-type": contentType,
          "cache-control": `public, max-age=${ONE_DAY}`,
        },
      });
      const response = await fetchImpl(request);
      if (!response.ok) {
        throw new Error(`R2 upload failed: ${response.status}`);
      }
      return { url: `${config.publicUrl}/${key}`, key };
    },
    async delete(key) {
      const request = await client.sign(objectUrl(key), { method: "DELETE" });
      const response = await fetchImpl(request);
      // S3 answers 204 for a missing object too; 404 is still fine.
      if (!response.ok && response.status !== 404) {
        throw new Error(`R2 delete failed: ${response.status}`);
      }
    },
  };
}

/**
 * New uploads go to R2. Files uploaded before the move keep a Blob URL as
 * their key, so deletes route by key until the migration script has moved
 * them all.
 */
function routedStore(r2: CharacterImageStore): CharacterImageStore {
  return {
    put: (input) => r2.put(input),
    delete: (key) =>
      isBlobKey(key) ? vercelBlobStore.delete(key) : r2.delete(key),
  };
}

/**
 * The configured store, or null when none is set up (local dev without
 * credentials). Callers then keep the bytes in Postgres, as before.
 */
export function getCharacterImageStore(
  env: Env = process.env,
): CharacterImageStore | null {
  const r2 = r2ConfigFrom(env);
  if (r2) return routedStore(createR2Store(r2));
  if (env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID) {
    return vercelBlobStore;
  }
  return null;
}

/** Public URL for a stored image row, whichever backend holds it. */
export function characterImageUrl(row: {
  id: string;
  url: string | null;
}): string {
  return row.url ?? `/api/character-image/${row.id}`;
}
