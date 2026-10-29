import type React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { BOUNCY, bump, lerp, out, SNAPPY, sp, tween } from "../anim";
import { BrandMark } from "../components/BrandMark";
import { Icon } from "../components/Icon";
import { Cursor, cardStyle } from "../components/ui";
import { Caption } from "../components/Words";
import type { Copy } from "../copy";
import { C, FONT, localBeat } from "../theme";

// The Hunt Analyser text exactly as the client copies it (always English,
// comma thousands).
const LINES = [
  "Session data: From 2026-10-28, 18:10:00 to 19:25:00",
  "Session: 01:15h",
  "Loot Type: Market",
  "Loot: 2,904,600",
  "Supplies: 1,676,400",
  "Balance: 1,228,200",
  "Damage: 18,402,117",
  "Healing: 4,120,566",
  "Killed Monsters:",
];

const B = { x: 160, y: 318, w: 900, lh: 44 };
const B_H = 58 + 28 + LINES.length * B.lh + 24;
const P = { x: 1130, y: 306, w: 620, h: 560 };
const SAVE = { x: P.x + P.w - 36 - 190, y: P.y + P.h - 36 - 72, w: 190, h: 72 };

const Key: React.FC<{ label: string; press: number; wide?: boolean }> = ({
  label,
  press,
  wide,
}) => (
  <div
    style={{
      minWidth: wide ? 104 : 72,
      height: 72,
      padding: "0 18px",
      borderRadius: 14,
      background: `linear-gradient(180deg, ${C.soft}, ${C.surface})`,
      border: `1px solid ${press > 0.3 ? C.brand : "#33353B"}`,
      boxShadow: `0 ${lerp(press, 6, 1)}px 0 #0A0A0C, 0 ${lerp(press, 14, 4)}px 24px rgba(0,0,0,0.5)`,
      transform: `translateY(${press * 5}px)`,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: FONT.mono,
      fontWeight: 500,
      fontSize: 28,
      color: press > 0.3 ? C.brandText : C.text,
    }}
  >
    {label}
  </div>
);

