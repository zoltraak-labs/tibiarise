import type React from "react";

const PATHS = {
  check: "M20 6 9 17l-5-5",
  arrowUp: "M12 19V5 M5 12l7-7 7 7",
  trophy:
    "M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0V4z M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5 M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11",
  crown: "M3 18h18 M4 8l4.5 4L12 5l3.5 7L20 8l-1.6 8H5.6z",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
  clipboard:
    "M9 3h6v3H9z M15 4.5h2.5A1.5 1.5 0 0 1 19 6v13.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5V6a1.5 1.5 0 0 1 1.5-1.5H9",
  pencil: "M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z M14 6l3 3",
  broadcast:
    "M4.9 19.1C1 15.2 1 8.8 4.9 4.9 M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5 M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5 M19.1 4.9C23 8.8 23 15.1 19.1 19 M12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
  image:
    "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M21 15l-5-5L5 21 M9 7.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z",
  chevron: "M6 9l6 6 6-6",
  download: "M12 3v12 M7 10l5 5 5-5 M5 21h14",
  x: "M18 6 6 18 M6 6l12 12",
  minus: "M5 12h14",
  scan: "M3 7V5a2 2 0 0 1 2-2h2 M17 3h2a2 2 0 0 1 2 2v2 M21 17v2a2 2 0 0 1-2 2h-2 M7 21H5a2 2 0 0 1-2-2v-2 M7 12h10",
} as const;

export type IconName = keyof typeof PATHS;

export const Icon: React.FC<{
  name: IconName;
  size: number;
  color: string;
  stroke?: number;
  style?: React.CSSProperties;
}> = ({ name, size, color, stroke = 2, style }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={stroke}
    strokeLinecap="round"
    strokeLinejoin="round"
    style={style}
  >
    <path d={PATHS[name]} />
  </svg>
);
