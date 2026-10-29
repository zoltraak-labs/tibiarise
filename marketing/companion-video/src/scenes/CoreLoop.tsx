import type React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BOUNCY, lerp, SMOOTH, SNAPPY, sp, tween } from "../anim";
import { BrandMark } from "../components/BrandMark";
import { Icon, type IconName } from "../components/Icon";
import { cardStyle, IconChip, Mosaic } from "../components/ui";
import { Caption } from "../components/Words";
import type { Copy } from "../copy";
import { C, FONT, localBeat } from "../theme";

const FILE = "2026-10-28_2029_Local Knight_Achievement.png";

// Screenshot file card.
const F = { x: 550, y: 322, w: 820, thumb: 340, foot: 84 };
const LOG_Y = [168, 218, 268];

// Timeline + overlay destinations.
const T = { x: 170, y: 322, w: 720, h: 640 };
const ROW = { w: 640, h: 88, gap: 14, x: T.x + T.w / 2 };
const slotY = (j: number) => T.y + 128 + ROW.h / 2 + j * (ROW.h + ROW.gap);
const O = { x: 1010, y: 452, w: 740, h: 416 };
const BANNER = { w: 580, h: 124, cx: O.x + O.w / 2, cy: O.y + 36 + 62 };

// Phase B positions of the two event cards.
const EV_A = { x: 960, y: 500 };
const EV_L = { x: 960, y: 612 };

type Kind = "achievement" | "level" | "boss" | "bestiary";
const KIND: Record<Kind, { icon: IconName; color: string; bg: string }> = {
  achievement: { icon: "trophy", color: C.gold, bg: C.goldBg },
  level: { icon: "arrowUp", color: C.brandText, bg: C.brandTint },
  boss: { icon: "crown", color: C.danger, bg: "#2A1716" },
  bestiary: { icon: "book", color: C.success, bg: "#152A20" },
};

