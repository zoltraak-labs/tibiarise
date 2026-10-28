import type React from "react";
import { cn } from "../utils/cn";

export type VocationKey = "knight" | "paladin" | "sorcerer" | "druid" | "monk";

interface VocationSpec {
  fill: string;
  /** Text colour: [light theme, dark theme]. */
  text: [string, string];
  /** Tint background: [light theme, dark theme]. */
  tint: [string, string];
  paths: string[];
}

/** Glyph and accent colours for each vocation (spec §1.1). */
const VOCATION: Record<VocationKey, VocationSpec> = {
  knight: {
    fill: "#7FA7D9",
    text: ["#2F5585", "#A9C1E0"],
    tint: ["#E6EEF8", "#1A2230"],
    paths: [
      "M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z",
      "M12 8v8",
      "M9.5 10.5h5",
    ],
  },
  paladin: {
    fill: "#F2B544",
    text: ["#8A5A08", "#F6D365"],
    tint: ["#FBF1D6", "#2A2414"],
    paths: ["M5 3c7 2.5 12.5 8 15 16", "M5 3l15 16", "M8 16L19 5", "M15 5h4v4"],
  },
  sorcerer: {
    fill: "#B57CFF",
    text: ["#7E2FA3", "#D2AEFF"],
    tint: ["#F3E8FF", "#2A1A3A"],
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
    text: ["#167A43", "#7FE3AC"],
    tint: ["#E2F6EA", "#15291F"],
    paths: [
      "M5 19c0-8 5-14 15-15-1 10-7 15-15 15z",
      "M5 19l8-8",
      "M10 14h3.5",
      "M12 12V8.5",
    ],
  },
  monk: {
    fill: "#FF8A4C",
    text: ["#B94A14", "#FFA676"],
    tint: ["#FFEDE3", "#2E1D14"],
    paths: [
      "M7 11V7.5a1.5 1.5 0 0 1 3 0V10",
      "M10 9.5V6.5a1.5 1.5 0 0 1 3 0V10",
      "M13 9.5V7a1.5 1.5 0 0 1 3 0v3",
      "M16 10a1.5 1.5 0 0 1 3 0v3a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6v-2a2 2 0 0 1 2-2h3",
    ],
  },
};

/** Theme-aware colour: the global token when present, light-dark() otherwise. */
const pick = (token: string, [light, dark]: [string, string]) =>
  `var(${token}, light-dark(${light}, ${dark}))`;

/**
 * Raw vocation colours for places without CSS variables (next/og images,
 * canvas, charts). `text` and `tint` are [light, dark].
 */
export const VOCATION_COLORS: Record<
  VocationKey,
  { fill: string; text: [string, string]; tint: [string, string] }
> = {
  knight: {
    fill: VOCATION.knight.fill,
    text: VOCATION.knight.text,
    tint: VOCATION.knight.tint,
  },
  paladin: {
    fill: VOCATION.paladin.fill,
    text: VOCATION.paladin.text,
    tint: VOCATION.paladin.tint,
  },
  sorcerer: {
    fill: VOCATION.sorcerer.fill,
    text: VOCATION.sorcerer.text,
    tint: VOCATION.sorcerer.tint,
  },
  druid: {
    fill: VOCATION.druid.fill,
    text: VOCATION.druid.text,
    tint: VOCATION.druid.tint,
  },
  monk: {
    fill: VOCATION.monk.fill,
    text: VOCATION.monk.text,
    tint: VOCATION.monk.tint,
  },
};

/** Stroke paths of a vocation glyph, drawn in a 24×24 box. */
export function getVocationGlyph(vocation?: string | null): string[] | null {
  const key = getVocationKey(vocation);
  return key ? VOCATION[key].paths : null;
}

/** Maps a Tibia vocation name ("Elite Knight", "Elder Druid") to its key. */
export function getVocationKey(vocation?: string | null): VocationKey | null {
  if (!vocation) return null;
  const value = vocation.toLowerCase();
  const keys = Object.keys(VOCATION) as VocationKey[];
  return keys.find((key) => value.includes(key)) ?? null;
}

/** Accent colour of a vocation, for charts and chips. Null when unknown. */
export function getVocationFill(vocation?: string | null): string | null {
  const key = getVocationKey(vocation);
  return key ? VOCATION[key].fill : null;
}

/**
 * CSS variables that recolour a subtree with the vocation accent:
 * `--voc` (fill), `--voc-text` and `--voc-tint`, both theme-aware.
 * Returns an empty object when the vocation is unknown.
 */
export function vocationCssVars(
  vocation?: string | null,
): Record<string, string> {
  const key = getVocationKey(vocation);
  if (!key) return {};
  const spec = VOCATION[key];
  return {
    "--voc": `var(--voc-${key}, ${spec.fill})`,
    "--voc-text": pick(`--voc-${key}-text`, spec.text),
    "--voc-tint": pick(`--voc-${key}-tint`, spec.tint),
  };
}

export interface VocationAvatarProps {
  vocation?: string | null;
  /** Used for the initial when the vocation is unknown. */
  name?: string;
  /** Pixel size, or "fill" to take the size of a parent such as ProfileFrame. */
  size?: number | "fill";
  /** A custom photo replaces the vocation glyph. */
  photoUrl?: string | null;
  /**
   * Accessible name. Leave empty when the avatar sits next to the visible
   * name or inside a labelled link/frame (it is then decorative).
   */
  label?: string;
  className?: string;
}

export function VocationAvatar({
  vocation,
  name,
  size = 56,
  photoUrl,
  label,
  className,
}: VocationAvatarProps): React.ReactElement {
  const initial = name?.trim().charAt(0).toUpperCase() || "?";
  const a11y = label
    ? ({ role: "img", "aria-label": label } as const)
    : ({ "aria-hidden": true } as const);
  const key = getVocationKey(vocation);
  const fill = size === "fill";
  const px = fill ? 0 : size;
  const style = {
    ...vocationCssVars(vocation),
    ...(fill ? {} : { width: px, height: px }),
  } as React.CSSProperties;

  if (photoUrl) {
    return (
      // biome-ignore lint/performance/noImgElement: user photos come from a dynamic origin
      <img
        src={photoUrl}
        alt={label ?? ""}
        width={fill ? undefined : px}
        height={fill ? undefined : px}
        className={cn(
          "rounded-full object-cover",
          fill && "h-full w-full",
          className,
        )}
      />
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-full",
        fill && "h-full w-full",
        key ? "bg-[var(--voc-tint)]" : "bg-paper-4",
        className,
      )}
      style={style}
      {...a11y}
    >
      {key ? (
        <svg
          width={fill ? "52%" : px * 0.52}
          height={fill ? "52%" : px * 0.52}
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--voc-text)"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {VOCATION[key].paths.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
      ) : (
        <span
          className="font-sans font-semibold tracking-[-0.03em] text-ink"
          style={{ fontSize: fill ? "40%" : px * 0.4 }}
        >
          {initial}
        </span>
      )}
    </div>
  );
}
