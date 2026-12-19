import { ImageResponse } from "next/og";
import { calendarDay } from "@/lib/format";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";
import type { BadgeTier } from "@/utils/calculate-badges";
import { loadAlloFonts as loadShareFonts } from "../../_lib/fonts";
import {
  alpha,
  DISPLAY,
  GOLD,
  MUTED,
  resolveShareLocale,
  SHARE_HEIGHT,
  SHARE_WIDTH,
  ShareCanvas,
  ShareFrame,
  type ShareLocale,
  ShareLogo,
  Spark,
  shareCompact,
  shareDate,
  shareLevel,
  shareNumber,
  vocationColors,
} from "../../_lib/share-card";

const LABELS: Record<
  ShareLocale,
  {
    levelUp: string;
    progress: string;
    from: string;
    dayXp: string;
    average: string;
    perDay: string;
    goal: string;
    days: (n: string) => string;
    tiers: Record<Exclude<BadgeTier, "none">, string>;
  }
> = {
  pt: {
    levelUp: "Level up",
    progress: "Progresso",
    from: "de",
    dayXp: "XP no dia",
    average: "Média em 30 dias",
    perDay: "/dia",
    goal: "Rumo ao",
    days: (n) => `~${n} dias`,
    tiers: {
      novato: "Novato",
      cacador: "Caçador",
      veterano: "Veterano",
      mestre: "Mestre",
      lendario: "Lendário",
    },
  },
  en: {
    levelUp: "Level up",
    progress: "Progress",
    from: "from",
    dayXp: "XP on the day",
    average: "30-day average",
    perDay: "/day",
    goal: "On the way to",
    days: (n) => `~${n} days`,
    tiers: {
      novato: "Novice",
      cacador: "Hunter",
      veterano: "Veteran",
      mestre: "Master",
      lendario: "Legendary",
    },
  },
  es: {
    levelUp: "Level up",
    progress: "Progreso",
    from: "de",
    dayXp: "XP del día",
    average: "Media en 30 días",
    perDay: "/día",
    goal: "Rumbo al",
    days: (n) => `~${n} días`,
    tiers: {
      novato: "Novato",
      cacador: "Cazador",
      veterano: "Veterano",
      mestre: "Maestro",
      lendario: "Legendario",
    },
  },
  pl: {
    levelUp: "Level up",
    progress: "Postęp",
    from: "z",
    dayXp: "XP tego dnia",
    average: "Średnia z 30 dni",
    perDay: "/dzień",
    goal: "W drodze na",
    days: (n) => `~${n} dni`,
    tiers: {
      novato: "Nowicjusz",
      cacador: "Łowca",
      veterano: "Weteran",
      mestre: "Mistrz",
      lendario: "Legenda",
    },
  },
};

const BLOCK = {
  flex: 1,
  display: "flex",
  flexDirection: "column",
  background: "rgba(255,255,255,0.06)",
  borderRadius: 24,
  padding: "18px 22px",
} as const;

/**
 * 1200×630 level-up card (spec §6, ShareCard artboard): logo, "Level up ·
 * date" chip, 220px frame, the level in Allo Display 156px with the level it
 * came from, and XP on the day, 30-day average and days to the next goal.
 * Pass `?locale=pt|en|es|pl`; otherwise Accept-Language decides.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const locale = resolveShareLocale(request);
  const [profile, fonts] = await Promise.all([
    getCharacterProfile(decodeURIComponent(name)),
    loadShareFonts(),
  ]);
  if (!profile) {
    return new Response("Not found", { status: 404 });
  }

  const l = LABELS[locale];
  const payload = buildOverlayPayload(profile);
  const voc = vocationColors(payload.vocation);
  const [latest, previous] = profile.experienceTable;
  const leveledUp = Boolean(
    latest && previous && latest.level > previous.level,
  );
  const last30 = profile.experienceTable.slice(0, 30);
  const average = last30.length
    ? Math.round(
        last30.reduce((sum, day) => sum + day.experience, 0) / last30.length,
      )
    : null;
  const chip = latest
    ? `${leveledUp ? l.levelUp : l.progress} · ${shareDate(calendarDay(latest.day), locale)}`
    : l.progress;
  const subtitle = [payload.name, payload.vocation, payload.world]
    .filter(Boolean)
    .join(" · ");
  const tag =
    payload.frameTier === "none" ? undefined : l.tiers[payload.frameTier];

  const blocks = [
    {
      label: l.dayXp,
      value:
        payload.lastDayXp === null
          ? "—"
          : `${payload.lastDayXp > 0 ? "+" : ""}${shareCompact(payload.lastDayXp, locale)}`,
      color: voc.text,
    },
    {
      label: l.average,
      value:
        average === null ? "—" : `${shareCompact(average, locale)}${l.perDay}`,
    },
    {
      label: `${l.goal} ${shareLevel(payload.goal.level)}`,
      value:
        payload.goal.days === null
          ? "—"
          : l.days(shareNumber(payload.goal.days, locale)),
    },
  ];

  return new ImageResponse(
    <ShareCanvas
      glow={`radial-gradient(70% 100% at 100% 0%, ${alpha(voc.fill, 0.32)}, ${alpha(voc.fill, 0)} 60%), radial-gradient(60% 90% at 0% 100%, ${alpha(GOLD, 0.12)}, ${alpha(GOLD, 0)} 55%)`}
      gridAt="80% 20%"
      gridAlpha={0.06}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <ShareLogo />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 18,
            padding: "8px 18px",
            borderRadius: 999,
            background: alpha(voc.fill, 0.18),
            color: voc.text,
          }}
        >
          <Spark size={16} color={voc.text} />
          {chip}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
        <ShareFrame
          tier={payload.frameTier}
          vocation={payload.vocation}
          name={payload.name}
          size={220}
          tag={tag}
        />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 26, color: MUTED }}>
            {subtitle}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 22,
              marginTop: 6,
            }}
          >
            <span
              style={{
                ...DISPLAY,
                fontSize: 156,
                fontWeight: 600,
                letterSpacing: "-0.03em",
                lineHeight: 0.9,
              }}
            >
              {shareLevel(payload.level)}
            </span>
            {leveledUp && previous && (
              <span
                style={{
                  ...DISPLAY,
                  fontSize: 44,
                  fontWeight: 500,
                  color: MUTED,
                }}
              >
                {`${l.from} ${shareLevel(previous.level)}`}
              </span>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 12 }}>
        {blocks.map((block) => (
          <div key={block.label} style={BLOCK}>
            <span style={{ fontSize: 18, color: MUTED }}>{block.label}</span>
            <span
              style={{
                fontSize: 34,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                color: block.color,
              }}
            >
              {block.value}
            </span>
          </div>
        ))}
      </div>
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
