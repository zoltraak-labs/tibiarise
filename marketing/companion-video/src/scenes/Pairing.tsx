import type React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { bump, lerp, out, SMOOTH, SNAPPY, sp, tween } from "../anim";
import { BrandMark } from "../components/BrandMark";
import { Icon } from "../components/Icon";
import { Cursor, cardStyle, Spinner } from "../components/ui";
import { Caption } from "../components/Words";
import type { Copy } from "../copy";
import { C, FONT, localBeat } from "../theme";

const CODE = "6NV3MW4E";

// Companion window (stage coordinates).
const W = { x: 210, y: 330, w: 610, h: 500 };
const SRC = { size: 66, cell: 46, gap: 30, y: 300 };
const srcX = (i: number) =>
  W.w / 2 -
  (SRC.cell * 8 + SRC.gap) / 2 +
  i * SRC.cell +
  (i >= 4 ? SRC.gap : 0) +
  SRC.cell / 2;

// Site dashboard panel.
const D = { x: 900, y: 290, w: 810, h: 570 };
const MAIN_X = D.x + 260;
const INPUT = { x: MAIN_X, y: D.y + 290, w: 470, h: 92 };
const DST = { size: 44, cell: 31, gap: 20 };
const dstX = (i: number) =>
  INPUT.x + 30 + i * DST.cell + (i >= 4 ? DST.gap : 0) + DST.cell / 2;
const dstY = INPUT.y + INPUT.h / 2;
const BTN = { x: MAIN_X, y: D.y + 412, h: 76 };

const launchAt = (i: number) => 50 + i * 4;
const FLIGHT = 20;

