import type React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { C, DURATION, SCENES } from "../theme";

const KEYS = [
  0,
  SCENES.problem.from,
  SCENES.pairing.from,
  SCENES.loop.from,
  SCENES.clipboard.from,
  SCENES.outro.from,
  DURATION,
];

const move = (frame: number, values: number[]) =>
  interpolate(frame, KEYS, values, {
    easing: Easing.inOut(Easing.cubic),
    extrapolateRight: "clamp",
  });

/**
 * One continuous background for the whole film: two soft indigo glows that
 * drift between scenes like a slow camera, over a faint dot grid.
 */
export const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const ax = move(f, [960, 640, 1380, 960, 560, 960, 960]);
  const ay = move(f, [470, 300, 420, 360, 420, 400, 380]);
  const bx = move(f, [960, 1420, 420, 1500, 1460, 960, 960]);
  const by = move(f, [900, 860, 900, 960, 880, 980, 980]);
  const breathe = 1 + Math.sin(f / 38) * 0.04;
  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          backgroundImage:
            "radial-gradient(rgba(242,242,239,0.075) 1.2px, transparent 1.6px)",
          backgroundSize: "36px 36px",
          backgroundPosition: "18px 18px",
          maskImage:
            "radial-gradient(ellipse 70% 65% at 50% 45%, black 10%, transparent 75%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 70% 65% at 50% 45%, black 10%, transparent 75%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: ax - 700,
          top: ay - 520,
          width: 1400,
          height: 1040,
          borderRadius: "50%",
          background:
            "radial-gradient(closest-side, rgba(140,141,255,0.20), rgba(140,141,255,0.07) 50%, transparent)",
          transform: `scale(${breathe})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: bx - 600,
          top: by - 400,
          width: 1200,
          height: 800,
          borderRadius: "50%",
          background:
            "radial-gradient(closest-side, rgba(110,96,255,0.12), transparent)",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 85% 80% at 50% 50%, transparent 55%, rgba(5,5,7,0.65))",
        }}
      />
    </AbsoluteFill>
  );
};
