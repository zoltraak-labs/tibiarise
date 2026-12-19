import type React from "react";
import { useCurrentFrame } from "remotion";
import { lerp, SMOOTH, sp } from "../anim";
import { C, FONT } from "../theme";

/**
 * Text that rises in word by word: each word springs up from below while it
 * un-blurs. `accent` words take the brand text colour.
 */
export const Words: React.FC<{
  text: string;
  start: number;
  stagger?: number;
  size: number;
  family?: string;
  weight?: number;
  color?: string;
  accent?: string[];
  lineHeight?: number;
  letterSpacing?: string;
  style?: React.CSSProperties;
}> = ({
  text,
  start,
  stagger = 3,
  size,
  family = FONT.display,
  weight = 600,
  color = C.text,
  accent = [],
  lineHeight = 1.08,
  letterSpacing = "-0.02em",
  style,
}) => {
  const f = useCurrentFrame();
  // "\n" forces a line break; the stagger runs on across lines.
  const lines = text.split("\n").map((line) => line.split(" "));
  let index = 0;
  return (
    <div
      style={{
        fontFamily: family,
        fontWeight: weight,
        fontSize: size,
        lineHeight,
        letterSpacing,
        color,
        textAlign: "center",
        ...style,
      }}
    >
      {lines.map((words, l) => (
        <div key={`line-${l}`}>
          {words.map((word, i) => {
            const p = sp(f, start + index++ * stagger, SMOOTH, 22);
            const clean = word.replace(/[.,!?]/g, "");
            return (
              <span
                key={`${word}-${i}`}
                style={{
                  display: "inline-block",
                  whiteSpace: "pre",
                  opacity: p,
                  transform: `translateY(${lerp(p, size * 0.45, 0)}px)`,
                  filter: p < 0.99 ? `blur(${lerp(p, 10, 0)}px)` : undefined,
                  color: accent.includes(clean) ? C.brandText : undefined,
                }}
              >
                {word}
                {i < words.length - 1 ? " " : ""}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/** The scene caption: a display headline pinned to the top of the frame. */
export const Caption: React.FC<{
  text: string;
  start?: number;
  accent?: string[];
}> = ({ text, start = 2, accent }) => (
  <div
    style={{
      position: "absolute",
      top: 92,
      left: 160,
      right: 160,
      display: "flex",
      justifyContent: "center",
    }}
  >
    <Words
      text={text}
      start={start}
      stagger={2}
      size={60}
      accent={accent}
      lineHeight={1.12}
      style={{ maxWidth: 1460, textWrap: "balance" } as React.CSSProperties}
    />
  </div>
);
