import type React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { lerp, SMOOTH, sp, tween } from "../anim";
import { BrandMark } from "../components/BrandMark";
import { Icon } from "../components/Icon";
import { Words } from "../components/Words";
import type { Copy } from "../copy";
import { C, FONT, localBeat } from "../theme";

// 37–42 s. Trust line, then the call to action as the music resolves.
export const Outro: React.FC<{ copy: Copy }> = ({ copy }) => {
  const f = useCurrentFrame();
  const shieldIn = sp(f, 2, { damping: 13, stiffness: 120, mass: 0.8 });
  const outline = tween(f, 4, 30);
  const fill = tween(f, 18, 34);
  const check = tween(f, 24, 40);
  const ring = tween(f, 28, 64, 0, 1, (x) => 1 - (1 - x) ** 3);

  const swapAt = localBeat("outro", 5);
  const trustOut = tween(f, swapAt - 8, swapAt + 6);
  const markIn = sp(f, swapAt + 4, { damping: 12, stiffness: 120, mass: 0.8 });
  const spark = sp(f, swapAt + 14, { damping: 8, stiffness: 170, mass: 0.6 });
  const pillIn = sp(f, swapAt + 24, SMOOTH, 24);
  const bloom = tween(
    f,
    swapAt + 4,
    swapAt + 40,
    0,
    1,
    (x) => 1 - (1 - x) ** 2,
  );

  return (
    <AbsoluteFill>
      {trustOut < 1 && (
        <AbsoluteFill
          style={{
            opacity: 1 - trustOut,
            transform: `translateY(${lerp(trustOut, 0, -40)}px)`,
            filter: trustOut > 0.01 ? `blur(${trustOut * 10}px)` : undefined,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 960 - 200,
              top: 340 - 200,
              width: 400,
              height: 400,
              borderRadius: "50%",
              border: `2px solid ${C.success}`,
              opacity: ring > 0 && ring < 1 ? (1 - ring) * 0.5 : 0,
              transform: `scale(${lerp(ring, 0.4, 1.2)})`,
            }}
          />
          <svg
            width={180}
            height={180}
            viewBox="0 0 24 24"
            style={{
              position: "absolute",
              left: 960 - 90,
              top: 340 - 90,
              opacity: shieldIn,
              transform: `scale(${lerp(shieldIn, 0.5, 1)})`,
              filter: "drop-shadow(0 20px 40px rgba(127,227,172,0.25))",
            }}
          >
            <path
              d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
              fill={`rgba(127,227,172,${fill * 0.14})`}
              stroke={C.success}
              strokeWidth={1.4}
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={outline < 1 ? "1 1" : undefined}
              strokeDashoffset={outline < 1 ? 1 - outline : undefined}
            />
            <path
              d="M8.5 12.2l2.4 2.4 4.6-4.8"
              fill="none"
              stroke={C.success}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - check}
              opacity={check > 0 ? 1 : 0}
            />
          </svg>
          <div
            style={{
              position: "absolute",
              top: 500,
              left: 0,
              right: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 26,
            }}
          >
            <Words text={copy.trust} start={4} stagger={2} size={88} />
            <Words
              text={copy.trustSmall}
              start={12}
              stagger={1}
              size={38}
              family={FONT.ui}
              weight={400}
              color={C.muted}
              letterSpacing="0"
            />
          </div>
        </AbsoluteFill>
      )}

      {f >= swapAt && (
        <AbsoluteFill>
          <div
            style={{
              position: "absolute",
              left: 960 - 700,
              top: 330 - 500,
              width: 1400,
              height: 1000,
              borderRadius: "50%",
              background:
                "radial-gradient(closest-side, rgba(140,141,255,0.30), rgba(140,141,255,0.06) 55%, transparent)",
              opacity: bloom,
              transform: `scale(${lerp(bloom, 0.5, 1)})`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 960 - 75,
              top: 300 - 75,
              opacity: Math.min(1, markIn * 1.5),
              transform: `scale(${lerp(markIn, 0.4, 1)}) rotate(${lerp(markIn, -18, 0)}deg)`,
              filter: "drop-shadow(0 24px 50px rgba(140,141,255,0.4))",
            }}
          >
            <BrandMark size={150} spark={spark} />
          </div>
          <div
            style={{
              position: "absolute",
              top: 440,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <Words text={copy.cta} start={swapAt + 10} stagger={3} size={104} />
          </div>
          <div
            style={{
              position: "absolute",
              top: 620,
              left: 0,
              right: 0,
              display: "flex",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                height: 92,
                padding: "0 40px 0 30px",
                borderRadius: 46,
                display: "flex",
                alignItems: "center",
                gap: 18,
                background: C.brand,
                boxShadow:
                  "0 0 0 6px rgba(140,141,255,0.16), 0 20px 60px -10px rgba(140,141,255,0.55)",
                fontFamily: FONT.mono,
                fontWeight: 500,
                fontSize: 38,
                color: C.onBrand,
                opacity: pillIn,
                transform: `translateY(${lerp(pillIn, 30, 0)}px) scale(${lerp(pillIn, 0.9, 1)})`,
              }}
            >
              <Icon name="download" size={36} color={C.onBrand} stroke={2.4} />
              {copy.url}
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