// 30–37 s. Copy the Hunt Analyser → popup → save.
export const Clipboard: React.FC<{ copy: Copy }> = ({ copy }) => {
  const f = useCurrentFrame();
  const t = copy.clipboard;
  const blockIn = sp(f, 4, SNAPPY);
  const keysIn = sp(f, 40, SNAPPY);
  const copyAt = localBeat("clipboard", 4);
  const keyPress = bump(f, copyAt - 2, 12);
  const flash =
    tween(f, copyAt + 2, copyAt + 30, 1, 0) * (f >= copyAt + 2 ? 1 : 0);
  const popAt = localBeat("clipboard", 5);
  const popIn = sp(f, popAt, { damping: 15, stiffness: 120, mass: 0.8 });
  const pressAt = localBeat("clipboard", 8);
  const saved = f >= pressAt + 3;
  const savedP = sp(f, pressAt + 3, BOUNCY);
  const press = bump(f, pressAt - 1, 10);

  const cursorP = tween(f, popAt + 14, pressAt - 5, 0, 1, out);
  const cx = lerp(cursorP, 1790, SAVE.x + SAVE.w / 2 + 6);
  const cy = lerp(cursorP, 1050, SAVE.y + SAVE.h / 2 + 4);
  const cursorOpacity =
    tween(f, popAt + 14, popAt + 22) *
    tween(f, pressAt + 26, pressAt + 40, 1, 0);

  return (
    <AbsoluteFill>
      <Caption text={copy.clipboardCaption} />

      {/* Hunt Analyser text */}
      <div
        style={{
          ...cardStyle(),
          left: B.x,
          top: B.y,
          width: B.w,
          height: B_H,
          opacity: blockIn,
          transform: `translateY(${lerp(blockIn, 60, 0)}px) scale(${lerp(blockIn, 0.94, 1) * (1 + flash * 0.012)})`,
          boxShadow: `0 0 0 ${flash * 3}px rgba(140,141,255,${flash * 0.6}), 0 0 ${flash * 70}px rgba(140,141,255,${flash * 0.35}), 0 40px 90px -30px rgba(0,0,0,0.75)`,
        }}
      >
        <div
          style={{
            height: 58,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "0 24px",
            borderBottom: `1px solid ${C.line}`,
            background: "#121316",
            fontFamily: FONT.ui,
            fontWeight: 500,
            fontSize: 20,
            color: C.muted,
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
          <span style={{ marginLeft: 12 }}>Hunt Analyser</span>
        </div>
        <div style={{ padding: "28px 34px 0" }}>
          {LINES.map((line, i) => {
            const sel = tween(f, 18 + i * 3, 26 + i * 3, 0, 1, out);
            const isBalance = line.startsWith("Balance");
            return (
              <div key={line} style={{ height: B.lh }}>
                <span
                  style={{
                    fontFamily: FONT.mono,
                    fontSize: 24,
                    lineHeight: `${B.lh - 6}px`,
                    color: isBalance ? C.success : C.text,
                    whiteSpace: "pre",
                    padding: "2px 4px",
                    marginLeft: -4,
                    borderRadius: 4,
                    backgroundImage:
                      "linear-gradient(rgba(140,141,255,0.32), rgba(140,141,255,0.32))",
                    backgroundRepeat: "no-repeat",
                    backgroundSize: `${sel * 100}% 100%`,
                  }}
                >
                  {line}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Ctrl + C */}
      <div
        style={{
          position: "absolute",
          left: B.x,
          width: B.w,
          top: B.y + B_H + 34,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 16,
          opacity: keysIn * tween(f, popAt + 30, popAt + 44, 1, 0.35),
          transform: `translateY(${lerp(keysIn, 30, 0)}px)`,
        }}
      >
        <Key label="Ctrl" press={keyPress} wide />
        <span style={{ fontFamily: FONT.mono, fontSize: 28, color: C.muted }}>
          +
        </span>
        <Key label="C" press={keyPress} />
      </div>

      {/* Save popup */}
      <div
        style={{
          ...cardStyle(true),
          left: P.x,
          top: P.y,
          width: P.w,
          height: P.h,
          opacity: popIn,
          transform: `translate(${lerp(popIn, 120, 0)}px, ${lerp(popIn, 30, 0)}px) scale(${lerp(popIn, 0.9, 1) * (1 + (saved ? (1 - savedP) * 0.02 : 0))})`,
          padding: "30px 36px",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <BrandMark size={40} />
          <span
            style={{
              fontFamily: FONT.display,
              fontWeight: 500,
              fontSize: 38,
              color: C.text,
              letterSpacing: "-0.01em",
            }}
          >
            {t.title}
          </span>
        </div>
        <div
          style={{
            marginTop: 26,
            fontFamily: FONT.mono,
            fontSize: 21,
            color: C.muted,
          }}
        >
          2026-10-28 · 1h15
        </div>
        <div
          style={{
            marginTop: 20,
            padding: "18px 22px",
            borderRadius: 16,
            background: C.bg,
            border: `1px solid ${C.line}`,
          }}
        >
          <div style={{ fontFamily: FONT.ui, fontSize: 20, color: C.muted }}>
            Balance
          </div>
          <div
            style={{
              marginTop: 4,
              fontFamily: FONT.mono,
              fontWeight: 500,
              fontSize: 60,
              lineHeight: 1.1,
              color: C.success,
            }}
          >
            {t.balance}
          </div>
        </div>
        <div
          style={{
            marginTop: 22,
            fontFamily: FONT.ui,
            fontWeight: 500,
            fontSize: 19,
            color: C.muted,
          }}
        >
          {t.character}
        </div>
        <div
          style={{
            marginTop: 10,
            height: 62,
            borderRadius: 13,
            border: `1px solid ${C.line}`,
            background: C.soft,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 20px",
            fontFamily: FONT.ui,
            fontWeight: 500,
            fontSize: 24,
            color: C.text,
          }}
        >
          Local Knight
          <Icon name="chevron" size={24} color={C.muted} />
        </div>
      </div>
      {/* buttons sit on the stage so the cursor can target them exactly */}
      <div
        style={{
          position: "absolute",
          left: SAVE.x - 16 - 200,
          top: SAVE.y,
          width: 200,
          height: SAVE.h,
          borderRadius: 14,
          border: `1px solid ${C.line}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: FONT.ui,
          fontWeight: 500,
          fontSize: 24,
          color: C.muted,
          opacity: popIn,
          transform: `translate(${lerp(popIn, 120, 0)}px, ${lerp(popIn, 30, 0)}px)`,
        }}
      >
        {t.later}
      </div>
      <div
        style={{
          position: "absolute",
          left: SAVE.x,
          top: SAVE.y,
          width: SAVE.w,
          height: SAVE.h,
          borderRadius: 14,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          fontFamily: FONT.ui,
          fontWeight: 600,
          fontSize: 26,
          background: saved ? C.success : C.brand,
          color: C.onBrand,
          opacity: popIn,
          transform: `translate(${lerp(popIn, 120, 0)}px, ${lerp(popIn, 30, 0)}px) scale(${1 - press * 0.07})`,
          boxShadow: saved
            ? `0 0 ${50 * savedP}px rgba(127,227,172,0.45)`
            : "0 10px 30px -10px rgba(140,141,255,0.6)",
        }}
      >
        {saved ? (
          <Icon
            name="check"
            size={38}
            color={C.onBrand}
            stroke={3.2}
            style={{ transform: `scale(${savedP})` }}
          />
        ) : (
          t.save
        )}
      </div>
      {/* check badge that pops on the popup corner */}
      {saved && (
        <div
          style={{
            position: "absolute",
            left: P.x + P.w - 44,
            top: P.y - 28,
            width: 76,
            height: 76,
            borderRadius: 38,
            background: C.success,
            boxShadow: "0 0 50px rgba(127,227,172,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: `scale(${savedP}) rotate(${lerp(savedP, -30, 0)}deg)`,
          }}
        >
          <Icon name="check" size={44} color={C.onBrand} stroke={3.2} />
        </div>
      )}

      <Cursor x={cx} y={cy} press={press} opacity={cursorOpacity} />
    </AbsoluteFill>
  );
};
