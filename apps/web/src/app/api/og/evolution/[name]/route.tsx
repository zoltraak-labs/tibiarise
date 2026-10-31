import { petSprite } from "@tibiarise/shared";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { getEvolutionCard } from "@/domains/pet/evolution-card";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { prisma } from "@/lib/db";
import { STRIPS, type StripKey } from "@/lib/riselings/strips.generated";
import {
  BRAND,
  DISPLAY,
  GOLD,
  loadShareFonts,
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
  const stageName =
    card.stage === "young"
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
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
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

/**
 * First frame of a strip as a pixel-exact PNG data URI at `size` px, or null
 * when the strip cannot be loaded (the card then shows no sprite).
 */
async function firstFrame(
  key: StripKey,
  origin: string,
  size: number,
): Promise<string | null> {
  try {
    const response = await fetch(`${origin}/riselings/${key}.png`, {
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return null;
    const { default: sharp } = await import("sharp");
    const source = Buffer.from(await response.arrayBuffer());
    const { frames, cellsWide, cellsHigh } = STRIPS[key];
    const meta = await sharp(source).metadata();
    const frameWidth = Math.floor((meta.width ?? 0) / frames);
    const frameHeight = meta.height ?? 0;
    const png = await sharp(source)
      .extract({ left: 0, top: 0, width: frameWidth, height: frameHeight })
      .resize({
        width: size * cellsWide,
        height: size * cellsHigh,
        kernel: "nearest",
      })
      .png()
      .toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}
