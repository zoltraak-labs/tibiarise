import { petSprite } from "@tibiarise/shared";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { getEvolutionCard } from "@/domains/pet/evolution-card";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { prisma } from "@/lib/db";
import type { StripKey } from "@/lib/riselings/strips.generated";
import { loadAlloFonts as loadShareFonts } from "../../_lib/fonts";
import { firstFrame } from "../../_lib/pet-sprite";
import {
  BRAND,
  DISPLAY,
  GOLD,
  MUTED,
  resolveShareLocale,
  SHARE_HEIGHT,
  SHARE_WIDTH,
  ShareCanvas,
  ShareLogo,
  shareDate,
  shareNumber,
  vocationColors,
} from "../../_lib/share-card";

/** The evolution card to send on Discord: 1200×630, one per main character. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  if (!isRiselingsEnabled()) return new Response("Not found", { status: 404 });
  const { name } = await params;
  const locale = resolveShareLocale(request);
  const [card, fonts, t, tr] = await Promise.all([
    getEvolutionCard(prisma, decodeURIComponent(name)),
    loadShareFonts(),
    getTranslations({ locale, namespace: "Riselings.card" }),
    getTranslations({ locale, namespace: "Riselings" }),
  ]);
  if (!card) return new Response("Not found", { status: 404 });

  const key = petSprite({
    species: card.species,
    stage: card.stage,
    aura: card.aura,
  }).key as StripKey;
  const sprite = await firstFrame(key, new URL(request.url).origin, 320);
  const colors = vocationColors(card.vocation);
  const SPRITE = 320;
  const label = card.name || tr(`species.${card.species}.name`);
  // The name the owner gave wins over the form's name.
  const stageName = card.name
    ? card.name
    : card.stage === "young"
      ? tr(`species.${card.species}.young`)
      : card.stage === "adult"
        ? tr(`species.${card.species}.adult`)
        : label;

  return new ImageResponse(
    <ShareCanvas
      glow={`radial-gradient(60% 90% at 78% 40%, ${colors.tint}, transparent 70%)`}
      gridAt="80% 40%"
      gridAlpha={0.05}
    >
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <ShareLogo />
        <span style={{ fontSize: 20, color: MUTED }}>
          {t("eyebrow", { date: shareDate(new Date(), locale) })}
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <span style={{ fontSize: 20, color: colors.text }}>
            {t("owner", {
              character: card.character,
              vocation: card.vocation ?? "",
              world: card.world,
            })}
          </span>
          <span
            style={{
              ...DISPLAY,
              fontSize: 84,
              fontWeight: 600,
              letterSpacing: "-0.02em",
              lineHeight: 1.05,
              marginTop: 8,
            }}
          >
            {stageName}
          </span>
          <span style={{ fontSize: 34, color: card.aura ? GOLD : BRAND }}>
            {t("reached", { level: card.level })}
          </span>
          <div style={{ display: "flex", gap: 40, marginTop: 28 }}>
            <Stat
              label={t("days")}
              value={shareNumber(card.daysSinceEgg, locale)}
            />
            <Stat
              label={t("sparks")}
              value={shareNumber(card.sparks, locale)}
            />
            <Stat
              label={t("next")}
              value={
                card.next
                  ? t("nextValue", {
                      stage: tr(`stage.${card.next.stage}`),
                      level: card.next.level,
                    })
                  : t("max")
              }
            />
          </div>
        </div>
        {sprite && (
          // A plain data URI: Satori cannot fetch from the app's own origin in dev.
          // biome-ignore lint/performance/noImgElement: Satori renders plain img
          <img src={sprite} width={SPRITE} height={SPRITE} alt="" />
        )}
      </div>
      <div style={{ display: "flex", height: 1 }} />
    </ShareCanvas>,
    {
      width: SHARE_WIDTH,
      height: SHARE_HEIGHT,
      fonts: fonts.length ? fonts : undefined,
      headers: {
        // s-maxage lets the Vercel CDN keep the image; max-age alone only reaches
        // browsers, so every crawler fetch rendered the PNG again.
        "Cache-Control":
          "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400",
      },
    },
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <span style={{ fontSize: 16, color: MUTED }}>{label}</span>
      <span style={{ ...DISPLAY, fontSize: 36, fontWeight: 600 }}>{value}</span>
    </div>
  );
}
