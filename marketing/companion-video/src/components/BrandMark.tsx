import type React from "react";

/**
 * The TibiaRise mark (viewBox 0 0 36 36). With the defaults it renders the
 * canonical SVG exactly; `draw` (0–1) strokes the R on and `spark` (0–1) pops
 * the spark in, for the intro.
 */
export const BrandMark: React.FC<{
  size: number;
  draw?: number;
  spark?: number;
  style?: React.CSSProperties;
}> = ({ size, draw = 1, spark = 1, style }) => {
  const drawing = draw < 1;
  const bowl = Math.min(1, draw / 0.7);
  const leg = Math.max(0, (draw - 0.6) / 0.4);
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" style={style}>
      <rect width="36" height="36" rx="11" fill="#8C8DFF" />
      <g transform="translate(7 7) scale(0.9167)">
        {drawing ? (
          <>
            <path
              d="M6.5 20.5V4.5h5.8a4 4 0 0 1 0 8H6.5"
              fill="none"
              stroke="#0D0E10"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - bowl}
              opacity={bowl > 0 ? 1 : 0}
            />
            <path
              d="M11.8 12.5l4.4 8"
              fill="none"
              stroke="#0D0E10"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - leg}
              opacity={leg > 0 ? 1 : 0}
            />
          </>
        ) : (
          <path
            d="M6.5 20.5V4.5h5.8a4 4 0 0 1 0 8H6.5 M11.8 12.5l4.4 8"
            fill="none"
            stroke="#0D0E10"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        <path
          d="M19.5 1.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"
          fill="#0D0E10"
          style={
            spark < 1
              ? {
                  transformBox: "fill-box",
                  transformOrigin: "center",
                  transform: `scale(${Math.max(0, spark)}) rotate(${(1 - spark) * 120}deg)`,
                }
              : undefined
          }
        />
      </g>
    </svg>
  );
};
