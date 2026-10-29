import type React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { lerp, tween } from "../anim";

const TAIL = 10; // frames the outgoing scene lingers over the next one

const Shell: React.FC<{
  duration: number;
  push: number;
  exit: boolean;
  children: React.ReactNode;
}> = ({ duration, push, exit, children }) => {
  const f = useCurrentFrame();
  // A slow camera push-in across the whole scene.
  const zoom = 1 + push * tween(f, 0, duration + TAIL, 0, 1, (t) => t);
  // Exit: lift, shrink a touch, blur and fade while the next scene arrives.
  const out = exit ? tween(f, duration - 8, duration + TAIL, 0, 1) : 0;
  return (
    <AbsoluteFill
      style={{
        opacity: 1 - out,
        transform: `translateY(${lerp(out, 0, -36)}px) scale(${zoom * lerp(out, 1, 0.965)})`,
        filter: out > 0.01 ? `blur(${out * 12}px)` : undefined,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const Scene: React.FC<{
  from: number;
  to: number;
  push?: number;
  exit?: boolean;
  name: string;
  children: React.ReactNode;
}> = ({ from, to, push = 0.035, exit = true, name, children }) => (
  <Sequence
    from={from}
    durationInFrames={to - from + (exit ? TAIL : 0)}
    name={name}
  >
    <Shell duration={to - from} push={push} exit={exit}>
      {children}
    </Shell>
  </Sequence>
);
