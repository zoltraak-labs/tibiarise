import type React from "react";
import { cn } from "../utils/cn";

export type FrameTier =
  | "none"
  | "novato"
  | "cacador"
  | "veterano"
  | "mestre"
  | "lendario";

interface FrameSpec {
  /** Ring width as a fraction of the frame size. */
  ring: number;
  gradient: string;
  /** Diamond gems on the ring, in the order left, right, top. */
  gems: 0 | 2 | 3;
  glow?: string;
  prisma?: boolean;
}

const FRAME_SPEC: Record<FrameTier, FrameSpec> = {
  none: { ring: 0.025, gradient: "var(--ink-4)", gems: 0 },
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
    glow: "0 0 24px rgba(91, 140, 245, 0.35)",
  },
  lendario: {
    ring: 0.065,
    gradient:
      "conic-gradient(from 210deg, #FF8A4C, #FFD25E, #3CCB7F, #8C8DFF, #FF6FB5, #FF8A4C)",
    gems: 3,
    glow: "0 0 32px rgba(255, 111, 181, 0.35), 0 0 48px rgba(140, 141, 255, 0.25)",
    prisma: true,
  },
};

/** Tiers from lowest to highest. */
export const FRAME_TIER_ORDER: readonly FrameTier[] = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];

/**
 * Highest tier in a list, for the frame rule "maior tier já conquistado em
 * qualquer conquista". Unknown values are ignored; an empty list is "none".
 */
export function getHighestTier(
  tiers: ReadonlyArray<string | null | undefined>,
): FrameTier {
  let best = 0;
  for (const tier of tiers) {
    const index = FRAME_TIER_ORDER.indexOf(tier as FrameTier);
    if (index > best) best = index;
  }
  return FRAME_TIER_ORDER[best];
}

/** Ring gradient of a tier, for previews such as tier legends. */
export function getFrameGradient(tier: FrameTier): string {
  return FRAME_SPEC[tier].gradient;
}

export interface ProfileFrameProps {
  tier: FrameTier;
  /** Design sizes: 32, 40, 44, 52, 56, 72, 88, 104, 112, 140, 168, 220. */
  size: number;
  /** Pill rendered over the bottom of the ring, e.g. the tier name. */
  tag?: string;
  /**
   * Accessible name for the whole frame (e.g. "Moldura Veterano · Sorcerer").
   * Without it the frame is decorative and the avatar speaks for itself.
   */
  label?: string;
  /**
   * Colour of the gap between ring and avatar. Defaults to the surface
   * token; pass "var(--paper-3)" when the frame sits on a soft block.
   */
  gapColor?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Ring around an avatar, styled by the highest achievement tier.
 * Layers from the outside in: gradient ring, a surface-coloured gap, then
 * the avatar passed as children. Higher tiers add diamond gems on the ring.
 */
export function ProfileFrame({
  tier,
  size,
  tag,
  label,
  gapColor = "var(--paper-2)",
  className,
  children,
}: ProfileFrameProps) {
  const spec = FRAME_SPEC[tier];
  const ringPx = Math.max(2, Math.round(size * spec.ring));
  const gapPx = Math.max(2, Math.round(size * 0.025));
  const gem = Math.max(8, Math.round(size * 0.09));
  const mid = size / 2 - gem / 2;
  const gems = [
    { left: -gem * 0.15, top: mid },
    { left: size - gem * 0.85, top: mid },
    { left: mid, top: -gem * 0.15 },
  ].slice(0, spec.gems);
  const tagFont = Math.max(9, Math.round(size * 0.07));
  const outerHeight = tag ? size + Math.round(tagFont * 0.9) : size;

  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: size, height: outerHeight }}
      data-tier={tier}
      {...(label ? { role: "img", "aria-label": label } : {})}
    >
      <div
        aria-hidden="true"
        className={cn(
          "absolute left-0 top-0 rounded-full",
          spec.prisma &&
            "motion-safe:animate-[tr-frame-spin_16s_linear_infinite]",
        )}
        style={{
          width: size,
          height: size,
          background: spec.gradient,
          boxShadow: spec.glow,
        }}
      />
      <div
        aria-hidden="true"
        className="absolute rounded-full"
        style={{
          background: gapColor,
          left: ringPx,
          top: ringPx,
          width: size - ringPx * 2,
          height: size - ringPx * 2,
        }}
      />
      <div
        className="absolute overflow-hidden rounded-full"
        style={{
          left: ringPx + gapPx,
          top: ringPx + gapPx,
          width: size - (ringPx + gapPx) * 2,
          height: size - (ringPx + gapPx) * 2,
        }}
      >
        {children}
      </div>

      {gems.map((position) => (
        <span
          key={`${position.left}-${position.top}`}
          aria-hidden="true"
          className="absolute rotate-45 rounded-[3px] border-2 border-solid"
          style={{
            borderColor: gapColor,
            width: gem,
            height: gem,
            left: position.left,
            top: position.top,
            background: spec.gradient,
          }}
        />
      ))}

      {tag && (
        <span
          aria-hidden={label ? true : undefined}
          className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-solid px-2.5 py-[3px] font-sans font-semibold uppercase tracking-[0.06em] text-[#1A1206]"
          style={{
            top: size - Math.round(tagFont * 1.4),
            fontSize: tagFont,
            background: spec.gradient,
            borderColor: gapColor,
          }}
        >
          {tag}
        </span>
      )}
    </div>
  );
}
