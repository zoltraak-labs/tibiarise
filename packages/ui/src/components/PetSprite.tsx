import type React from "react";
import { cn } from "../utils/cn";

export type PetMotionPreference = "system" | "always" | "static";

export interface PetSpriteProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "children"> {
  /** URL of the horizontal strip of frames. */
  src: string;
  /** Frames in the strip. */
  frames: number;
  /** Milliseconds per frame. */
  tick: number;
  /** Frame size in 32 px grid cells, as in the strip manifest. */
  cellsWide?: number;
  cellsHigh?: number;
  /** Height of the window in px: 32, 64, 128 or 256. Width follows the frame. */
  size?: 32 | 64 | 128 | 256;
  /** Plays once and stops on the last frame. */
  once?: boolean;
  /** `static` and a reduced-motion system show one resting frame. */
  motion?: PetMotionPreference;
  /** Describes the pet when it is content. Empty when it is decoration. */
  alt?: string;
  /** Plays a given number of times faster, for sped-up previews. */
  speed?: number;
}

/**
 * A Riseling or the Faísca, drawn from an animation strip. Pixel art stays
 * pixelated and renders at whole multiples of 32 px so no pixel is distorted.
 */
export function PetSprite({
  src,
  frames,
  tick,
  cellsWide = 1,
  cellsHigh = 1,
  size = 128,
  once = false,
  motion = "system",
  alt = "",
  speed = 1,
  className,
  style,
  ...props
}: PetSpriteProps) {
  const height = size * cellsHigh;
  const width = size * cellsWide;
  const rest = once ? `${(-(frames - 1) / frames) * 100}%` : "0px";
  const steps = once ? Math.max(1, frames - 1) : frames;
  const duration = ((once ? steps : frames) * tick) / 1000 / speed;
  const decorative = alt === "";

  return (
    <span
      {...(decorative
        ? { "aria-hidden": true as const }
        : { role: "img" as const, "aria-label": alt })}
      className={cn("inline-block shrink-0 overflow-hidden", className)}
      style={{ width, height, ...style }}
      {...props}
    >
      {/* biome-ignore lint/performance/noImgElement: a strip is sliced by CSS, next/image would resize it */}
      <img
        src={src}
        alt=""
        draggable={false}
        className="rl-strip"
        data-motion={motion}
        data-once={once}
        style={
          {
            width: `${frames * 100}%`,
            height: "100%",
            animationDuration: `${duration}s`,
            animationTimingFunction: `steps(${steps})`,
            "--rl-rest": rest,
          } as React.CSSProperties
        }
      />
    </span>
  );
}
