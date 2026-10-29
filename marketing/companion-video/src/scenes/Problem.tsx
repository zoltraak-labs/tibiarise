import type React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { lerp, SMOOTH, SNAPPY, sp, tween } from "../anim";
import { Icon, type IconName } from "../components/Icon";
import { cardStyle, IconChip } from "../components/ui";
import { Words } from "../components/Words";
import type { Copy } from "../copy";
import { C, FONT, localBeat } from "../theme";

const ICONS: IconName[] = ["clipboard", "pencil", "broadcast"];
const ROW_H = 112;
const CARD_W = 1040;

// 5–12 s. The chores pile up, get struck through, then the punchline.
export const Problem: React.FC<{ copy: Copy }> = ({ copy }) => {
  const f = useCurrentFrame();
  const rowAt = [1, 3, 5].map((k) => localBeat("problem", k) - 4);
  const strikeAt = [7, 7.5, 8].map((k) => localBeat("problem", k));
  const punchAt = localBeat("problem", 9);

  const cardIn = sp(f, 0, SNAPPY);
  const recede = sp(f, punchAt - 6, SMOOTH, 26);
  const cardH = 48 * 2 + ROW_H * 3;
  const cardY = lerp(recede, 540, 318) - cardH / 2;

  return (
    <AbsoluteFill>
      <div
        style={{
          ...cardStyle(),
          left: 960 - CARD_W / 2,
          top: cardY,
          width: CARD_W,
          height: cardH,
          padding: "48px 56px",
          opacity: cardIn * lerp(recede, 1, 0.42),
          transform: `translateY(${lerp(cardIn, 60, 0)}px) scale(${lerp(cardIn, 0.94, 1) * lerp(recede, 1, 0.78)})`,
          filter: recede > 0.01 ? `blur(${recede * 3}px)` : undefined,
        }}
      >
        {copy.chores.map((chore, i) => {
          const p = sp(f, rowAt[i], SNAPPY);
          const strike = tween(f, strikeAt[i], strikeAt[i] + 12);
          return (
            <div
              key={chore}
              style={{
                height: ROW_H,
                display: "flex",
                alignItems: "center",
                gap: 28,
                opacity: p,
                transform: `translateX(${lerp(p, -40, 0)}px)`,
                borderTop: i === 0 ? undefined : `1px solid ${C.line}`,
              }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 11,
                  border: `2px solid ${strike > 0.5 ? C.danger : C.muted}`,
                  opacity: lerp(strike, 0.7, 1),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon
                  name="x"
                  size={24}
                  color={C.danger}
                  stroke={2.6}
                  style={{ opacity: strike, transform: `scale(${strike})` }}
                />
              </div>
              <IconChip size={60} bg={C.soft}>
                <Icon
                  name={ICONS[i]}
                  size={30}
                  color={strike > 0.5 ? C.muted : C.brandText}
                />
              </IconChip>
              <div
                style={{
                  position: "relative",
                  fontFamily: FONT.ui,
                  fontWeight: 500,
                  fontSize: 46,
                  letterSpacing: "-0.01em",
                  color: strike > 0.5 ? C.muted : C.text,
                  whiteSpace: "nowrap",
                }}
              >
                {chore}
                <div
                  style={{
                    position: "absolute",
                    left: -6,
                    top: "54%",
                    height: 4,
                    borderRadius: 2,
                    width: `calc(${strike * 100}% + ${strike * 12}px)`,
                    background: C.danger,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          top: 640,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <Words text={copy.punchline} start={punchAt} stagger={4} size={120} />
      </div>
    </AbsoluteFill>
  );
};
