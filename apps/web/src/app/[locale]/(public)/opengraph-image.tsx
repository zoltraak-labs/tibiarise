import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  const dmSansLight = await fetch(
    "https://fonts.gstatic.com/s/dmsans/v15/rP2Hp2ywxg089UriCZa4ET-DNl0.woff2",
  ).then((r) => r.arrayBuffer());

  const dmSansMedium = await fetch(
    "https://fonts.gstatic.com/s/dmsans/v15/rP2Hp2ywxg089UriCZOIET-DNl0.woff2",
  ).then((r) => r.arrayBuffer());

  return new ImageResponse(
    <div
      style={{
        width: 1200,
        height: 630,
        background: "#F6F4F0",
        position: "relative",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'DM Sans', system-ui, sans-serif",
        overflow: "hidden",
      }}
    >
      {/* Decorative mark — bottom-right */}
      <svg
        width="540"
        height="540"
        viewBox="0 0 52 52"
        style={{
          position: "absolute",
          right: -120,
          bottom: -120,
          opacity: 0.045,
        }}
        fill="none"
      >
        <path
          d="M26 40 L26 12"
          stroke="#16120E"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M17 20 L26 12 L35 20"
          stroke="#4A6741"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20 34 L26 40 L32 34"
          stroke="#16120E"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.22"
        />
      </svg>

      {/* Decorative mark — top-left */}
      <svg
        width="220"
        height="220"
        viewBox="0 0 52 52"
        style={{ position: "absolute", left: -40, top: -40, opacity: 0.025 }}
        fill="none"
      >
        <path
          d="M26 40 L26 12"
          stroke="#16120E"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M17 20 L26 12 L35 20"
          stroke="#4A6741"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20 34 L26 40 L32 34"
          stroke="#16120E"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.22"
        />
      </svg>

      {/* Center content */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          position: "relative",
        }}
      >
        {/* Mark */}
        <svg width="68" height="68" viewBox="0 0 52 52" fill="none">
          <path
            d="M26 40 L26 12"
            stroke="#16120E"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M17 20 L26 12 L35 20"
            stroke="#4A6741"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M20 34 L26 40 L32 34"
            stroke="#16120E"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.22"
          />
        </svg>

        {/* Wordmark */}
        <div
          style={{
            marginTop: 30,
            fontSize: 100,
            letterSpacing: -3,
            color: "#16120E",
            lineHeight: 1,
            whiteSpace: "nowrap",
            display: "flex",
          }}
        >
          <span style={{ fontWeight: 300 }}>tibia</span>
          <span style={{ fontWeight: 500, color: "#4A6741" }}>rise</span>
        </div>

        {/* Divider */}
        <div
          style={{
            marginTop: 18,
            width: 56,
            height: 1.5,
            background: "#4A6741",
            opacity: 0.4,
            borderRadius: 2,
          }}
        />

        {/* Tagline */}
        <div
          style={{
            marginTop: 22,
            fontSize: 24,
            fontWeight: 300,
            color: "#48443E",
            letterSpacing: -0.2,
            textAlign: "center",
            lineHeight: 1.55,
            maxWidth: 580,
          }}
        >
          Discover a new level of immersion in Tibia.
        </div>
      </div>

      {/* URL — bottom right */}
      <div
        style={{
          position: "absolute",
          bottom: 52,
          right: 68,
          fontSize: 15,
          color: "#8C887F",
          letterSpacing: "0.06em",
        }}
      >
        tibiarise.app
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "DM Sans", data: dmSansLight, style: "normal", weight: 300 },
        { name: "DM Sans", data: dmSansMedium, style: "normal", weight: 500 },
      ],
    },
  );
}
