import type React from "react";
import { cn } from "../utils/cn";

export type VocationKey = "knight" | "paladin" | "sorcerer" | "druid" | "monk";

/** Glyph and accent colour for each vocation (spec §1.1 fill values). */
const VOCATION: Record<VocationKey, { fill: string; paths: string[] }> = {
  knight: {
    fill: "#7FA7D9",
    paths: [
      "M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z",
      "M12 8v8",
      "M9.5 10.5h5",
    ],
  },
  paladin: {
    fill: "#F2B544",
    paths: ["M5 3c7 2.5 12.5 8 15 16", "M5 3l15 16", "M8 16L19 5", "M15 5h4v4"],
  },
  sorcerer: {
    fill: "#B57CFF",
    paths: [
      "M7 21l7.5-11.5",
      "M15.5 10a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z",
      "M20 2.5v2",
      "M21 3.5h-2",
    ],
  },
  druid: {
    fill: "#4FD18B",
    paths: [
      "M5 19c0-8 5-14 15-15-1 10-7 15-15 15z",
      "M5 19l8-8",
      "M10 14h3.5",
      "M12 12V8.5",
    ],
  },
  monk: {
    fill: "#FF8A4C",
    paths: [
      "M7 11V7.5a1.5 1.5 0 0 1 3 0V10",
      "M10 9.5V6.5a1.5 1.5 0 0 1 3 0V10",
      "M13 9.5V7a1.5 1.5 0 0 1 3 0v3",
      "M16 10a1.5 1.5 0 0 1 3 0v3a7 7 0 0 1-7 7h-1a6 6 0 0 1-6-6v-2a2 2 0 0 1 2-2h3",
    ],
  },
};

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

export interface VocationAvatarProps {
  vocation?: string | null;
  /** Used for the initial when the vocation is unknown. */
  name?: string;
  /** Pixel size, or "fill" to take the size of a parent such as ProfileFrame. */
  size?: number | "fill";
  /** A custom photo replaces the vocation glyph. */
  photoUrl?: string | null;
  className?: string;
}

export function VocationAvatar({
  vocation,
  name,
  size = 56,
  photoUrl,
  className,
}: VocationAvatarProps): React.ReactElement {
  const key = getVocationKey(vocation);
  const fill = size === "fill";
  const px = fill ? 0 : size;
  const style: React.CSSProperties = {
    ...(key ? ({ "--voc": VOCATION[key].fill } as React.CSSProperties) : {}),
    ...(fill ? {} : { width: px, height: px }),
  };

  if (photoUrl) {
    return (
      // biome-ignore lint/performance/noImgElement: user photos come from a dynamic origin
      <img
        src={photoUrl}
        alt=""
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
        key
          ? "bg-[color-mix(in_srgb,var(--voc)_16%,var(--paper-2))]"
          : "bg-paper-3",
        className,
      )}
      style={style}
    >
      {key ? (
        <svg
          width={fill ? "56%" : px * 0.56}
          height={fill ? "56%" : px * 0.56}
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--voc)"
          strokeWidth={1.8}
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
          className="font-display text-ink-3"
          style={{ fontSize: fill ? "40%" : px * 0.4 }}
        >
          {name?.charAt(0).toUpperCase() ?? "?"}
        </span>
      )}
    </div>
  );
}
