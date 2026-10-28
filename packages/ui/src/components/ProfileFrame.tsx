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
  gems: 0 | 2 | 3;
  glow?: string;
  prisma?: boolean;
}

const FRAME_SPEC: Record<FrameTier, FrameSpec> = {
  none: { ring: 0.025, gradient: "var(--ink-4)", gems: 0 },
  novato: {
    ring: 0.035,
    gradient: "linear-gradient(135deg, #F0C29B, #B0703F, #E3A877)",
    gems: 0,
  },
  cacador: {
    ring: 0.045,
    gradient: "linear-gradient(135deg, #FFFFFF, #A9B3C1, #E6EAF0, #7E8898)",
    gems: 0,
  },
  veterano: {
    ring: 0.055,
    gradient: "linear-gradient(135deg, #FFF0B0, #E0A42F, #FFE07A, #B97C16)",
    gems: 2,
  },
  mestre: {
    ring: 0.06,
    gradient: "linear-gradient(135deg, #D9F0FF, #5B8CF5, #B7D7FF, #3B5BD6)",
    gems: 3,
    glow: "0 0 24px rgba(91, 140, 245, 0.35)",
  },
  lendario: {
    ring: 0.065,
    gradient:
      "conic-gradient(from 0deg, #FF8A4C, #FFD25E, #3CCB7F, #8C8DFF, #FF6FB5, #FF8A4C)",
    gems: 3,
    glow: "0 0 24px rgba(140, 141, 255, 0.45), 0 0 48px rgba(255, 111, 181, 0.25)",
    prisma: true,
  },
};

const GAP = 0.015;

export interface ProfileFrameProps {
  tier: FrameTier;
  size: number;
  /** Pill rendered over the bottom of the ring, e.g. the tier name. */
  tag?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Ring around an avatar, styled by the highest achievement tier.
 * Layers from the outside in: gradient ring, a surface-coloured gap, then
 * the avatar passed as children.
 */
export function ProfileFrame({
  tier,
  size,
  tag,
  className,
  children,
}: ProfileFrameProps) {
  const spec = FRAME_SPEC[tier];
  const ringPx = size * spec.ring;
  const gapPx = size * GAP;
  const gemSize = Math.max(ringPx * 1.6, 6);

  const gems: { left: string; top: string }[] =
    spec.gems === 2
      ? [
          { left: "0%", top: "50%" },
          { left: "100%", top: "50%" },
        ]
      : spec.gems === 3
        ? [
            { left: "0%", top: "50%" },
            { left: "100%", top: "50%" },
            { left: "50%", top: "100%" },
          ]
        : [];

  return (
    <div
      className={cn("relative shrink-0 rounded-full", className)}
      style={{ width: size, height: size, boxShadow: spec.glow }}
      data-tier={tier}
    >
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-0 rounded-full",
          spec.prisma && "motion-safe:animate-[spin_16s_linear_infinite]",
        )}
        style={{ background: spec.gradient }}
      />
      <div
        className="absolute rounded-full bg-paper-2"
        style={{ inset: ringPx }}
      />
      <div
        className="absolute overflow-hidden rounded-full"
        style={{ inset: ringPx + gapPx }}
      >
        {children}
      </div>

      {gems.map((gem) => (
        <span
          key={`${gem.left}-${gem.top}`}
          aria-hidden="true"
          className="absolute rotate-45 border border-white/70 bg-white/80"
          style={{
            width: gemSize,
            height: gemSize,
            left: gem.left,
            top: gem.top,
            transform: "translate(-50%, -50%) rotate(45deg)",
          }}
        />
      ))}

      {tag && (
        <span
          className="absolute left-1/2 bottom-0 translate-y-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-paper"
          style={{ fontSize: Math.max(10, size * 0.09) }}
        >
          {tag}
        </span>
      )}
    </div>
  );
}