// 12–20 s. The code flies from the app into the site, confirm, connected.
export const Pairing: React.FC<{ copy: Copy }> = ({ copy }) => {
  const f = useCurrentFrame();
  const t = copy.pairing;
  const winIn = sp(f, 6, SNAPPY);
  const dashIn = sp(f, 16, SNAPPY);
  const pressAt = localBeat("pairing", 8);
  const done = sp(f, pressAt + 3, { damping: 12, stiffness: 140, mass: 0.7 });
  const connected = f >= pressAt + 3;
  const lastLand = launchAt(7) + FLIGHT;

  // Cursor: glides in after the code lands, presses Confirm on the beat.
  const cursorP = tween(f, lastLand - 2, pressAt - 6, 0, 1, out);
  const cx = lerp(cursorP, 1560, BTN.x + 120);
  const cy = lerp(cursorP, 1010, BTN.y + BTN.h / 2 + 4);
  const press = bump(f, pressAt - 1, 10);
  const cursorOpacity =
    tween(f, lastLand - 2, lastLand + 8) *
    tween(f, pressAt + 30, pressAt + 44, 1, 0);

  const ripple = tween(f, pressAt + 3, pressAt + 33, 0, 1, out);
  const caretOn = Math.floor(f / 12) % 2 === 0;
  const landed = CODE.split("").filter(
    (_, i) => f >= launchAt(i) + FLIGHT,
  ).length;

  return (
    <AbsoluteFill>
      <Caption text={copy.pairingCaption} />

      {/* Companion window */}
      <div
        style={{
          ...cardStyle(true),
          left: W.x,
          top: W.y,
          width: W.w,
          height: W.h,
          opacity: winIn,
          transform: `translate(${lerp(winIn, -80, 0)}px, ${lerp(winIn, 40, 0)}px) scale(${lerp(winIn, 0.92, 1)})`,
        }}
      >
        <div
          style={{
            height: 58,
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: "0 22px",
            borderBottom: `1px solid ${C.line}`,
            background: "#121316",
          }}
        >
          <BrandMark size={28} />
          <span
            style={{
              fontFamily: FONT.ui,
              fontWeight: 500,
              fontSize: 21,
              color: C.text,
              flex: 1,
            }}
          >
            tibiarise Companion
          </span>
          <Icon name="minus" size={20} color={C.muted} />
          <Icon name="x" size={20} color={C.muted} />
        </div>
        <div style={{ padding: "34px 44px 0" }}>
          <div
            style={{
              fontFamily: FONT.display,
              fontWeight: 500,
              fontSize: 40,
              color: C.text,
              letterSpacing: "-0.01em",
            }}
          >
            {t.heading}
          </div>
          <div
            style={{
              marginTop: 12,
              fontFamily: FONT.ui,
              fontSize: 22,
              lineHeight: 1.4,
              color: C.muted,
            }}
          >
            {t.body}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 44,
            right: 44,
            top: SRC.y - 62,
            height: 124,
            borderRadius: 16,
            background: C.bg,
            border: `1px solid ${connected ? "rgba(127,227,172,0.45)" : C.line}`,
          }}
        />
        {CODE.split("").map((ch, i) => (
          <div
            key={`src-${i}`}
            style={{
              position: "absolute",
              left: srcX(i) - SRC.cell / 2,
              top: SRC.y - SRC.size * 0.62,
              width: SRC.cell,
              textAlign: "center",
              fontFamily: FONT.mono,
              fontWeight: 500,
              fontSize: SRC.size,
              lineHeight: 1.24,
              color: C.text,
              opacity: f >= launchAt(i) ? (connected ? 0.3 : 0.28) : 1,
            }}
          >
            {ch}
          </div>
        ))}
        <div
          style={{
            position: "absolute",
            left: 44,
            top: SRC.y + 92,
            display: "flex",
            alignItems: "center",
            gap: 14,
            fontFamily: FONT.ui,
            fontWeight: 500,
            fontSize: 22,
            color: connected ? C.success : C.muted,
          }}
        >
          {connected ? (
            <div
              style={{
                width: 26,
                height: 26,
                borderRadius: 13,
                background: C.success,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transform: `scale(${done})`,
              }}
            >
              <Icon name="check" size={18} color={C.onBrand} stroke={3} />
            </div>
          ) : (
            <Spinner size={26} />
          )}
          {connected ? t.connected : t.waiting}
        </div>
      </div>

      {/* Site dashboard */}
      <div
        style={{
          ...cardStyle(),
          left: D.x,
          top: D.y,
          width: D.w,
          height: D.h,
          opacity: dashIn,
          transform: `translate(${lerp(dashIn, 90, 0)}px, ${lerp(dashIn, 40, 0)}px) scale(${lerp(dashIn, 0.92, 1)})`,
        }}
      >
        <div
          style={{
            height: 56,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "0 22px",
            borderBottom: `1px solid ${C.line}`,
            background: "#121316",
          }}
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                width: 13,
                height: 13,
                borderRadius: 7,
                background: C.soft,
                border: `1px solid ${C.line}`,
              }}
            />
          ))}
          <div
            style={{
              marginLeft: 22,
              height: 34,
              padding: "0 18px",
              borderRadius: 10,
              background: C.bg,
              border: `1px solid ${C.line}`,
              display: "flex",
              alignItems: "center",
              fontFamily: FONT.mono,
              fontSize: 17,
              color: C.muted,
            }}
          >
            tibiarise.app/dashboard/companion
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 56,
            bottom: 0,
            width: 210,
            borderRight: `1px solid ${C.line}`,
            padding: "28px 18px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          {t.nav.map((item, i) => {
            const active = i === t.nav.length - 1;
            return (
              <div
                key={item}
                style={{
                  height: 46,
                  borderRadius: 11,
                  padding: "0 16px",
                  display: "flex",
                  alignItems: "center",
                  fontFamily: FONT.ui,
                  fontWeight: 500,
                  fontSize: 20,
                  color: active ? C.brandText : C.muted,
                  background: active ? C.brandTint : "transparent",
                }}
              >
                {item}
              </div>
            );
          })}
        </div>
        <div
          style={{
            position: "absolute",
            left: MAIN_X - D.x,
            top: 106,
            fontFamily: FONT.display,
            fontWeight: 500,
            fontSize: 44,
            color: C.text,
            letterSpacing: "-0.01em",
          }}
        >
          Companion
        </div>
        <div
          style={{
            position: "absolute",
            left: MAIN_X - D.x,
            top: 170,
            fontFamily: FONT.ui,
            fontSize: 22,
            color: C.muted,
          }}
        >
          {t.pageBody}
        </div>
        <div
          style={{
            position: "absolute",
            left: MAIN_X - D.x,
            top: INPUT.y - D.y - 38,
            fontFamily: FONT.ui,
            fontWeight: 500,
            fontSize: 19,
            color: C.muted,
          }}
        >
          {t.label}
        </div>
        <div
          style={{
            position: "absolute",
            left: INPUT.x - D.x,
            top: INPUT.y - D.y,
            width: INPUT.w,
            height: INPUT.h,
            borderRadius: 14,
            background: C.bg,
            border: `1.5px solid ${connected ? C.success : landed > 0 ? C.brand : C.line}`,
            boxShadow: connected
              ? "0 0 0 5px rgba(127,227,172,0.12)"
              : landed > 0
                ? "0 0 0 5px rgba(140,141,255,0.14)"
                : undefined,
          }}
        />
        {/* caret */}
        <div
          style={{
            position: "absolute",
            left:
              (landed === 0
                ? INPUT.x + 28
                : dstX(landed - 1) + DST.cell / 2 + 2) - D.x,
            top: dstY - 24 - D.y,
            width: 3,
            height: 48,
            borderRadius: 2,
            background: C.brand,
            opacity: !connected && caretOn ? 1 : 0,
          }}
        />
        {/* Confirm / Connected */}
        <div
          style={{
            position: "absolute",
            left: BTN.x - D.x,
            top: BTN.y - D.y,
            height: BTN.h,
            padding: "0 40px",
            borderRadius: 14,
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontFamily: FONT.ui,
            fontWeight: 600,
            fontSize: 26,
            background: connected ? "rgba(127,227,172,0.14)" : C.brand,
            color: connected ? C.success : C.onBrand,
            border: `1.5px solid ${connected ? "rgba(127,227,172,0.5)" : C.brand}`,
            transform: `scale(${1 - press * 0.06 + (connected ? (1 - done) * 0.08 : 0)})`,
            transformOrigin: "left center",
          }}
        >
          {connected ? (
            <Icon
              name="check"
              size={28}
              color={C.success}
              stroke={3}
              style={{ transform: `scale(${done})` }}
            />
          ) : null}
          {connected ? t.connected : t.confirm}
        </div>
      </div>

      {/* success ripple from the button */}
      <div
        style={{
          position: "absolute",
          left: BTN.x + 110 - 160,
          top: BTN.y + BTN.h / 2 - 160,
          width: 320,
          height: 320,
          borderRadius: "50%",
          border: `2px solid ${C.success}`,
          opacity: ripple > 0 && ripple < 1 ? (1 - ripple) * 0.7 : 0,
          transform: `scale(${lerp(ripple, 0.3, 1.6)})`,
        }}
      />

      {/* flying code characters */}
      {CODE.split("").map((ch, i) => {
        const a = launchAt(i);
        if (f < a) return null;
        const p = tween(f, a, a + FLIGHT);
        const settle = sp(f, a + FLIGHT, SMOOTH, 12);
        const sx = W.x + srcX(i);
        const sy = W.y + SRC.y;
        const x = lerp(p, sx, dstX(i));
        const y = lerp(p, sy, dstY) - Math.sin(p * Math.PI) * 150;
        const size = lerp(p, SRC.size, DST.size);
        const pop =
          p >= 1 ? 1 + (1 - settle) * 0.25 : 1 + Math.sin(p * Math.PI) * 0.12;
        const color = connected ? C.text : p < 1 ? C.brandText : C.text;
        return (
          <div
            key={`fly-${i}`}
            style={{
              position: "absolute",
              left: x - 40,
              top: y - size * 0.62,
              width: 80,
              textAlign: "center",
              fontFamily: FONT.mono,
              fontWeight: 500,
              fontSize: size,
              lineHeight: 1.24,
              color,
              transform: `scale(${pop})`,
              textShadow: p < 1 ? "0 0 24px rgba(140,141,255,0.9)" : undefined,
            }}
          >
            {ch}
          </div>
        );
      })}

      <Cursor x={cx} y={cy} press={press} opacity={cursorOpacity} />
    </AbsoluteFill>
  );
};
