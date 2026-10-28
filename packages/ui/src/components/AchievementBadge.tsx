import { useId } from "react";
import { cn } from "../utils/cn";

export type AchievementTier =
  | "none"
  | "novato"
  | "cacador"
  | "veterano"
  | "mestre"
  | "lendario";

interface Material {
  /** Five gradient stops from top-left to bottom-right. */
  stops: [string, string, string, string, string];
  inner: string;
  glyph: string;
  /** Number of tier pips under the medallion. */
  pips: number;
}

const ld = (light: string, dark: string) => `light-dark(${light}, ${dark})`;

const MATERIAL: Record<AchievementTier, Material> = {
  none: {
    stops: [
      ld("#E4E4DF", "#3A3C42"),
      ld("#DADAD4", "#33353B"),
      ld("#CFCFC8", "#2B2D32"),
      ld("#C6C6BF", "#26282C"),
      ld("#D6D6D0", "#303237"),
    ],
    inner: ld("#F4F4F1", "#1A1B1E"),
    glyph: ld("#9A9DA5", "#6B6E76"),
    pips: 0,
  },
  novato: {
    stops: ["#F0C29B", "#D99766", "#B0703F", "#8E552E", "#C98B5B"],
    inner: "#4E2D1A",
    glyph: "#FCE3CC",
    pips: 1,
  },
  cacador: {
    stops: ["#FFFFFF", "#DDE2EA", "#A9B3C1", "#7E8898", "#C9D0DA"],
    inner: "#3C434E",
    glyph: "#F4F7FB",
    pips: 2,
  },
  veterano: {
    stops: ["#FFF0B0", "#FFD25E", "#E0A42F", "#B97C16", "#F6CC5A"],
    inner: "#5E3E0A",
    glyph: "#FFF1BF",
    pips: 3,
  },
  mestre: {
    stops: ["#D9F0FF", "#8FC8FF", "#5B8CF5", "#3B5BD6", "#9FB9FF"],
    inner: "#1B2F6E",
    glyph: "#E4F2FF",
    pips: 4,
  },
  lendario: {
    stops: ["#FF8A4C", "#FFD25E", "#3CCB7F", "#8C8DFF", "#FF6FB5"],
    inner: "#24163A",
    glyph: "#FFFFFF",
    pips: 0,
  },
};

const STOP_OFFSETS = [0, 0.3, 0.55, 0.8, 1];
const SPARKS = [
  "M88 8l1.6 4.4L94 14l-4.4 1.6L88 20l-1.6-4.4L82 14l4.4-1.6z",
  "M12 84l1.2 3.3 3.3 1.2-3.3 1.2L12 93l-1.2-3.3-3.3-1.2 3.3-1.2z",
];

/**
 * Stroke glyphs of the eight achievements (24×24 box, spec §2.4). The app's
 * BadgeId spellings are included as aliases.
 */
const PRESENCA = [
  "M12 2.5c.8 3.2 4.8 5 4.8 10a4.8 4.8 0 0 1-9.6 0c0-2.3 1.2-3.8 2.4-4.8 0 2.2 1.1 3.3 2.4 3.3 0-3.1-.9-5.6 0-8.5z",
];
const CONTA = [
  "M5 7c0-1.4 3.1-2.5 7-2.5s7 1.1 7 2.5-3.1 2.5-7 2.5S5 8.4 5 7z",
  "M5 7v5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V7",
  "M5 12v5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-5",
];
const ASCENSAO = ["M2.5 20l6.5-9 4 5.5 2.5-3.5 6 7z", "M13 9V3.5l4 1.8-4 1.8"];
const PREDADOR = [
  "M6 3.5c3 4 3.5 10 1 17",
  "M11.5 3c3 4.5 3.2 11 .6 18",
  "M17 4c2.8 4 3 9.5 1 15.5",
];
const INTERVALO = [
  "M8 8.5c-2 0-3.5 1.6-3.5 3.5s1.5 3.5 3.5 3.5c3.5 0 4.5-7 8-7 2 0 3.5 1.6 3.5 3.5s-1.5 3.5-3.5 3.5c-3.5 0-4.5-7-8-7z",
];
const ELITE = ["M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z"];
const OURO = [
  "M6 4h12l3.5 5L12 20.5 2.5 9z",
  "M2.5 9h19",
  "M9 4l-1.5 5L12 20.5 16.5 9 15 4",
];
const GRUPO = [
  "M12 10.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  "M5.5 12a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z",
  "M18.5 12a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z",
  "M6.5 20a5.5 5.5 0 0 1 11 0",
  "M1.8 18.5a3.8 3.8 0 0 1 4.6-3.6",
  "M22.2 18.5a3.8 3.8 0 0 0-4.6-3.6",
];

