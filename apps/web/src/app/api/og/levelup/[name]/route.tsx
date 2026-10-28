import { ImageResponse } from "next/og";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";
import { type BadgeTier, calculateBadges } from "@/utils/calculate-badges";

const TIER_LABEL: Record<BadgeTier, string> = {
  none: "",
  novato: "Novato",
  cacador: "Caçador",
  veterano: "Veterano",
  mestre: "Mestre",
  lendario: "Lendário",
};

const TIER_ORDER: BadgeTier[] = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];

/** 1200×630 card for Discord when a character levels up. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const profile = await getCharacterProfile(decodeURIComponent(name));
  if (!profile) {
    return new Response("Not found", { status: 404 });
  }

  const payload = buildOverlayPayload(profile);
  const last30 = profile.experienceTable.slice(0, 30);
  const average = last30.length
    ? Math.round(
        last30.reduce((sum, day) => sum + day.experience, 0) / last30.length,
      )
    : 0;
  const top = calculateBadges(profile)
    .filter((badge) => badge.tier !== "none")
    .sort((a, b) => TIER_ORDER.indexOf(b.tier) - TIER_ORDER.indexOf(a.tier))[0];
  const frameColor = top ? "#8C8DFF" : "#34363C";
  const fmt = (value: number) => value.toLocaleString("pt-BR");

  return new ImageResponse(
    <div
      style={{
        width: 1200,
        height: 630,
        display: "flex",
        background: "#0D0E10",
        color: "#F2F2EF",
        fontFamily: "sans-serif",
        padding: 64,
        gap: 56,
        alignItems: "center",
      }}
    >
      <div
        style={{
          width: 220,
          height: 220,
          borderRadius: 999,
          border: `12px solid ${frameColor}`,
          background: "#16171A",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 72,
          color: "#A9AAFF",
        }}
      >
        {payload.name.charAt(0).toUpperCase()}
      </div>
      <div
        style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1 }}
      >
        <div style={{ display: "flex", fontSize: 22, color: "#A9AAFF" }}>
          {`Level up · ${new Date().toLocaleDateString("pt-BR")}`}
        </div>
        <div style={{ display: "flex", fontSize: 40, fontWeight: 600 }}>
          {payload.name}
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
          <span style={{ fontSize: 156, fontWeight: 600, lineHeight: 1 }}>
            {fmt(payload.level)}
          </span>
          <span
            style={{ fontSize: 28, color: "#9A9DA5" }}
          >{`próximo: ${fmt(payload.goal.level)}`}</span>
        </div>
        <div style={{ display: "flex", gap: 16 }}>
          {[
            {
              label: "XP no dia",
              value: payload.lastDayXp === null ? "—" : fmt(payload.lastDayXp),
            },
            { label: "Média 30 dias", value: fmt(average) },
            {
              label: "Dias até a meta",
              value: payload.goal.days === null ? "—" : fmt(payload.goal.days),
            },
          ].map((block) => (
            <div
              key={block.label}
              style={{
                display: "flex",
                flexDirection: "column",
                padding: "14px 18px",
                borderRadius: 20,
                background: "#16171A",
                flex: 1,
              }}
            >
              <span style={{ fontSize: 16, color: "#9A9DA5" }}>
                {block.label}
              </span>
              <span style={{ fontSize: 28, fontWeight: 600 }}>
                {block.value}
              </span>
            </div>
          ))}
        </div>
        {top && (
          <div style={{ display: "flex", fontSize: 20, color: "#A9AAFF" }}>
            {`${TIER_LABEL[top.tier]} · conquista`}
          </div>
        )}
      </div>
    </div>,
    { width: 1200, height: 630 },
  );
}
