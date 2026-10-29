import type React from "react";
import { random, useCurrentFrame } from "remotion";
import { C } from "../theme";

export const cardStyle = (glow = false): React.CSSProperties => ({
  position: "absolute",
  borderRadius: 20,
  border: "1px solid transparent",
  background: glow
    ? `linear-gradient(${C.surface}, ${C.surface}) padding-box, linear-gradient(150deg, rgba(140,141,255,0.6), rgba(140,141,255,0.08) 45%, rgba(255,255,255,0.07)) border-box`
    : `linear-gradient(${C.surface}, ${C.surface}) padding-box, linear-gradient(160deg, rgba(255,255,255,0.12), ${C.line} 40%) border-box`,
  boxShadow:
    "0 40px 90px -30px rgba(0,0,0,0.75), 0 0 0 1px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.04)",
  overflow: "hidden",
});

/** A rotating arc spinner. */
export const Spinner: React.FC<{ size: number; color?: string }> = ({
  size,
  color = C.brand,
}) => {
  const f = useCurrentFrame();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{ transform: `rotate(${f * 14}deg)` }}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        stroke={C.line}
        strokeWidth="3"
      />
      <path
        d="M12 3a9 9 0 0 1 9 9"
        fill="none"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
};

/** A macOS-free, Windows-style mouse pointer. */
export const Cursor: React.FC<{
  x: number;
  y: number;
  press: number;
  opacity: number;
}> = ({ x, y, press, opacity }) => (
  <svg
    width={44}
    height={44}
    viewBox="0 0 24 24"
    style={{
      position: "absolute",
      left: x - 6,
      top: y - 4,
      opacity,
      transform: `scale(${1 - press * 0.18})`,
      transformOrigin: "6px 4px",
      filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.55))",
    }}
  >
    <path
      d="M5 3l14 7.5-6.2 1.6L10 18.5z"
      fill={C.text}
      stroke={C.bg}
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
  </svg>
);

const TILE_COLORS = [
  "#1d2a1f",
  "#22301f",
  "#2a2b1c",
  "#1b2420",
  "#2c2618",
  "#202a26",
  "#262019",
];

/**
 * A low-contrast pixel mosaic that stands in for a frame of the game, so the
 * screenshot and the stream read as "game" without copying any game art.
 */
export const Mosaic: React.FC<{
  width: number;
  height: number;
  tile: number;
  seed: string;
}> = ({ width, height, tile, seed }) => {
  const cols = Math.ceil(width / tile);
  const rows = Math.ceil(height / tile);
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = random(`${seed}-${r}-${c}`);
      cells.push(
        <div
          key={`${r}-${c}`}
          style={{
            position: "absolute",
            left: c * tile,
            top: r * tile,
            width: tile,
            height: tile,
            background: TILE_COLORS[Math.floor(v * TILE_COLORS.length)],
          }}
        />,
      );
    }
  }
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        width,
        height,
        overflow: "hidden",
      }}
    >
      {cells}
    </div>
  );
};

/** A small rounded square holding an icon, used by event rows and chores. */
export const IconChip: React.FC<{
  size: number;
  bg: string;
  border?: string;
  children: React.ReactNode;
}> = ({ size, bg, border, children }) => (
  <div
    style={{
      width: size,
      height: size,
      flexShrink: 0,
      borderRadius: size * 0.3,
      background: bg,
      border: `1px solid ${border ?? "rgba(255,255,255,0.06)"}`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    {children}
  </div>
);
