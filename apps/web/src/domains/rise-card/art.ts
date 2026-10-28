import type { VocationKey } from "./index";

/**
 * Card art for characters without a photo: a starfield, light rays and a
 * glowing sigil in the vocation's color. Plain SVG, so the same art renders
 * in the browser and in the share images (resvg draws SVG data URIs).
 * Deterministic: the same vocation always gets the same picture.
 */

const HUES: Record<VocationKey | "none", { glow: string; deep: string }> = {
  knight: { glow: "#7FA7D9", deep: "#121b2b" },
  paladin: { glow: "#F2B544", deep: "#2a1d07" },
  sorcerer: { glow: "#B57CFF", deep: "#1d1033" },
  druid: { glow: "#4FD18B", deep: "#0b2418" },
  monk: { glow: "#FF8A4C", deep: "#2b1508" },
  none: { glow: "#8C8DFF", deep: "#151633" },
};

export function vocationGlow(key: VocationKey | null): string {
  return HUES[key ?? "none"].glow;
}

function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

const round = (value: number) => Math.round(value * 10) / 10;

function polygon(sides: number, radius: number, rotation = -Math.PI / 2) {
  return Array.from({ length: sides }, (_, index) => {
    const angle = rotation + (index / sides) * Math.PI * 2;
    return `${round(Math.cos(angle) * radius)},${round(Math.sin(angle) * radius)}`;
  }).join(" ");
}

function sigil(key: VocationKey | null, r: number): string {
  switch (key) {
    case "sorcerer":
      return [
        `<polygon points="${polygon(3, r)}"/>`,
        `<polygon points="${polygon(3, r, Math.PI / 2)}"/>`,
        `<circle r="${round(r * 0.5)}"/>`,
        `<polygon points="${polygon(6, r * 0.5, 0)}"/>`,
      ].join("");
    case "paladin": {
      const points = Array.from({ length: 16 }, (_, index) => {
        const angle = -Math.PI / 2 + (index * Math.PI) / 8;
        const radius = index % 2 ? r * 0.42 : r;
        return `${round(Math.cos(angle) * radius)},${round(Math.sin(angle) * radius)}`;
      }).join(" ");
      const tip = round(r * 0.9);
      return [
        `<polygon points="${points}"/>`,
        `<path d="M${-tip} ${tip}L${tip} ${-tip}M${tip} ${-tip}l${round(-r * 0.28)} ${round(r * 0.08)}M${tip} ${-tip}l${round(-r * 0.08)} ${round(r * 0.28)}"/>`,
      ].join("");
    }
    case "knight": {
      const p = (x: number, y: number) => `${round(x * r)} ${round(y * r)}`;
      return [
        `<path d="M${p(0, -1)}Q${p(0.9, -0.85)} ${p(0.85, -0.2)}Q${p(0.75, 0.6)} ${p(0, 1)}Q${p(-0.75, 0.6)} ${p(-0.85, -0.2)}Q${p(-0.9, -0.85)} ${p(0, -1)}Z"/>`,
        `<path d="M${p(0, -0.7)}L${p(0, 0.7)}M${p(-0.45, -0.2)}L${p(0.45, -0.2)}"/>`,
      ].join("");
    }
    case "druid":
      return [
        `<circle r="${round(r * 0.38)}"/>`,
        ...Array.from({ length: 6 }, (_, index) => {
          const angle = (index * Math.PI) / 3;
          return `<circle cx="${round(Math.cos(angle) * r * 0.38)}" cy="${round(Math.sin(angle) * r * 0.38)}" r="${round(r * 0.38)}"/>`;
        }),
        `<circle r="${round(r * 0.76)}" opacity="0.7"/>`,
      ].join("");
    case "monk": {
      const radius = r * 0.78;
      const start = -Math.PI * 0.35;
      const end = Math.PI * 1.45;
      const arc = `M${round(Math.cos(start) * radius)} ${round(Math.sin(start) * radius)}A${round(radius)} ${round(radius)} 0 1 1 ${round(Math.cos(end) * radius)} ${round(Math.sin(end) * radius)}`;
      return [
        `<path d="${arc}" stroke-width="7"/>`,
        ...Array.from(
          { length: 8 },
          (_, index) =>
            `<ellipse cx="0" cy="${round(-r * 0.3)}" rx="${round(r * 0.12)}" ry="${round(r * 0.3)}" transform="rotate(${index * 45})"/>`,
        ),
      ].join("");
    }
    default:
      return `<polygon points="${polygon(8, r)}"/><circle r="${round(r * 0.45)}"/>`;
  }
}

function sparkle(x: number, y: number, size: number, opacity: number) {
  const s = round(size);
  const q = round(size * 0.18);
  return `<path transform="translate(${round(x)} ${round(y)})" opacity="${round(opacity)}" d="M0 ${-s}Q${q} ${-q} ${s} 0Q${q} ${q} 0 ${s}Q${-q} ${q} ${-s} 0Q${-q} ${-q} 0 ${-s}Z"/>`;
}

