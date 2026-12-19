import type { CardCopy } from "@/components/retrospectibia/story-copy";
import { DISPLAY } from "./share-card";

const DARK = "#0D0E10";
const PAPER = "#F2F2EF";
const STAGE = "#8C8DFF";
const GOLD = "#F6D365";

/** The summary card as a picture, in the story's own colours. */
export function RetrospectibiaImage({
  format,
  kicker,
  title,
  subtitle,
  persona,
  stats,
  months,
  callout,
}: {
  format: "wide" | "story";
  kicker: string;
  title: string;
  subtitle: string;
  persona: CardCopy | null;
  stats: { value: string; label: string }[];
  months: { months: (number | null)[]; best: number; xp: number } | null;
  callout: string;
}) {
  const story = format === "story";
  const width = story ? 1080 : 1200;
  const height = story ? 1920 : 630;
  const pad = story ? 80 : 56;
  const tiles = stats.slice(0, story ? 6 : persona ? 4 : 6);
  // A long name or three rows of tiles leave less height for the rest.
  const words = title.split(" ").length;
  const chart = tiles.length > 4 ? 130 : 190;
  const longest = Math.max(...title.split(" ").map((word) => word.length));
  const titleSize = Math.min(
    story ? (words > 2 ? 104 : 150) : words > 2 ? 68 : 92,
    ((width - pad * 2) * (story || !persona ? 1 : 0.55)) / (longest * 0.54),
    // A name on one line when it fits, two at most.
    ((width - pad * 2) * (story || !persona ? 2 : 1.1)) / (title.length * 0.56),
  );

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: story ? "110px 80px 100px" : "48px 56px",
        backgroundColor: STAGE,
        color: DARK,
        fontFamily: "Allo",
        overflow: "hidden",
      }}
    >
      <Rings size={story ? 900 : 620} right={-260} top={-260} />
      <Rings size={story ? 760 : 480} left={-260} bottom={-280} />

      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span
          style={{
            display: "flex",
            padding: story ? "14px 30px" : "9px 20px",
            borderRadius: 999,
            background: DARK,
            color: PAPER,
            fontSize: story ? 30 : 20,
            fontWeight: 600,
          }}
        >
          {kicker}
        </span>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: story ? "column" : "row",
          alignItems: story ? "stretch" : "center",
          gap: story ? 52 : 44,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            // Satori rejects an undefined value, so the key is left out.
            ...(story ? {} : { flex: 1 }),
            minWidth: 0,
          }}
        >
          <span
            style={{
              ...DISPLAY,
              fontSize: titleSize,
              fontWeight: 600,
              lineHeight: 0.98,
              letterSpacing: "-0.04em",
            }}
          >
            {title}
          </span>
          <span
            style={{
              marginTop: story ? 24 : 14,
              fontSize: story ? 40 : 26,
              lineHeight: 1.3,
            }}
          >
            {subtitle}
          </span>
        </div>
        {persona ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: story ? "100%" : 460,
              padding: story ? "48px 52px" : "28px 32px",
              borderRadius: story ? 44 : 30,
              background: DARK,
              color: PAPER,
            }}
          >
            <span style={{ fontSize: story ? 30 : 18 }}>{persona.kicker}</span>
            <span
              style={{
                ...DISPLAY,
                marginTop: 10,
                fontSize: story ? 92 : 50,
                fontWeight: 600,
                lineHeight: 1,
                letterSpacing: "-0.03em",
                color: GOLD,
              }}
            >
              {persona.figure}
            </span>
            <span
              style={{
                marginTop: story ? 22 : 12,
                fontSize: story ? 34 : 20,
                lineHeight: 1.35,
              }}
            >
              {persona.lines[0]}
            </span>
          </div>
        ) : null}
        {story && months ? (
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              height: chart,
              gap: 14,
            }}
          >
            {months.months.map((xp, month) => (
              <div
                key={`month-${month + 1}`}
                style={{
                  display: "flex",
                  flex: 1,
                  height: Math.max(
                    8,
                    Math.round(
                      (Math.max(0, xp ?? 0) / Math.max(1, months.xp)) * chart,
                    ),
                  ),
                  borderRadius: 12,
                  background:
                    month === months.best ? DARK : "rgba(13,14,16,0.3)",
                }}
              />
            ))}
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: story ? 20 : 14 }}>
        {tiles.map((item) => (
          <div
            key={item.label}
            style={{
              display: "flex",
              flexDirection: "column",
              flexGrow: 1,
              width: story ? 440 : 200,
              padding: story
                ? tiles.length > 4
                  ? "22px 34px"
                  : "28px 34px"
                : "18px 24px",
              borderRadius: story ? 34 : 24,
              background: PAPER,
            }}
          >
            <div
              style={{
                ...DISPLAY,
                display: "flex",
                fontSize: story ? 68 : 42,
                fontWeight: 600,
                lineHeight: 1,
                letterSpacing: "-0.03em",
              }}
            >
              {/* Signs come from the text cut (Allo) so Satori draws a plain "+". */}
              {/^[+#]/.test(item.value) ? (
                <span style={{ fontFamily: "Allo" }}>{item.value[0]}</span>
              ) : null}
              <span>{item.value.replace(/^[+#]/, "")}</span>
            </div>
            <span style={{ marginTop: 10, fontSize: story ? 28 : 18 }}>
              {item.label}
            </span>
          </div>
        ))}
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: story ? "center" : "flex-start",
          gap: 10,
          fontSize: story ? 34 : 22,
        }}
      >
        <span>{callout}</span>
        <span style={{ fontWeight: 600 }}>tibiarise.app/retrospectibia</span>
      </div>
    </div>
  );
}

function Rings({
  size,
  ...place
}: {
  size: number;
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      style={{ position: "absolute", opacity: 0.13, ...place }}
    >
      {[92, 74, 56, 38, 20].map((r) => (
        <circle key={r} cx="100" cy="100" r={r} stroke={DARK} strokeWidth="7" />
      ))}
    </svg>
  );
}
