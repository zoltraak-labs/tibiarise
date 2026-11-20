import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createR2Store,
  getCharacterImageStore,
  isBlobKey,
  r2ConfigFrom,
  r2ObjectKey,
} from "./storage";

const R2_ENV = {
  R2_ACCOUNT_ID: "acct",
  R2_ACCESS_KEY_ID: "key",
  R2_SECRET_ACCESS_KEY: "secret",
  R2_BUCKET: "images",
  R2_PUBLIC_URL: "https://images.example.com/",
};

describe("character image storage", () => {
  it("needs every R2 variable", () => {
    assert.equal(r2ConfigFrom({ ...R2_ENV, R2_BUCKET: "" }), null);
    assert.equal(r2ConfigFrom(R2_ENV)?.publicUrl, "https://images.example.com");
  });

  it("prefers R2, falls back to Blob, then to Postgres", () => {
    assert.ok(getCharacterImageStore(R2_ENV));
    assert.ok(getCharacterImageStore({ BLOB_READ_WRITE_TOKEN: "t" }));
    assert.equal(getCharacterImageStore({}), null);
  });

  it("tells Blob URLs from R2 keys", () => {
    assert.equal(
      isBlobKey("https://x.public.blob.vercel-storage.com/a.webp"),
      true,
    );
    assert.equal(isBlobKey(r2ObjectKey("c1", "avatar", "u1")), false);
    assert.equal(
      r2ObjectKey("c1", "banner", "u1"),
      "character-images/c1/banner-u1.webp",
    );
  });

  it("uploads a signed PUT and returns the public URL", async () => {
    const config = r2ConfigFrom(R2_ENV);
    assert.ok(config);
    const requests: Request[] = [];
    const store = createR2Store(config, (async (request: Request) => {
      requests.push(request);
      return new Response(null, { status: 200 });
    }) as typeof fetch);

    const stored = await store.put({
      characterId: "c1",
      kind: "avatar",
      data: Buffer.from("img"),
      contentType: "image/webp",
    });

    assert.equal(requests.length, 1);
    const [request] = requests;
    assert.equal(request.method, "PUT");
    assert.match(
      request.url,
      /^https:\/\/acct\.r2\.cloudflarestorage\.com\/images\/character-images\/c1\/avatar-/,
    );
    assert.match(request.headers.get("authorization") ?? "", /^AWS4-HMAC/);
    assert.equal(stored.url, `https://images.example.com/${stored.key}`);
  });

  it("treats a missing object as deleted and fails on other errors", async () => {
    const config = r2ConfigFrom(R2_ENV);
    assert.ok(config);
    const respond = (status: number) =>
      createR2Store(
        config,
        (async () => new Response(null, { status })) as unknown as typeof fetch,
      );

    await respond(404).delete("character-images/c1/avatar-u1.webp");
    await assert.rejects(
      respond(500).delete("character-images/c1/avatar-u1.webp"),
    );
  });
});
