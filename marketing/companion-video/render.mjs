// Renders both languages to apps/web/public/companion/.
//
//   node render.mjs            # pt + en videos and posters
//   node render.mjs pt         # one language
//   node render.mjs --stills   # only check frames, into ./out/stills
import { mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import {
  renderMedia,
  renderStill,
  selectComposition,
} from "@remotion/renderer";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const stillsOnly = args.includes("--stills");
const langs = args.filter((a) => a === "pt" || a === "en");
const targets = langs.length > 0 ? langs : ["pt", "en"];

const outDir = path.resolve(here, "../../apps/web/public/companion");
const stillsDir = path.resolve(here, "out/stills");

// Poster: scene 4 with the timeline and the stream alert both on screen.
// Keep in sync with POSTER_FRAME in src/theme.ts.
const POSTER_FRAME = 598 + 240;

// One frame per scene, plus a few in-between moments worth checking.
const CHECK_FRAMES = [
  110, 300, 340, 450, 560, 680, 760, 838, 1000, 1060, 1150, 1180, 1259,
];

const serveUrl = await bundle({
  entryPoint: path.resolve(here, "src/index.ts"),
  publicDir: path.resolve(here, "public"),
});

for (const lang of targets) {
  const inputProps = { lang };
  const composition = await selectComposition({
    serveUrl,
    id: `companion-${lang}`,
    inputProps,
  });

  if (stillsOnly) {
    mkdirSync(stillsDir, { recursive: true });
    for (const frame of CHECK_FRAMES) {
      const output = path.join(stillsDir, `${lang}-${frame}.jpg`);
      await renderStill({
        composition,
        serveUrl,
        frame,
        output,
        inputProps,
        imageFormat: "jpeg",
        jpegQuality: 85,
      });
      console.log(output);
    }
    continue;
  }

  mkdirSync(outDir, { recursive: true });
  const video = path.join(outDir, `companion-${lang}.mp4`);
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf: 28,
    x264Preset: "slow",
    pixelFormat: "yuv420p",
    audioCodec: "aac",
    audioBitrate: "128k",
    outputLocation: video,
    inputProps,
    onProgress: ({ progress }) => {
      process.stdout.write(`\r${lang}: ${Math.round(progress * 100)}%   `);
    },
  });
  process.stdout.write("\n");

  const poster = path.join(outDir, `companion-${lang}.jpg`);
  await renderStill({
    composition,
    serveUrl,
    frame: POSTER_FRAME,
    output: poster,
    inputProps,
    imageFormat: "jpeg",
    jpegQuality: 86,
  });

  for (const file of [video, poster]) {
    const mb = (statSync(file).size / 1024 / 1024).toFixed(2);
    console.log(`${path.relative(here, file)}  ${mb} MB`);
  }
}
