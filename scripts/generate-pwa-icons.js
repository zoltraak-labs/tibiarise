const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const outDir = path.join(__dirname, "../apps/web/public/icons");
const brandDir = path.join(__dirname, "../apps/web/public/brand");
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}
if (!fs.existsSync(brandDir)) {
  fs.mkdirSync(brandDir, { recursive: true });
}

const INK = "#15161A";
const PAPER = "#F2F2EF";
const INDIGO_LIGHT = "#4B4CD6";
const INDIGO_DARK = "#8C8DFF";

/** Same geometry as packages/ui Logo and apps/web/public/mark.svg. */
function squares({ base, step }) {
  return `
    <rect x="1" y="9" width="6" height="6" fill="${base}"/>
    <rect x="9" y="9" width="6" height="6" fill="${base}"/>
    <rect x="9" y="1" width="6" height="6" fill="${step}"/>
  `;
}

function wordmarkPaths() {
  const source = fs.readFileSync(
    path.join(__dirname, "../packages/ui/src/components/logo-paths.ts"),
    "utf8",
  );
  const start = source.indexOf("export const WORDMARK_PATHS");
  const end = source.indexOf("export const EDITORIAL_WORDMARK_PATHS");
  if (start < 0 || end < 0 || end <= start) {
    throw new Error("WORDMARK_PATHS not found in logo-paths.ts");
  }
  const block = source.slice(start, end);
  return [...block.matchAll(/"(M[^"]*)"/g)].map((match) => match[1]);
}

/**
 * App icon: tinta square, symbol in paper and light indigo.
 * `ratio` is the symbol size as a fraction of the tile (LogoIcon tile uses 56%).
 * Maskable icons keep the symbol inside the safe zone.
 */
function tileSvg(size, ratio) {
  const glyph = size * ratio;
  const offset = (size - glyph) / 2;
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <rect width="${size}" height="${size}" fill="${INK}"/>
      <svg x="${offset}" y="${offset}" width="${glyph}" height="${glyph}" viewBox="1 1 14 14">
        ${squares({ base: PAPER, step: INDIGO_DARK })}
      </svg>
    </svg>
  `;
}

/** Favicon at 16 px: the symbol alone, no background square. */
function favicon16Svg() {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="1 1 14 14">
      ${squares({ base: INK, step: INDIGO_LIGHT })}
    </svg>
  `;
}

function markSvg(base, step, size) {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="1 1 14 14">
      ${squares({ base, step })}
    </svg>
  `;
}

function lockupSvg(base, step) {
  const paths = wordmarkPaths()
    .map((d) => `<path d="${d}" fill="${base}"/>`)
    .join("");
  // 2× the 40 px email lockup, same box as packages/ui Logo.
  const height = 80;
  const width = Math.round((height * 71.42) / 16);
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 71.42 16">
      ${squares({ base, step })}
      ${paths}
    </svg>
  `;
}

async function writePng(svg, dest) {
  await sharp(Buffer.from(svg)).png().toFile(dest);
  console.log(`✓ ${path.relative(path.join(__dirname, ".."), dest)}`);
}

async function generate() {
  console.log("Generating brand icons...");

  const iconConfigs = [
    { name: "icon-192x192.png", size: 192, ratio: 0.56 },
    { name: "icon-512x512.png", size: 512, ratio: 0.56 },
    { name: "icon-maskable-192x192.png", size: 192, ratio: 0.4 },
    { name: "icon-maskable-512x512.png", size: 512, ratio: 0.4 },
    { name: "apple-touch-icon.png", size: 180, ratio: 0.56 },
    { name: "favicon-32x32.png", size: 32, ratio: 0.56 },
  ];

  for (const config of iconConfigs) {
    await writePng(
      tileSvg(config.size, config.ratio),
      path.join(outDir, config.name),
    );
  }

  await writePng(favicon16Svg(), path.join(outDir, "favicon-16x16.png"));

  const appleTouchPath = path.join(
    __dirname,
    "../apps/web/public/apple-touch-icon.png",
  );
  fs.copyFileSync(path.join(outDir, "apple-touch-icon.png"), appleTouchPath);
  console.log("✓ apps/web/public/apple-touch-icon.png");

  await writePng(
    markSvg(PAPER, INDIGO_DARK, 72),
    path.join(brandDir, "mark-paper.png"),
  );
  await writePng(
    markSvg(INK, INDIGO_LIGHT, 72),
    path.join(brandDir, "mark-ink.png"),
  );
  await writePng(
    lockupSvg(INK, INDIGO_LIGHT),
    path.join(brandDir, "lockup-ink.png"),
  );
  await writePng(
    lockupSvg(PAPER, INDIGO_DARK),
    path.join(brandDir, "lockup-paper.png"),
  );

  console.log("Brand icons generated.");
}

generate().catch((err) => {
  console.error("Error generating icons:", err);
  process.exit(1);
});
