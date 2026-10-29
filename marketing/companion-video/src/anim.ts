import { Easing, interpolate, spring } from "remotion";
import { FPS } from "./theme";

export const SMOOTH = { damping: 200 };
export const SNAPPY = { damping: 17, stiffness: 150, mass: 0.7 };
export const BOUNCY = { damping: 11, stiffness: 130, mass: 0.8 };

type SpringCfg = { damping?: number; stiffness?: number; mass?: number };

/** Spring from 0 to 1 that starts at `delay` (scene-local frames). */
export const sp = (
  frame: number,
  delay = 0,
  config: SpringCfg = SNAPPY,
  durationInFrames?: number,
) => spring({ frame: frame - delay, fps: FPS, config, durationInFrames });

export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
export const out = Easing.bezier(0.16, 1, 0.3, 1);

/** Clamped tween from `from` to `to` between frames a and b. */
export const tween = (
  frame: number,
  a: number,
  b: number,
  from = 0,
  to = 1,
  easing: (t: number) => number = inOut,
) =>
  interpolate(frame, [a, b], [from, to], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });

export const lerp = (p: number, a: number, b: number) => a + (b - a) * p;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** A short 0 → 1 → 0 bump, handy for presses and pops. */
export const bump = (frame: number, at: number, len = 10) =>
  interpolate(frame, [at, at + len * 0.35, at + len], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