export const ACHIEVEMENT_GLYPHS = {
  presenca: PRESENCA,
  conta: CONTA,
  a_grande_conta: CONTA,
  ascensao: ASCENSAO,
  predador: PREDADOR,
  intervalo: INTERVALO,
  sem_intervalo: INTERVALO,
  elite: ELITE,
  ouro: OURO,
  cacador_de_ouro: OURO,
  grupo: GRUPO,
  forca_do_grupo: GRUPO,
} as const satisfies Record<string, readonly string[]>;

export type AchievementGlyphKey = keyof typeof ACHIEVEMENT_GLYPHS;

/** The eight achievements in display order (canonical keys). */
export const ACHIEVEMENT_KEYS = [
  "intervalo",
  "presenca",
  "ascensao",
  "conta",
  "predador",
  "elite",
  "ouro",
  "grupo",
] as const satisfies readonly AchievementGlyphKey[];

export interface AchievementBadgeProps {
  /**
   * Path `d` strings drawn in a 24×24 box, or the key of one of the eight
   * built-in glyphs (see ACHIEVEMENT_GLYPHS).
   */
  glyph: readonly string[] | AchievementGlyphKey;
  tier: AchievementTier;
  locked?: boolean;
  size?: number;
  label: string;
  className?: string;
}

/**
 * Hexagonal achievement medallion: a material ring, a soft highlight on the
 * top half, a dark centre with the glyph, and pips that count the tier.
 * Locked achievements are grey with a padlock; the legendary tier glows.
 */
export function AchievementBadge({
  glyph,
  tier,
  locked = false,
  size = 88,
  label,
  className,
}: AchievementBadgeProps) {
  const gradientId = `ab-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const paths: readonly string[] =
    typeof glyph === "string" ? ACHIEVEMENT_GLYPHS[glyph] : glyph;
  const effectiveTier: AchievementTier = locked ? "none" : tier;
  const material = MATERIAL[effectiveTier];
  const isLegendary = effectiveTier === "lendario";
  const isGrey = effectiveTier === "none";
  const height = Math.round(size * 1.1);
  const pipX = Array.from(
    { length: material.pips },
    (_, index) => 50 - (material.pips - 1) * 4.5 + index * 9,
  );

  return (
    <div
      role="img"
      aria-label={label}
      className={cn("relative inline-block shrink-0", className)}
      style={{ width: size, height }}
      data-tier={effectiveTier}
      data-locked={locked || undefined}
    >
      <svg
        viewBox="0 0 100 110"
        width={size}
        height={height}
        aria-hidden="true"
        focusable="false"
        className="block overflow-visible"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            {material.stops.map((color, index) => (
              <stop
                key={STOP_OFFSETS[index]}
                offset={STOP_OFFSETS[index]}
                style={{ stopColor: color }}
              />
            ))}
          </linearGradient>
        </defs>
        {isLegendary && (
          <polygon
            points="50,2 95,28 95,80 50,106 5,80 5,28"
            style={{ fill: material.stops[2], filter: "blur(8px)" }}
            opacity={0.35}
          />
        )}
        <polygon
          points="50,6 91,30 91,78 50,102 9,78 9,30"
          fill={`url(#${gradientId})`}
          stroke={`url(#${gradientId})`}
          strokeWidth={8}
          strokeLinejoin="round"
        />
        <polygon
          points="50,6 91,30 50,54 9,30"
          fill="#FFFFFF"
          opacity={isGrey ? 0.04 : 0.22}
        />
        <polygon
          points="50,19 79,36 79,72 50,89 21,72 21,36"
          strokeWidth={4}
          strokeLinejoin="round"
          style={{ fill: material.inner, stroke: material.inner }}
        />
        <g
          transform="translate(32 36) scale(1.5)"
          fill="none"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={isGrey ? 0.7 : 1}
          style={{ stroke: material.glyph }}
        >
          {paths.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        {pipX.length > 0 && (
          <g style={{ fill: material.glyph }}>
            {pipX.map((x) => (
              <circle key={x} cx={x} cy={96} r={2.6} />
            ))}
          </g>
        )}
        {isLegendary && (
          <g fill="#FFFFFF">
            {SPARKS.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        )}
        {locked && (
          <g transform="translate(40 86)">
            <rect
              x={0}
              y={6}
              width={20}
              height={16}
              rx={5}
              style={{ fill: ld("#B9BAB3", "#4A4D55") }}
            />
            <path
              d="M5 6.5V5a5 5 0 0 1 10 0v1.5"
              fill="none"
              strokeWidth={2.4}
              style={{ stroke: ld("#B9BAB3", "#4A4D55") }}
            />
            <circle cx={10} cy={14} r={2} style={{ fill: material.glyph }} />
          </g>
        )}
      </svg>
    </div>
  );
}