export interface ArtOptions {
  width?: number;
  height?: number;
  /** Sigil center, as a fraction of the height. */
  centerY?: number;
  /** Sigil radius, as a fraction of the smaller side. */
  scale?: number;
  /** Darken the bottom so text panels read on top of it. */
  mist?: boolean;
}

export function riseCardArtSvg(
  key: VocationKey | null,
  options: ArtOptions = {},
): string {
  const width = options.width ?? 630;
  const height = options.height ?? 880;
  const cx = width / 2;
  const cy = height * (options.centerY ?? 0.38);
  const r = Math.min(width, height) * (options.scale ?? 0.3);
  const { glow, deep } = HUES[key ?? "none"];
  const next = random((key ?? "none").length * 977 + 13);
  const reach = Math.max(width, height) * 1.2;

  const rays = Array.from({ length: 18 }, (_, index) => {
    const angle = (index / 18) * Math.PI * 2 + next() * 0.2;
    const spread = 0.045;
    const a = `${round(cx + Math.cos(angle - spread) * reach)},${round(cy + Math.sin(angle - spread) * reach)}`;
    const b = `${round(cx + Math.cos(angle + spread) * reach)},${round(cy + Math.sin(angle + spread) * reach)}`;
    return `<polygon points="${round(cx)},${round(cy)} ${a} ${b}" fill="url(#ray)"/>`;
  }).join("");

  const stars = Array.from({ length: 160 }, () => {
    const x = next() * width;
    const y = next() * height;
    const size = 0.4 + next() * 1.4;
    return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(size)}" fill="#fff" opacity="${round(0.25 + next() * 0.6)}"/>`;
  }).join("");

  const sparkles = Array.from({ length: 12 }, () =>
    sparkle(
      next() * width,
      next() * height * 0.8,
      4 + next() * 9,
      0.6 + next() * 0.4,
    ),
  ).join("");

  const ticks = Array.from({ length: 48 }, (_, index) => {
    const angle = (index / 48) * Math.PI * 2;
    const inner = r * 1.02;
    const outer = inner + (index % 4 === 0 ? r * 0.1 : r * 0.05);
    return `M${round(Math.cos(angle) * inner)} ${round(Math.sin(angle) * inner)}L${round(Math.cos(angle) * outer)} ${round(Math.sin(angle) * outer)}`;
  }).join("");

  const mist =
    options.mist === false
      ? ""
      : `<rect width="${width}" height="${height}" fill="url(#mist)"/>`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    "<defs>",
    `<radialGradient id="bg" cx="${round(cx)}" cy="${round(cy)}" r="${round(Math.max(width, height) * 0.9)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${glow}"/><stop offset="0.28" stop-color="${deep}"/><stop offset="1" stop-color="#05060a"/></radialGradient>`,
    `<radialGradient id="ray" cx="${round(cx)}" cy="${round(cy)}" r="${round(reach)}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${glow}" stop-opacity="0.28"/><stop offset="0.6" stop-color="${glow}" stop-opacity="0"/></radialGradient>`,
    `<linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0.45" stop-color="#05060a" stop-opacity="0"/><stop offset="1" stop-color="#05060a" stop-opacity="0.85"/></linearGradient>`,
    `<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${round(r * 0.05)}" result="blur"/><feFlood flood-color="${glow}"/><feComposite in2="blur" operator="in"/><feMerge><feMergeNode/><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
    "</defs>",
    `<rect width="${width}" height="${height}" fill="url(#bg)"/>`,
    rays,
    stars,
    `<g fill="#fff">${sparkles}</g>`,
    `<g transform="translate(${round(cx)} ${round(cy)})" fill="none" stroke="#fff" stroke-opacity="0.92" stroke-width="${round(Math.max(1.5, r * 0.012))}" stroke-linecap="round" stroke-linejoin="round" filter="url(#glow)">`,
    `<circle r="${round(r * 1.18)}" opacity="0.55"/><circle r="${round(r * 1.02)}" opacity="0.9"/>`,
    `<path d="${ticks}"/>`,
    `<g stroke-width="${round(Math.max(2, r * 0.016))}">${sigil(key, r * 0.8)}</g>`,
    "</g>",
    mist,
    "</svg>",
  ].join("");
}

/** The art as a data URI, for an <img> in the page or in a share image. */
export function riseCardArtUri(
  key: VocationKey | null,
  options?: ArtOptions,
): string {
  const svg = riseCardArtSvg(key, options);
  const base64 =
    typeof Buffer !== "undefined"
      ? Buffer.from(svg, "utf8").toString("base64")
      : btoa(
          Array.from(new TextEncoder().encode(svg), (byte) =>
            String.fromCharCode(byte),
          ).join(""),
        );
  return `data:image/svg+xml;base64,${base64}`;
}
