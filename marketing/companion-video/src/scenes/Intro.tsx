import type React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { lerp, SMOOTH, sp, tween } from "../anim";
import { BrandMark } from "../components/BrandMark";
import { Words } from "../components/Words";
import type { Copy } from "../copy";
import { localBeat } from "../theme";

// 0–5 s. The music is silent until ~1.5 s: the mark draws itself in the
// quiet, then the headline lands on the first beats.
export const Intro: React.FC<{ copy: Copy }> = ({ copy }) => {
  const f = useCurrentFrame();
  const enter = sp(f, 2, { damping: 14, stiffness: 90, mass: 1 });
  const draw = tween(f, 12, 44);
  const spark = sp(f, 40, { damping: 8, stiffness: 170, mass: 0.6 });
  const lift = sp(f, localBeat("intro", 0) - 10, SMOOTH, 28);
  const ring = tween(f, 40, 80, 0, 1, (t) => 1 - (1 - t) ** 3);

  const markSize = 176;
  const scale = lerp(enter, 0.5, 1) * lerp(lift, 1, 0.7);
  const y = lerp(lift, 540, 318);

  return (
    <AbsoluteFill>
      {/* glow behind the mark */}
      <div
        style={{
          position: "absolute",
          left: 960 - 360,
          top: y - 360,
          width: 720,
          height: 720,
          borderRadius: "50%",
          background:
            "radial-gradient(closest-side, rgba(140,141,255,0.38), rgba(140,141,255,0.08) 60%, transparent)",
          opacity: enter * lerp(lift, 1, 0.6),
          transform: `scale(${lerp(enter, 0.4, 1) + spark * 0.08})`,
        }}
      />
      {/* spark ring */}
      <div
        style={{
          position: "absolute",
          left: 960 - 300,
          top: y - 300,
          width: 600,
          height: 600,
          borderRadius: "50%",
          border: "2px solid rgba(169,170,255,0.6)",
          opacity: ring > 0 && ring < 1 ? (1 - ring) * 0.8 : 0,
          transform: `scale(${lerp(ring, 0.3, 1.1)})`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 960 - markSize / 2,
          top: y - markSize / 2,
          width: markSize,
          height: markSize,
          opacity: Math.min(1, enter * 1.6),
          transform: `scale(${scale}) rotate(${lerp(enter, -24, 0)}deg)`,
          filter: "drop-shadow(0 24px 50px rgba(140,141,255,0.35))",
        }}
      >
        <BrandMark size={markSize} draw={draw} spark={spark} />
      </div>

      <div
        style={{
          position: "absolute",
          top: 452,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <Words
          text={copy.intro[0]}
          start={localBeat("intro", 0) - 4}
          stagger={4}
          size={132}
          lineHeight={1.12}
        />
        <Words
          text={copy.intro[1]}
          start={localBeat("intro", 2) - 4}
          stagger={4}
          size={132}
          lineHeight={1.12}
          accent={["TibiaRise"]}
        />
      </div>
    </AbsoluteFill>
  );
};
