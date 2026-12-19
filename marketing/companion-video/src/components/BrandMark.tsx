import type React from "react";

/**
 * The TibiaRise symbol: two squares on the ground and one stepped up.
 * Same drawing as packages/ui Logo (tone "dark") and apps/web/public/mark.svg.
 * `draw` (0–1) fades the base in; `spark` (0–1) fades the indigo step in.
 * The mark is never rotated.
 */
export const BrandMark: React.FC<{
  size: number;
  draw?: number;
  spark?: number;
  style?: React.CSSProperties;
}> = ({ size, draw = 1, spark = 1, style }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="1 1 14 14"
      style={style}
      aria-hidden="true"
    >
      <rect x="1" y="9" width="6" height="6" fill="#F2F2EF" opacity={draw} />
      <rect x="9" y="9" width="6" height="6" fill="#F2F2EF" opacity={draw} />
      <rect x="9" y="1" width="6" height="6" fill="#8C8DFF" opacity={spark} />
    </svg>
  );
};
