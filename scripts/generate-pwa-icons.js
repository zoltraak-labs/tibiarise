const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const outDir = path.join(__dirname, "../apps/web/public/icons");
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

function buildSvg(size, isMaskable = false) {
  // Safe padding for maskable is larger (glyph fits in 60% of size)
  // For standard icon, glyph fits in 68% of size
  const glyphRatio = isMaskable ? 0.58 : 0.68;
  const glyphSize = size * glyphRatio;
  const offset = (size - glyphSize) / 2;

  // Scale factor based on original 52x52 viewBox
  const scale = glyphSize / 52;
  const stroke1 = (1.5 * scale).toFixed(2);
  const stroke2 = (2.5 * scale).toFixed(2);
  const stroke3 = (1.0 * scale).toFixed(2);

  // Rounded rect for non-maskable icon (smooth squircle feel)
  const bgCornerRadius = isMaskable ? 0 : Math.round(size * 0.22);

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <defs>
        <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1f1b16"/>
          <stop offset="100%" stop-color="#13100c"/>
        </linearGradient>
        <radialGradient id="sageGlow" cx="50%" cy="35%" r="45%">
          <stop offset="0%" stop-color="#4a6741" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="#4a6741" stop-opacity="0"/>
        </radialGradient>
      </defs>

      <!-- Background -->
      <rect width="${size}" height="${size}" rx="${bgCornerRadius}" fill="url(#bgGrad)" />
      ${!isMaskable ? `<rect width="${size - 2}" height="${size - 2}" x="1" y="1" rx="${bgCornerRadius}" fill="none" stroke="rgba(240, 237, 232, 0.08)" stroke-width="1"/>` : ""}

      <!-- Ambient sage glow -->
      <circle cx="${size / 2}" cy="${size * 0.42}" r="${glyphSize * 0.6}" fill="url(#sageGlow)"/>

      <!-- Glyph centered -->
      <g transform="translate(${offset}, ${offset}) scale(${scale})">
        <!-- Stem -->
        <path d="M26 40 L26 12" stroke="#F0EDE8" stroke-width="1.6" stroke-linecap="round"/>
        <!-- Arrowhead (Sage) -->
        <path d="M17 20 L26 12 L35 20" stroke="#7AAD6E" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <!-- Tail feather / base mark -->
        <path d="M20 34 L26 40 L32 34" stroke="#F0EDE8" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.32"/>
      </g>
    </svg>
  `;
}

async function generate() {
  console.log("Generating PWA icons...");

  const iconConfigs = [
    { name: "icon-192x192.png", size: 192, maskable: false },
    { name: "icon-512x512.png", size: 512, maskable: false },
    { name: "icon-maskable-192x192.png", size: 192, maskable: true },
    { name: "icon-maskable-512x512.png", size: 512, maskable: true },
    { name: "apple-touch-icon.png", size: 180, maskable: false },
    { name: "favicon-32x32.png", size: 32, maskable: false },
    { name: "favicon-16x16.png", size: 16, maskable: false },
  ];

  for (const config of iconConfigs) {
    const svg = Buffer.from(buildSvg(config.size, config.maskable));
    const destPath = path.join(outDir, config.name);
    await sharp(svg).png().toFile(destPath);
    console.log(`✓ Generated ${config.name} (${config.size}x${config.size})`);
  }

  // Also create apple-touch-icon in public/ root if requested by older devices
  const appleTouchPath = path.join(
    __dirname,
    "../apps/web/public/apple-touch-icon.png",
  );
  fs.copyFileSync(path.join(outDir, "apple-touch-icon.png"), appleTouchPath);

  console.log("All PWA icons generated successfully!");
}

generate().catch((err) => {
  console.error("Error generating icons:", err);
  process.exit(1);
});
