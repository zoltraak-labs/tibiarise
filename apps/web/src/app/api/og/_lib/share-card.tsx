import type { ReactNode } from "react";
import type { BadgeTier } from "@/utils/calculate-badges";

/**
 * Building blocks for the 1200×630 share images (spec §6). Satori renders
 * only flexbox and inline styles, so these mirror the web components
 * (Logo, ProfileFrame, VocationAvatar) with plain divs and SVG.
 */

export type ShareLocale = "pt" | "en" | "es" | "pl";

const LOCALES: ShareLocale[] = ["pt", "en", "es", "pl"];
export const INTL: Record<ShareLocale, string> = {
  pt: "pt-BR",
  en: "en-US",
  es: "es-ES",
  pl: "pl-PL",
};

export const SHARE_WIDTH = 1200;
export const SHARE_HEIGHT = 630;

export const INK = "#F2F2EF";
export const MUTED = "#9A9DA5";
export const BG = "#0D0E10";
export const SURFACE = "#16171A";
export const GOLD = "#F6D365";
export const BRAND = "#8C8DFF";

export const DISPLAY = { fontFamily: "Fraunces" } as const;

/** `?locale=pt`, then the first supported Accept-Language, then English. */
export function resolveShareLocale(request: Request): ShareLocale {
  const query = new URL(request.url).searchParams.get("locale");
  if (query && LOCALES.includes(query as ShareLocale)) {
    return query as ShareLocale;
  }
  const header = request.headers.get("accept-language") ?? "";
  for (const part of header.split(",")) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (LOCALES.includes(code as ShareLocale)) return code as ShareLocale;
  }
  return "en";
}

export function shareNumber(value: number, locale: ShareLocale) {
  return new Intl.NumberFormat(INTL[locale]).format(value);
}

/** Levels read as names ("Rumo ao 1400"), so no grouping separator. */
export function shareLevel(value: number) {
  return String(Math.round(value));
}

/** 88,5 mi (pt) or 88.5 M (en/es); values under a million stay in full. */
export function shareCompact(value: number, locale: ShareLocale) {
  const units =
    locale === "pt"
      ? { mega: "mi", giga: "bi" }
      : locale === "pl"
        ? { mega: "mln", giga: "mld" }
        : { mega: "M", giga: "B" };
  const abs = Math.abs(value);
  const one = (n: number) =>
    new Intl.NumberFormat(INTL[locale], { maximumFractionDigits: 1 }).format(n);
  if (abs >= 1_000_000_000)
    return `${one(value / 1_000_000_000)} ${units.giga}`;
  if (abs >= 1_000_000) return `${one(value / 1_000_000)} ${units.mega}`;
  return shareNumber(value, locale);
}

/** 26 out 2026 (pt), 26 oct 2026 (es), Oct 26, 2026 (en). Year optional. */
export function shareDate(
  date: Date | string,
  locale: ShareLocale,
  withYear = true,
) {
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  };
  if (locale === "en") {
    return new Intl.DateTimeFormat(INTL.en, options).format(new Date(date));
  }
  return new Intl.DateTimeFormat(INTL[locale], options)
    .formatToParts(new Date(date))
    .filter((part) => part.type !== "literal")
    .map((part) => part.value.replace(/\.$/, ""))
    .join(" ");
}

type VocationColors = { fill: string; text: string; tint: string };

const VOCATIONS: Record<string, VocationColors & { paths: string[] }> = {
  knight: {
    fill: "#7FA7D9",
    text: "#A9C1E0",
    tint: "#1A2230",
    paths: [
      "M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z",
      "M12 8v8",
      "M9.5 10.5h5",
    ],
  },
  paladin: {
    fill: "#F2B544",
    text: "#F6D365",
    tint: "#2A2414",
    paths: ["M5 3c7 2.5 12.5 8 15 16", "M5 3l15 16", "M8 16L19 5", "M15 5h4v4"],
  },
  sorcerer: {
    fill: "#B57CFF",
    text: "#D2AEFF",
    tint: "#2A1A3A",
    paths: [
      "M7 21l7.5-11.5",
      "M15.5 10a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z",
      "M20 2.5v2",
      "M21 3.5h-2",
      "M5 7l.8 1.6L7.5 9.5l-1.7.8L5 12l-.8-1.7-1.7-.8 1.7-.9z",
    ],
  },
  druid: {
    fill: "#4FD18B",
    text: "#7FE3AC",
    tint: "#15291F",
    paths: [
      "M5 19c0-8 5-14 15-15-1 10-7 15-15 15z",
      "M5 19l8-8",
      "M10 14h3.5",
      "M12 12V8.5",
    ],
  },
  monk: {
    fill: "#FF8A4C",
    text: "#FFA676",
    tint: "#2E1D14",
    paths: [
      "M7 11V7.5a1.5 1.5 0 0 1 3 0V10",
      "M10 9.5V6.5a1.5 1.5 0 0 1 3 0V10",
      "M13 9.5V7a1.5 1.5 0 0 1 3 0v3",
      "M16 10a1.5 1.5 0 0 1 3 0v3a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6v-2a2 2 0 0 1 2-2h3",
    ],
  },
};

