import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { CharacterImageError, processCharacterImage } from "./process-image";

const png = (width: number, height: number) =>
  sharp({
    create: { width, height, channels: 3, background: "#8c8dff" },
  })
    .png()
    .toBuffer();

test("avatars are cropped to a 512 square WebP", async () => {
  const result = await processCharacterImage(await png(800, 600), "avatar");
  const meta = await sharp(result.data).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.width, 512);
  assert.equal(meta.height, 512);
});

test("banners are cropped to the 1500x400 strip", async () => {
  const result = await processCharacterImage(await png(1600, 900), "banner");
  const meta = await sharp(result.data).metadata();
  assert.equal(meta.width, 1500);
  assert.equal(meta.height, 400);
});

test("small avatars are rejected", async () => {
  await assert.rejects(
    processCharacterImage(await png(200, 200), "avatar"),
    (error: unknown) =>
      error instanceof CharacterImageError && error.code === "tooSmall",
  );
});

test("non-image bytes are rejected as unreadable", async () => {
  await assert.rejects(
    processCharacterImage(Buffer.from("not an image"), "avatar"),
    (error: unknown) =>
      error instanceof CharacterImageError && error.code === "unreadable",
  );
});
