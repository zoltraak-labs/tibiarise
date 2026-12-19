import { WORDMARK_PATHS } from "@tibiarise/ui/logo-paths";
import { ImageResponse } from "next/og";
import { loadAlloFonts } from "@/app/api/og/_lib/fonts";

// Node runtime on purpose: the four Allo cuts are ~680KB, over the edge limit.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#15161A";
const PAPER = "#F2F2EF";
const INDIGO = "#8C8DFF";

export default async function OgImage() {
  const fonts = await loadAlloFonts();

  return new ImageResponse(
    <div
      style={{
        width: 1200,
        height: 630,
        background: INK,
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "Allo",
        overflow: "hidden",
      }}
    >
      {/* Large faded symbol, bottom right: the step stays indigo. */}
      <svg
        width="460"
        height="460"
        viewBox="1 1 14 14"
        style={{ position: "absolute", right: 56, bottom: 56 }}
      >
        <rect x="1" y="9" width="6" height="6" fill="#26272E" />
        <rect x="9" y="9" width="6" height="6" fill="#26272E" />
        <rect x="9" y="1" width="6" height="6" fill={INDIGO} />
      </svg>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          left: 72,
          top: 72,
          bottom: 72,
          justifyContent: "space-between",
        }}
      >
        <svg width={(56 * 71.42) / 16} height={56} viewBox="0 0 71.42 16">
          <rect x="1" y="9" width="6" height="6" fill={PAPER} />
          <rect x="9" y="9" width="6" height="6" fill={PAPER} />
          <rect x="9" y="1" width="6" height="6" fill={INDIGO} />
          {WORDMARK_PATHS.map((d) => (
            <path key={d} d={d} fill={PAPER} />
          ))}
        </svg>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              fontFamily: "Allo Display",
              fontWeight: 600,
              fontSize: 72,
              lineHeight: 1,
              letterSpacing: -3,
              color: PAPER,
              maxWidth: 700,
            }}
          >
            Discover a new level of immersion in Tibia.
          </div>
          <div style={{ fontSize: 26, color: "#9A9DA5", display: "flex" }}>
            tibiarise.app
          </div>
        </div>
      </div>
    </div>,
    { ...size, fonts },
  );
}