/** "Master Sorcerer" → "sorcerer"; null for no vocation or an unknown one. */
export function vocationKey(vocation?: string | null) {
  const value = vocation?.toLowerCase() ?? "";
  return Object.keys(VOCATIONS).find((key) => value.includes(key)) ?? null;
}

/** Dark-theme accent of a vocation; the brand indigo when unknown. */
export function vocationColors(vocation?: string | null): VocationColors {
  const key = vocationKey(vocation);
  if (!key) return { fill: BRAND, text: "#A9AAFF", tint: "#1E1F38" };
  const { fill, text, tint } = VOCATIONS[key];
  return { fill, text, tint };
}

/** `#B57CFF` → `rgba(181,124,255,a)`. */
export function alpha(hex: string, a: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

const FRAME: Record<
  BadgeTier,
  { ring: number; gradient: string; gems: 0 | 2 | 3; glow?: string }
> = {
  none: { ring: 0.025, gradient: "linear-gradient(#34363C, #34363C)", gems: 0 },
  novato: {
    ring: 0.035,
    gradient: "linear-gradient(135deg, #F0C29B, #B0703F 55%, #E3A877)",
    gems: 0,
  },
  cacador: {
    ring: 0.045,
    gradient:
      "linear-gradient(135deg, #FFFFFF, #A9B3C1 50%, #E6EAF0 75%, #7E8898)",
    gems: 0,
  },
  veterano: {
    ring: 0.055,
    gradient:
      "linear-gradient(135deg, #FFF0B0, #E0A42F 45%, #FFE07A 70%, #B97C16)",
    gems: 2,
  },
  mestre: {
    ring: 0.06,
    gradient:
      "linear-gradient(135deg, #D9F0FF, #5B8CF5 45%, #B7D7FF 70%, #3B5BD6)",
    gems: 3,
    glow: "0 0 24px rgba(91,140,245,0.35)",
  },
  lendario: {
    ring: 0.065,
    // Satori has no conic-gradient: the prism runs as a diagonal sweep.
    gradient:
      "linear-gradient(135deg, #FF8A4C, #FFD25E 25%, #3CCB7F 50%, #8C8DFF 75%, #FF6FB5)",
    gems: 3,
    glow: "0 0 32px rgba(255,111,181,0.35)",
  },
};

/**
 * ProfileFrame + VocationAvatar for Satori: gradient ring, a surface gap,
 * the vocation glyph on its tint (or the initial), gems from Veterano up
 * and an optional tier pill over the bottom of the ring.
 */
export function ShareFrame({
  tier,
  vocation,
  name,
  size,
  tag,
}: {
  tier: BadgeTier;
  vocation?: string | null;
  name: string;
  size: number;
  tag?: string;
}) {
  const spec = FRAME[tier];
  const ring = Math.max(2, Math.round(size * spec.ring));
  const gap = Math.max(2, Math.round(size * 0.025));
  const inner = size - (ring + gap) * 2;
  const gem = Math.max(8, Math.round(size * 0.09));
  const mid = size / 2 - gem / 2;
  const gems = [
    { left: -gem * 0.15, top: mid },
    { left: size - gem * 0.85, top: mid },
    { left: mid, top: -gem * 0.15 },
  ].slice(0, spec.gems);
  const key = vocationKey(vocation);
  const colors = vocationColors(vocation);
  const tagFont = Math.max(9, Math.round(size * 0.07));
  const height = tag ? size + Math.round(tagFont * 0.9) : size;

  return (
    <div
      style={{
        position: "relative",
        display: "flex",
        width: size,
        height,
        flexShrink: 0,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: size,
          height: size,
          borderRadius: 999,
          backgroundImage: spec.gradient,
          ...(spec.glow ? { boxShadow: spec.glow } : {}),
        }}
      />
      <div
        style={{
          position: "absolute",
          left: ring,
          top: ring,
          width: size - ring * 2,
          height: size - ring * 2,
          borderRadius: 999,
          background: SURFACE,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: ring + gap,
          top: ring + gap,
          width: inner,
          height: inner,
          borderRadius: 999,
          background: key ? colors.tint : "#2A2C31",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {key ? (
          <svg
            width={inner * 0.52}
            height={inner * 0.52}
            viewBox="0 0 24 24"
            fill="none"
            stroke={colors.text}
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {VOCATIONS[key].paths.map((d) => (
              <path key={d} d={d} />
            ))}
          </svg>
        ) : (
          <span
            style={{
              fontSize: inner * 0.4,
              fontWeight: 600,
              color: INK,
              letterSpacing: "-0.03em",
            }}
          >
            {name.trim().charAt(0).toUpperCase() || "?"}
          </span>
        )}
      </div>
      {gems.map((position) => (
        <div
          key={`${position.left}-${position.top}`}
          style={{
            position: "absolute",
            left: position.left,
            top: position.top,
            width: gem,
            height: gem,
            borderRadius: 3,
            border: `2px solid ${SURFACE}`,
            backgroundImage: spec.gradient,
            transform: "rotate(45deg)",
          }}
        />
      ))}
      {tag && (
        <div
          style={{
            position: "absolute",
            top: size - Math.round(tagFont * 1.4),
            left: 0,
            width: size,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <span
            style={{
              display: "flex",
              padding: "3px 12px",
              borderRadius: 999,
              border: `2px solid ${SURFACE}`,
              backgroundImage: spec.gradient,
              color: "#1A1206",
              fontSize: tagFont,
              fontWeight: 600,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            {tag}
          </span>
        </div>
      )}
    </div>
  );
}

const SPARK = "M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z";

export function Spark({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill={color}>
      <path d={SPARK} />
    </svg>
  );
}

/** The mark (44px square, R stroke and spark) and the Fraunces wordmark. */
export function ShareLogo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div
        style={{
          width: 44,
          height: 44,
          borderRadius: 13,
          background: BRAND,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width={26} height={26} viewBox="0 0 24 24">
          <path
            d="M6.5 20.5V4.5h5.8a4 4 0 0 1 0 8H6.5 M11.8 12.5l4.4 8"
            fill="none"
            stroke={BG}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19.5 1.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"
            fill={BG}
          />
        </svg>
      </div>
      <span
        style={{
          ...DISPLAY,
          fontWeight: 600,
          fontSize: 26,
          letterSpacing: "-0.02em",
        }}
      >
        TibiaRise
      </span>
    </div>
  );
}

/** Full-bleed card: dark bg, the two glows, the 32px map grid and content. */
export function ShareCanvas({
  glow,
  gridAt,
  gridAlpha,
  children,
}: {
  glow: string;
  gridAt: string;
  gridAlpha: number;
  children: ReactNode;
}) {
  const line = `rgba(255,255,255,${gridAlpha})`;
  return (
    <div
      style={{
        position: "relative",
        width: SHARE_WIDTH,
        height: SHARE_HEIGHT,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "56px 64px",
        backgroundColor: BG,
        backgroundImage: glow,
        color: INK,
        fontFamily: "Geist",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: SHARE_WIDTH,
          height: SHARE_HEIGHT,
          backgroundImage: `linear-gradient(${line} 1px, transparent 1px), linear-gradient(90deg, ${line} 1px, transparent 1px)`,
          backgroundSize: "32px 32px",
          maskImage: `radial-gradient(70% 100% at ${gridAt}, #000, transparent 75%)`,
        }}
      />
      {children}
    </div>
  );
}

type FontEntry = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 500 | 600;
  style: "normal";
};

/** Google Fonts serves TTF to clients that don't ask for woff2. */
async function googleFont(family: string): Promise<ArrayBuffer> {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${family}`,
  ).then((response) => response.text());
  const url = css.match(
    /src: url\((.+?)\) format\('(?:opentype|truetype)'\)/,
  )?.[1];
  if (!url) throw new Error(`font ${family}`);
  return fetch(url).then((response) => response.arrayBuffer());
}

let fontsPromise: Promise<FontEntry[]> | null = null;

/**
 * Fraunces (static instance at opsz 144 and SOFT 100, as the spec's
 * font-variation-settings) and Geist. Loaded once per server instance; on a
 * network failure the image falls back to the built-in font and the next
 * request tries again.
 */
export function loadShareFonts(): Promise<FontEntry[]> {
  if (!fontsPromise) {
    fontsPromise = Promise.all([
      googleFont("Fraunces:opsz,wght,SOFT@144,600,100"),
      googleFont("Fraunces:opsz,wght,SOFT@144,500,100"),
      googleFont("Geist:wght@400"),
      googleFont("Geist:wght@600"),
    ])
      .then(
        ([fraunces600, fraunces500, geist400, geist600]) =>
          [
            {
              name: "Fraunces",
              data: fraunces600,
              weight: 600,
              style: "normal",
            },
            {
              name: "Fraunces",
              data: fraunces500,
              weight: 500,
              style: "normal",
            },
            { name: "Geist", data: geist400, weight: 400, style: "normal" },
            { name: "Geist", data: geist600, weight: 600, style: "normal" },
          ] satisfies FontEntry[],
      )
      .catch(() => {
        fontsPromise = null;
        return [];
      });
  }
  return fontsPromise;
}
