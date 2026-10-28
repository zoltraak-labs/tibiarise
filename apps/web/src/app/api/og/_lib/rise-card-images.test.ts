import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import sharp from "sharp";
import type { RiseCardData } from "@/domains/rise-card";
import { resolveRiseCardArt } from "./rise-card-images";

const CARD: RiseCardData = {
  name: "Gui",
  vocation: "Master Sorcerer",
  vocationKey: "sorcerer",
  world: "Descubra",
  level: 1368,
  percentToNext: 7,
  tier: "veterano",
  stars: 3,
  avatarUrl: null,
  lastDayXp: 88_500_000,
  record: { xp: 407_550_000, day: "2026-07-04" },
  average30: 38_960_000,
  activeDays: 17,
  observedDays: 30,
  streak: 2,
  trackedDays: 307,
};

test("resolveRiseCardArt re-encodes a WebP photo to PNG for Satori", async () => {
  // Character photos are stored as WebP, which Satori cannot draw.
  const webp = await sharp({
    create: { width: 64, height: 64, channels: 3, background: "#4a7bd9" },
  })
    .webp()
    .toBuffer();
  const server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "image/webp" });
    response.end(webp);
  }).listen(0);
  try {
    const { port } = server.address() as { port: number };
    const art = await resolveRiseCardArt(
      { ...CARD, avatarUrl: "/api/character-image/photo" },
      `http://127.0.0.1:${port}`,
    );
    for (const uri of [art.card, art.square]) {
      assert.match(uri, /^data:image\/png;base64,/);
      const png = Buffer.from(uri.split(",")[1], "base64");
      const meta = await sharp(png).metadata();
      assert.equal(meta.format, "png");
    }
    const square = await sharp(
      Buffer.from(art.square.split(",")[1], "base64"),
    ).metadata();
    assert.deepEqual([square.width, square.height], [360, 360]);
  } finally {
    server.close();
  }
});

test("resolveRiseCardArt falls back to the vocation art", async () => {
  const none = await resolveRiseCardArt(CARD, "http://127.0.0.1:1");
  assert.match(none.card, /^data:image\/svg\+xml;base64,/);
  // An unreachable photo must not break the image.
  const unreachable = await resolveRiseCardArt(
    { ...CARD, avatarUrl: "/missing.webp" },
    "http://127.0.0.1:1",
  );
  assert.match(unreachable.square, /^data:image\/svg\+xml;base64,/);
});
