import { useId } from "react";
import { cn } from "../utils/cn";

export type AchievementTier =
  | "none"
  | "novato"
  | "cacador"
  | "veterano"
  | "mestre"
  | "lendario";

const MATERIAL: Record<AchievementTier, { stops: string[]; glow?: string }> = {
  none: { stops: ["#CDD1D8", "#9AA0AB"] },
  novato: { stops: ["#F0C29B", "#B0703F", "#E3A877"] },
  cacador: { stops: ["#FFFFFF", "#A9B3C1", "#E6EAF0", "#7E8898"] },
  veterano: { stops: ["#FFF0B0", "#E0A42F", "#FFE07A", "#B97C16"] },
  mestre: { stops: ["#D9F0FF", "#5B8CF5", "#B7D7FF", "#3B5BD6"] },
  lendario: {
    stops: ["#FF8A4C", "#FFD25E", "#3CCB7F", "#8C8DFF", "#FF6FB5"],
    glow: "0 0 24px rgba(140, 141, 255, 0.5)",
  },
};

const TIER_DOTS: Record<AchievementTier, number> = {
  none: 0,
  novato: 1,
  cacador: 2,
  veterano: 3,
  mestre: 4,
  lendario: 4,
};

const HEX_OUTER = "50,6 90,28 90,72 50,94 10,72 10,28";
const HEX_INNER = "50,18 80,34 80,66 50,82 20,66 20,34";
const SPARK = "M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z";

export interface AchievementBadgeProps {
  /** Path `d` strings drawn in a 24×24 box. */
  glyph: string[];
  tier: AchievementTier;
  locked?: boolean;
  size?: number;
  label: string;
  className?: string;
}

/**
 * Hexagonal achievement medallion: a material ring, a soft highlight on the
 * top half, a dark centre with the glyph, and dots that count the tier.
 */
export function AchievementBadge({
  glyph,
  tier,
  locked = false,
  size = 88,
  label,
  className,
}: AchievementBadgeProps) {
  const uid = useId().replace(/:/g, "");
  const materialId = `${uid}-material`;
  const clipId = `${uid}-top`;
  const effectiveTier: AchievementTier = locked ? "none" : tier;
  const material = MATERIAL[effectiveTier];
  const dots = TIER_DOTS[effectiveTier];
  const isLegendary = effectiveTier === "lendario";

  return (
    <div
      className={cn(
        "inline-flex flex-col items-center gap-1.5 text-brand-text",
        className,
      )}
      data-tier={effectiveTier}
    >
      <div
        className="relative"
        style={{
          width: size,
          height: size,
          filter: material.glow ? `drop-shadow(${material.glow})` : undefined,
        }}
      >
        <svg
          viewBox="0 0 100 100"
          width={size}
          height={size}
          role="img"
          aria-label={label}
        >
          <defs>
            <linearGradient id={materialId} x1="0" y1="0" x2="1" y2="1">
              {material.stops.map((color, index) => (
                <stop
                  key={color}
                  offset={`${(index / (material.stops.length - 1)) * 100}%`}
                  stopColor={color}
                />
              ))}
            </linearGradient>
            <clipPath id={clipId}>
              <rect x="0" y="0" width="100" height="50" />
            </clipPath>
          </defs>
          <polygon
            points={HEX_OUTER}
            fill={`url(#${materialId})`}
            stroke={`url(#${materialId})`}
            strokeWidth={9}
            strokeLinejoin="round"
          />
          <polygon
            points={HEX_OUTER}
            fill="#FFFFFF"
            opacity={0.22}
            clipPath={`url(#${clipId})`}
          />
          <polygon
            points={HEX_INNER}
            fill="#16171A"
            stroke="#16171A"
            strokeWidth={4}
            strokeLinejoin="round"
          />
          <g
            transform="translate(26 26) scale(2)"
            fill="none"
            stroke={locked ? "#7E8594" : "currentColor"}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={locked ? 0.7 : 1}
          >
            {glyph.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
          {locked && (
            <g transform="translate(70 66) scale(1.1)" fill="#7E8594">
              <rect x="0" y="6" width="12" height="9" rx="2" />
              <path
                d="M3 6V4.5a3 3 0 0 1 6 0V6"
                fill="none"
                stroke="#7E8594"
                strokeWidth={1.8}
              />
            </g>
          )}
          {isLegendary && (
            <g fill="#FFD25E">
              <path transform="translate(8 8) scale(1.2)" d={SPARK} />
              <path transform="translate(80 74) scale(0.9)" d={SPARK} />
            </g>
          )}
        </svg>
      </div>

      <span className="flex gap-1" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              index < dots ? "bg-ink" : "bg-ink-4",
            )}
          />
        ))}
      </span>
    </div>
  );
}