const EventRow: React.FC<{
  kind: Kind;
  label: string;
  time: string;
  cx: number;
  cy: number;
  scale?: number;
  opacity?: number;
  glow?: number;
}> = ({ kind, label, time, cx, cy, scale = 1, opacity = 1, glow = 0 }) => {
  const k = KIND[kind];
  return (
    <div
      style={{
        position: "absolute",
        left: cx - ROW.w / 2,
        top: cy - ROW.h / 2,
        width: ROW.w,
        height: ROW.h,
        borderRadius: 16,
        background: C.soft,
        border: `1px solid ${glow > 0.02 ? `rgba(140,141,255,${0.25 + glow * 0.5})` : C.line}`,
        boxShadow:
          glow > 0.02
            ? `0 0 ${40 * glow}px rgba(140,141,255,${0.35 * glow}), 0 20px 40px -20px rgba(0,0,0,0.7)`
            : "0 20px 40px -24px rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "center",
        gap: 20,
        padding: "0 22px",
        opacity,
        transform: `scale(${scale})`,
      }}
    >
      <IconChip size={52} bg={k.bg}>
        <Icon name={k.icon} size={28} color={k.color} />
      </IconChip>
      <div
        style={{
          flex: 1,
          fontFamily: FONT.ui,
          fontWeight: 500,
          fontSize: 29,
          color: C.text,
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </div>
      <div style={{ fontFamily: FONT.mono, fontSize: 21, color: C.muted }}>
        {time}
      </div>
    </div>
  );
};

const Highlight: React.FC<{
  p: number;
  color: string;
  bg: string;
  children: React.ReactNode;
}> = ({ p, color, bg, children }) => (
  <span
    style={{
      position: "relative",
      margin: "0 8px 0 6px",
      color: p > 0.5 ? C.text : undefined,
    }}
  >
    <span
      style={{
        position: "absolute",
        left: -6,
        right: -6,
        top: -4,
        bottom: -4,
        borderRadius: 7,
        background: bg,
        border: `1.5px solid ${color}`,
        transform: `scaleX(${p})`,
        transformOrigin: "left center",
        opacity: p > 0 ? 1 : 0,
      }}
    />
    <span style={{ position: "relative" }}>{children}</span>
  </span>
);

// 20–30 s. Screenshot → OCR → events → timeline and stream overlay.
export const CoreLoop: React.FC<{ copy: Copy }> = ({ copy }) => {
  const f = useCurrentFrame();
  const t = copy.loop;

  // Phase A: the screenshot drops in and gets scanned.
  const drop = sp(f, 8, { damping: 15, stiffness: 120, mass: 0.9 });
  const scan = tween(f, 32, 74, 0, 1, (x) => x);
  const scanOn = f >= 30 && f <= 78;
  const hiA = tween(f, 56, 66);
  const hiL = tween(f, 63, 73);
  const ocrIn = sp(f, 26, SNAPPY);
  const ocrDone = f >= 76;

  // Phase B: events peel off the card.
  const evAt = localBeat("loop", 6);
  const recede = sp(f, evAt, SMOOTH, 26);
  const evA = sp(f, evAt, SNAPPY);
  const evL = sp(f, evAt + 6, SNAPPY);

  // Phase C: destinations, then the events fly in.
  const destAt = localBeat("loop", 9);
  const tlIn = sp(f, destAt, SNAPPY);
  const ovIn = sp(f, destAt + 5, SNAPPY);
  const pA = tween(f, destAt + 4, destAt + 26);
  const pL = tween(f, destAt + 18, destAt + 42);
  const shift1 = sp(f, destAt + 12, SMOOTH, 18);
  const shift2 = sp(f, destAt + 34, SMOOTH, 18);
  const pG = tween(f, destAt + 18, destAt + 38);
  const bannerAt = destAt + 36;
  const banner = sp(f, bannerAt, BOUNCY);
  const burst = tween(
    f,
    bannerAt,
    bannerAt + 26,
    0,
    1,
    (x) => 1 - (1 - x) ** 3,
  );
  const timer = tween(f, bannerAt + 10, bannerAt + 140, 1, 0, (x) => x);

  const glowA = pA >= 1 ? tween(f, destAt + 26, destAt + 80, 1, 0) : 0;
  const glowL = pL >= 1 ? tween(f, destAt + 42, destAt + 96, 1, 0) : 0;

  const fileOpacity = drop * (1 - recede);
  const showFile = fileOpacity > 0.01;

  return (
    <AbsoluteFill>
      <Caption text={copy.loopCaption} />

      {showFile && (
        <div
          style={{
            ...cardStyle(true),
            left: F.x,
            top: F.y,
            width: F.w,
            height: F.thumb + F.foot,
            opacity: fileOpacity,
            transform: `translateY(${lerp(drop, -320, 0) + lerp(recede, 0, -50)}px) rotate(${lerp(drop, -6, 0)}deg) scale(${lerp(recede, 1, 0.82)})`,
            filter: recede > 0.01 ? `blur(${recede * 8}px)` : undefined,
          }}
        >
          <div
            style={{
              position: "relative",
              height: F.thumb,
              background: "#2B2D31",
              overflow: "hidden",
            }}
          >
            <div style={{ position: "absolute", inset: 0, height: 128 }}>
              <Mosaic width={F.w} height={128} tile={32} seed="shot" />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background:
                    "linear-gradient(180deg, rgba(43,45,49,0) 30%, #2B2D31)",
                }}
              />
            </div>
            <div
              style={{
                position: "absolute",
                left: 30,
                top: LOG_Y[0] - 16,
                fontFamily: FONT.ui,
                fontSize: 23,
                color: "#8BD98B",
                whiteSpace: "nowrap",
              }}
            >
              20:28 Loot of a demon: 2 platinum coins, a fire axe.
            </div>
            <div
              style={{
                position: "absolute",
                left: 30,
                top: LOG_Y[1] - 16,
                fontFamily: FONT.ui,
                fontSize: 23,
                color: "#E8E8E4",
                whiteSpace: "nowrap",
              }}
            >
              20:29 Congratulations!{" "}
              <Highlight p={hiA} color={C.brand} bg="rgba(140,141,255,0.22)">
                You earned the achievement "Alumni"
              </Highlight>
              .
            </div>
            <div
              style={{
                position: "absolute",
                left: 30,
                top: LOG_Y[2] - 16,
                fontFamily: FONT.ui,
                fontSize: 23,
                color: "#E8E8E4",
                whiteSpace: "nowrap",
              }}
            >
              20:29{" "}
              <Highlight p={hiL} color={C.gold} bg="rgba(246,211,101,0.16)">
                You advanced from Level 1368 to Level 1369
              </Highlight>
              .
            </div>
            {/* OCR scan line */}
            {scanOn && (
              <>
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: scan * F.thumb - 120,
                    height: 120,
                    background:
                      "linear-gradient(180deg, rgba(140,141,255,0), rgba(140,141,255,0.22))",
                    opacity: tween(f, 70, 78, 1, 0),
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: scan * F.thumb - 2,
                    height: 3,
                    background: C.brand,
                    boxShadow: "0 0 18px 4px rgba(140,141,255,0.7)",
                    opacity: tween(f, 70, 78, 1, 0),
                  }}
                />
              </>
            )}
            {/* OCR chip */}
            <div
              style={{
                position: "absolute",
                right: 18,
                top: 18,
                height: 40,
                padding: "0 14px",
                borderRadius: 20,
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: "rgba(13,14,16,0.82)",
                border: `1px solid ${ocrDone ? "rgba(127,227,172,0.5)" : "rgba(140,141,255,0.5)"}`,
                fontFamily: FONT.mono,
                fontWeight: 500,
                fontSize: 18,
                color: ocrDone ? C.success : C.brandText,
                opacity: ocrIn,
                transform: `scale(${lerp(ocrIn, 0.7, 1)})`,
              }}
            >
              <Icon
                name={ocrDone ? "check" : "scan"}
                size={20}
                color={ocrDone ? C.success : C.brandText}
                stroke={2.4}
              />
              OCR
            </div>
          </div>
          <div
            style={{
              height: F.foot,
              display: "flex",
              alignItems: "center",
              gap: 16,
              padding: "0 26px",
              borderTop: `1px solid ${C.line}`,
            }}
          >
            <Icon name="image" size={30} color={C.brandText} />
            <span
              style={{
                fontFamily: FONT.mono,
                fontSize: 23,
                color: C.text,
                flex: 1,
                whiteSpace: "nowrap",
              }}
            >
              {FILE}
            </span>
            <span
              style={{
                fontFamily: FONT.mono,
                fontSize: 17,
                color: C.muted,
                padding: "4px 10px",
                borderRadius: 8,
                border: `1px solid ${C.line}`,
              }}
            >
              PNG
            </span>
          </div>
        </div>
      )}

      {/* Timeline */}
      <div
        style={{
          ...cardStyle(),
          left: T.x,
          top: T.y,
          width: T.w,
          height: T.h,
          opacity: tlIn,
          transform: `translate(${lerp(tlIn, -70, 0)}px, ${lerp(tlIn, 30, 0)}px) scale(${lerp(tlIn, 0.94, 1)})`,
        }}
      >
        <div
          style={{
            padding: "30px 40px 0",
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
          }}
        >
          <span
            style={{
              fontFamily: FONT.display,
              fontWeight: 500,
              fontSize: 40,
              color: C.text,
              letterSpacing: "-0.01em",
            }}
          >
            {t.timeline}
          </span>
          <span style={{ fontFamily: FONT.ui, fontSize: 22, color: C.muted }}>
            Local Knight
          </span>
        </div>
      </div>
      {t.older.map((label, j) => (
        <EventRow
          key={label}
          kind={(["boss", "bestiary", "level"] as Kind[])[j]}
          label={label}
          time={t.olderTime[j]}
          cx={ROW.x + lerp(tlIn, -70, 0)}
          cy={slotY(j + shift1 + shift2) + lerp(tlIn, 30, 0)}
          opacity={tlIn * lerp(shift1 + shift2, 1, 0.7)}
        />
      ))}

      {/* Stream overlay */}
      <div
        style={{
          position: "absolute",
          left: O.x,
          top: O.y - 50,
          display: "flex",
          alignItems: "center",
          gap: 12,
          fontFamily: FONT.ui,
          fontWeight: 500,
          fontSize: 22,
          color: C.muted,
          opacity: ovIn,
        }}
      >
        <Icon name="broadcast" size={24} color={C.muted} />
        {t.overlay}
      </div>
      <div
        style={{
          ...cardStyle(),
          left: O.x,
          top: O.y,
          width: O.w,
          height: O.h,
          opacity: ovIn,
          transform: `translate(${lerp(ovIn, 70, 0)}px, ${lerp(ovIn, 30, 0)}px) scale(${lerp(ovIn, 0.94, 1)})`,
        }}
      >
        <Mosaic width={O.w} height={O.h} tile={46} seed="stream" />
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(ellipse at 50% 60%, rgba(13,14,16,0.1), rgba(13,14,16,0.7))",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 20,
            bottom: 20,
            height: 34,
            padding: "0 12px",
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "rgba(13,14,16,0.8)",
            fontFamily: FONT.mono,
            fontWeight: 500,
            fontSize: 17,
            color: C.text,
          }}
        >
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              background: C.danger,
              opacity: 0.6 + 0.4 * Math.sin(f / 5),
            }}
          />
          LIVE
        </div>
      </div>

      {/* level-up alert on the overlay */}
      {banner > 0.001 && (
        <div
          style={{
            position: "absolute",
            left: BANNER.cx - BANNER.w / 2,
            top: BANNER.cy - BANNER.h / 2,
            width: BANNER.w,
            height: BANNER.h,
            borderRadius: 20,
            background:
              "linear-gradient(135deg, rgba(30,31,56,0.97), rgba(22,23,26,0.97))",
            border: "1.5px solid rgba(140,141,255,0.65)",
            boxShadow:
              "0 0 60px rgba(140,141,255,0.35), 0 30px 60px -20px rgba(0,0,0,0.8)",
            display: "flex",
            alignItems: "center",
            gap: 22,
            padding: "0 26px",
            overflow: "hidden",
            opacity: Math.min(1, banner * 1.5),
            transform: `translateY(${lerp(banner, -60, 0)}px) scale(${lerp(banner, 0.8, 1)})`,
          }}
        >
          <BrandMark size={64} />
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span
              style={{
                fontFamily: FONT.display,
                fontWeight: 500,
                fontSize: 42,
                lineHeight: 1,
                color: C.text,
                letterSpacing: "-0.01em",
              }}
            >
              {t.alert}
            </span>
            <span
              style={{ fontFamily: FONT.mono, fontSize: 24, color: C.gold }}
            >
              Local Knight · 1369
            </span>
          </div>
          <div
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              height: 4,
              width: `${timer * 100}%`,
              background: C.brand,
            }}
          />
        </div>
      )}
      {/* sparks around the alert */}
      {burst > 0 &&
        burst < 1 &&
        Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const r = lerp(burst, 60, 330);
          return (
            <div
              key={`spark-${i}`}
              style={{
                position: "absolute",
                left: BANNER.cx + Math.cos(a) * r * 1.2 - 5,
                top: BANNER.cy + Math.sin(a) * r * 0.55 - 5,
                width: 10,
                height: 10,
                borderRadius: 5,
                background: i % 3 === 0 ? C.gold : C.brandText,
                opacity: 1 - burst,
              }}
            />
          );
        })}

      {/* ghost of the level event flying to the overlay */}
      {pG > 0 && pG < 1 && (
        <EventRow
          kind="level"
          label="Level up · 1369"
          time="20:29"
          cx={lerp(pG, EV_L.x, BANNER.cx)}
          cy={lerp(pG, EV_L.y, BANNER.cy) - Math.sin(pG * Math.PI) * 60}
          scale={lerp(pG, 1, 0.8)}
          opacity={tween(pG, 0.55, 1, 0.9, 0)}
          glow={1}
        />
      )}

      {/* the two events: born from the card, then into the timeline */}
      {evA > 0.001 && (
        <EventRow
          kind="achievement"
          label="Achievement · Alumni"
          time="20:29"
          cx={lerp(pA, EV_A.x, ROW.x)}
          cy={
            pA < 1
              ? lerp(pA, lerp(evA, F.y + LOG_Y[1], EV_A.y), slotY(0)) -
                Math.sin(pA * Math.PI) * 40
              : slotY(shift2)
          }
          scale={lerp(evA, 0.6, 1)}
          opacity={Math.min(1, evA * 1.4)}
          glow={pA < 1 ? 0.6 : glowA}
        />
      )}
      {evL > 0.001 && (
        <EventRow
          kind="level"
          label="Level up · 1369"
          time="20:29"
          cx={lerp(pL, EV_L.x, ROW.x)}
          cy={
            lerp(pL, lerp(evL, F.y + LOG_Y[2], EV_L.y), slotY(0)) -
            Math.sin(pL * Math.PI) * 40
          }
          scale={lerp(evL, 0.6, 1)}
          opacity={Math.min(1, evL * 1.4)}
          glow={pL < 1 ? 0.6 : glowL}
        />
      )}
    </AbsoluteFill>
  );
};
