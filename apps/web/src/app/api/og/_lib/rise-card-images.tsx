import type { ReactNode } from "react";
import type { RiseCardData, WeeklyRecap } from "@/domains/rise-card";
import { riseCardArtUri, vocationGlow } from "@/domains/rise-card/art";
import type { BadgeTier } from "@/utils/calculate-badges";
import {
  BG,
  DISPLAY,
  GOLD,
  INK,
  MUTED,
  INTL as SHARE_INTL,
  type ShareLocale,
  ShareLogo,
  Spark,
  shareCompact,
  shareDate,
} from "./share-card";

/**
 * Share images for the RiseCard: the card (1080×1350), the live signature
 * (1200×300 and a 468×60 forum strip) and the weekly recap (1080×1920).
 * Satori has no blend modes, so the holo is frozen at one flattering angle:
 * metal foil, a soft rainbow sheen, a corner glare and a few glints.
 */

export const CARD_IMAGE = { width: 1080, height: 1350 } as const;
export const RECAP_IMAGE = { width: 1080, height: 1920 } as const;
export const SIGNATURE_IMAGE = {
  banner: { width: 1200, height: 300 },
  forum: { width: 468, height: 60 },
} as const;

/** The same metals as the web foil (rise-card.module.css). */
const FOIL: Record<BadgeTier, [string, string, string, string]> = {
  none: ["#4a4d55", "#b9bdc6", "#6b6f78", "#e4e6ea"],
  novato: ["#7a4a25", "#f0c29b", "#b0703f", "#ffe2c8"],
  cacador: ["#7e8898", "#ffffff", "#a9b3c1", "#e6eaf0"],
  veterano: ["#b97c16", "#fff0b0", "#e0a42f", "#ffe07a"],
  mestre: ["#3b5bd6", "#d9f0ff", "#5b8cf5", "#b7d7ff"],
  lendario: ["#ff8a4c", "#ffd25e", "#3ccb7f", "#ff6fb5"],
};

function foilGradient(tier: BadgeTier) {
  const [a, b, c, d] = FOIL[tier];
  return `linear-gradient(125deg, ${a} 0%, ${b} 14%, ${c} 28%, ${d} 42%, ${a} 56%, ${b} 70%, ${c} 84%, ${d} 100%)`;
}

const SHEEN =
  "linear-gradient(118deg, rgba(255,120,120,0) 18%, rgba(255,210,120,0.16) 30%, rgba(120,255,200,0.14) 38%, rgba(140,160,255,0.16) 46%, rgba(255,120,220,0.12) 54%, rgba(255,120,220,0) 66%)";
const GLARE =
  "radial-gradient(circle at 22% 14%, rgba(255,255,255,0.32), rgba(255,255,255,0.06) 32%, rgba(255,255,255,0) 60%)";

type Labels = {
  tiers: Record<BadgeTier, string>;
  record: string;
  recordOn: (day: string) => string;
  noRecord: string;
  average: string;
  averageNote: (active: number, observed: number) => string;
  streak: string;
  days: (n: number) => string;
  nextLevel: string;
  yesterday: string;
  flavor: (n: number) => string;
  recapTitle: string;
  levels: (n: number) => string;
  weekXp: (xp: string) => string;
  weekXpOnly: (level: number) => string;
  bestDay: string;
  losses: string;
  activeDays: string;
  none: string;
};

export const RISE_CARD_LABELS: Record<ShareLocale, Labels> = {
  pt: {
    tiers: {
      none: "Iniciante",
      novato: "Novato",
      cacador: "Caçador",
      veterano: "Veterano",
      mestre: "Mestre",
      lendario: "Lendário",
    },
    record: "Recorde pessoal",
    recordOn: (day) => `Em ${day}`,
    noRecord: "Ainda sem recorde",
    average: "Média de 30 dias",
    averageNote: (a, o) => `Upou em ${a} de ${o} server saves`,
    streak: "streak",
    days: (n) => `${n} ${n === 1 ? "dia" : "dias"}`,
    nextLevel: "próximo level",
    yesterday: "ontem",
    flavor: (n) => `${n} server saves acompanhados no tibiarise`,
    recapTitle: "Recap da semana",
    levels: (n) => `${n} ${n === 1 ? "level" : "levels"}`,
    weekXp: (xp) => `${xp} de XP na semana`,
    weekXpOnly: (level) => `de XP na semana · level ${level}`,
    bestDay: "Melhor dia",
    losses: "Dias com morte",
    activeDays: "Dias com hunt",
    none: "nenhum",
  },
  en: {
    tiers: {
      none: "Starter",
      novato: "Novice",
      cacador: "Hunter",
      veterano: "Veteran",
      mestre: "Master",
      lendario: "Legendary",
    },
    record: "Personal record",
    recordOn: (day) => `On ${day}`,
    noRecord: "No record yet",
    average: "30-day average",
    averageNote: (a, o) => `Gained on ${a} of ${o} server saves`,
    streak: "streak",
    days: (n) => `${n} ${n === 1 ? "day" : "days"}`,
    nextLevel: "next level",
    yesterday: "yesterday",
    flavor: (n) => `${n} server saves tracked on tibiarise`,
    recapTitle: "Weekly recap",
    levels: (n) => `${n} ${n === 1 ? "level" : "levels"}`,
    weekXp: (xp) => `${xp} XP this week`,
    weekXpOnly: (level) => `XP this week · level ${level}`,
    bestDay: "Best day",
    losses: "Days with a death",
    activeDays: "Days hunted",
    none: "none",
  },
  es: {
    tiers: {
      none: "Inicial",
      novato: "Novato",
      cacador: "Cazador",
      veterano: "Veterano",
      mestre: "Maestro",
      lendario: "Legendario",
    },
    record: "Récord personal",
    recordOn: (day) => `El ${day}`,
    noRecord: "Aún sin récord",
    average: "Media de 30 días",
    averageNote: (a, o) => `Subió en ${a} de ${o} server saves`,
    streak: "racha",
    days: (n) => `${n} ${n === 1 ? "día" : "días"}`,
    nextLevel: "próximo level",
    yesterday: "ayer",
    flavor: (n) => `${n} server saves seguidos en tibiarise`,
    recapTitle: "Resumen de la semana",
    levels: (n) => `${n} ${n === 1 ? "level" : "levels"}`,
    weekXp: (xp) => `${xp} de XP en la semana`,
    weekXpOnly: (level) => `de XP en la semana · level ${level}`,
    bestDay: "Mejor día",
    losses: "Días con muerte",
    activeDays: "Días de hunt",
    none: "ninguno",
  },
  pl: {
    tiers: {
      none: "Początkujący",
      novato: "Nowicjusz",
      cacador: "Łowca",
      veterano: "Weteran",
      mestre: "Mistrz",
      lendario: "Legenda",
    },
    record: "Rekord osobisty",
    recordOn: (day) => `${day}`,
    noRecord: "Jeszcze bez rekordu",
    average: "Średnia z 30 dni",
    averageNote: (a, o) => `Wzrost w ${a} z ${o} server save'ów`,
    streak: "seria",
    days: (n) => `${n} ${polishPlural(n, "dzień", "dni", "dni")}`,
    nextLevel: "następny level",
    yesterday: "wczoraj",
    flavor: (n) => `${n} server save'ów z rzędu w tibiarise`,
    recapTitle: "Podsumowanie tygodnia",
    levels: (n) => `${n} ${polishPlural(n, "level", "levele", "leveli")}`,
    weekXp: (xp) => `${xp} XP w tym tygodniu`,
    weekXpOnly: (level) => `XP w tym tygodniu · level ${level}`,
    bestDay: "Najlepszy dzień",
    losses: "Dni ze śmiercią",
    activeDays: "Dni huntowania",
    none: "brak",
  },
};

/** Polish plural: 1 → one, 2–4 (not 12–14) → few, otherwise many. */
function polishPlural(n: number, one: string, few: string, many: string) {
  if (n === 1) return one;
  const tens = n % 100;
  const units = n % 10;
  if (units >= 2 && units <= 4 && (tens < 12 || tens > 14)) return few;
  return many;
}

/** Satori fetches images by absolute URL; legacy photos are site-relative. */
export function absoluteImage(url: string | null, origin: string) {
  if (!url) return null;
  return url.startsWith("/") ? `${origin}${url}` : url;
}

export type RiseCardArt = { card: string; square: string };

const PHOTO_SIZE = {
  card: { width: 760, height: 1060 },
  square: { width: 360, height: 360 },
} as const;

/**
 * The art for the share images, as data URIs. Satori cannot decode WebP,
 * which is how character photos are stored, so a photo is fetched and
 * re-encoded to PNG at the size it is drawn. Without a photo, or when the
 * photo can't be loaded, the vocation art stands in.
 */
export async function resolveRiseCardArt(
  data: RiseCardData,
  origin: string,
  variants: readonly (keyof RiseCardArt)[] = ["card", "square"],
): Promise<RiseCardArt> {
  const fallback: RiseCardArt = {
    card: riseCardArtUri(data.vocationKey),
    square: riseCardArtUri(data.vocationKey, {
      width: 300,
      height: 300,
      centerY: 0.5,
      scale: 0.32,
      mist: false,
    }),
  };
  const url = absoluteImage(data.avatarUrl, origin);
  if (!url) return fallback;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return fallback;
    const source = Buffer.from(await response.arrayBuffer());
    const { default: sharp } = await import("sharp");
    // Only the variants the image draws are encoded; each one costs real
    // CPU on a serverless function, and the card route has a time limit.
    const art = { ...fallback };
    await Promise.all(
      variants.map(async (variant) => {
        const png = await sharp(source)
          .resize({ ...PHOTO_SIZE[variant], fit: "cover", position: "centre" })
          .png({ compressionLevel: 3 })
          .toBuffer();
        art[variant] = `data:image/png;base64,${png.toString("base64")}`;
      }),
    );
    return art;
  } catch {
    return fallback;
  }
}

function Energy({
  count,
  color,
  size,
}: {
  count: number;
  color: string;
  size: number;
}) {
  return (
    <div style={{ display: "flex", gap: size * 0.2 }}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          style={{
            width: size,
            height: size,
            borderRadius: 999,
            backgroundImage: `radial-gradient(circle at 35% 30%, #ffffff 0%, ${index === 0 ? color : "#c9ccd4"} 60%, ${index === 0 ? "#1a1b22" : "#6c707a"} 100%)`,
            boxShadow: "0 0 0 2px rgba(255,255,255,0.5)",
          }}
        />
      ))}
    </div>
  );
}

function Move({
  energy,
  color,
  name,
  note,
  value,
}: {
  energy: number;
  color: string;
  name: string;
  note: string;
  value: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 22,
        padding: "18px 24px",
        borderRadius: 22,
        backgroundImage:
          "linear-gradient(180deg, rgba(10,11,16,0.7), rgba(10,11,16,0.86))",
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.12)",
      }}
    >
      <Energy count={energy} color={color} size={30} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <span
          style={{
            ...DISPLAY,
            fontWeight: 600,
            fontSize: 34,
            letterSpacing: "-0.01em",
          }}
        >
          {name}
        </span>
        <span style={{ fontSize: 20, color: "rgba(242,242,239,0.74)" }}>
          {note}
        </span>
      </div>
      <span
        style={{
          ...DISPLAY,
          fontWeight: 600,
          fontSize: 52,
          letterSpacing: "-0.02em",
        }}
      >
        {value}
      </span>
    </div>
  );
}

function Stage({
  width,
  height,
  glow,
  children,
}: {
  width: number;
  height: number;
  glow: string;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        backgroundColor: BG,
        backgroundImage: `radial-gradient(70% 45% at 50% 30%, ${glow}33, transparent 70%), radial-gradient(60% 40% at 50% 100%, rgba(246,211,101,0.10), transparent 70%)`,
        color: INK,
        fontFamily: "Allo",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {children}
    </div>
  );
}

/** 1080×1350: the card on a dark stage, the logo under it. */
export function CardImage({
  data,
  locale,
  art,
  petSprite,
}: {
  data: RiseCardData;
  locale: ShareLocale;
  art: RiseCardArt;
  /** The owner's pet in the corner, as a data URI, when it may show on cards. */
  petSprite?: string | null;
}) {
  const l = RISE_CARD_LABELS[locale];
  const color = vocationGlow(data.vocationKey);
  const width = 820;
  const height = Math.round((width * 88) / 63);
  const rimX = Math.round(width * 0.044);
  const rimY = Math.round(height * 0.036);
  const innerW = width - rimX * 2;
  const innerH = height - rimY * 2;

  return (
    <Stage width={CARD_IMAGE.width} height={CARD_IMAGE.height} glow={color}>
      <div
        style={{
          marginTop: 40,
          width,
          height,
          position: "relative",
          display: "flex",
          borderRadius: 36,
          backgroundImage: foilGradient(data.tier),
          boxShadow: "0 40px 80px -30px rgba(0,0,0,0.8)",
        }}
      >
        {petSprite && (
          // biome-ignore lint/performance/noImgElement: Satori renders plain img
          <img
            src={petSprite}
            width={192}
            height={192}
            alt=""
            style={{ position: "absolute", right: -48, bottom: -36 }}
          />
        )}
        <div
          style={{
            position: "absolute",
            left: rimX,
            top: rimY,
            width: innerW,
            height: innerH,
            display: "flex",
            borderRadius: 22,
            overflow: "hidden",
            backgroundColor: "#090a0f",
            boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.18)",
          }}
        >
          {/* biome-ignore lint/performance/noImgElement: Satori renders plain img */}
          <img
            src={art.card}
            width={innerW}
            height={innerH}
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              objectFit: "cover",
            }}
            alt=""
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: innerW,
              height: innerH,
              backgroundImage:
                "linear-gradient(180deg, rgba(5,6,10,0.45) 0%, rgba(5,6,10,0) 20%, rgba(5,6,10,0) 42%, rgba(5,6,10,0.9) 100%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: innerW,
              height: innerH,
              display: "flex",
              flexDirection: "column",
              padding: "34px 36px 30px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span
                style={{
                  display: "flex",
                  padding: "6px 16px",
                  borderRadius: 999,
                  backgroundImage: `linear-gradient(180deg, ${FOIL[data.tier][3]}, ${FOIL[data.tier][1]})`,
                  color: "#101114",
                  fontSize: 20,
                  fontWeight: 600,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                }}
              >
                {l.tiers[data.tier]}
              </span>
              <span
                style={{
                  ...DISPLAY,
                  flex: 1,
                  fontWeight: 600,
                  fontSize: data.name.length > 18 ? 40 : 50,
                  letterSpacing: "-0.02em",
                  textShadow: "0 3px 0 rgba(0,0,0,0.45)",
                }}
              >
                {data.name}
              </span>
              <span style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                <span
                  style={{
                    fontSize: 20,
                    fontWeight: 600,
                    color: FOIL[data.tier][3],
                  }}
                >
                  LV
                </span>
                <span style={{ ...DISPLAY, fontWeight: 600, fontSize: 50 }}>
                  {data.level}
                </span>
              </span>
            </div>
            <span
              style={{
                marginTop: 8,
                fontSize: 24,
                color: "rgba(242,242,239,0.85)",
              }}
            >
              {[data.vocation, data.world].filter(Boolean).join(" · ")}
            </span>
            <div style={{ flex: 1, display: "flex" }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <Move
                energy={2}
                color={color}
                name={l.record}
                note={
                  data.record
                    ? l.recordOn(
                        shareDate(`${data.record.day}T12:00:00Z`, locale),
                      )
                    : l.noRecord
                }
                value={data.record ? shareCompact(data.record.xp, locale) : "—"}
              />
              <Move
                energy={3}
                color={color}
                name={l.average}
                note={l.averageNote(data.activeDays, data.observedDays)}
                value={shareCompact(data.average30, locale)}
              />
            </div>
            <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
              {[
                [l.streak, l.days(data.streak)],
                [l.nextLevel, `${data.percentToNext}%`],
              ].map(([label, value]) => (
                <div
                  key={label}
                  style={{
                    flex: 1,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 22px",
                    borderRadius: 999,
                    backgroundColor: "rgba(242,242,239,0.92)",
                    color: "#15161b",
                    fontSize: 22,
                  }}
                >
                  <span style={{ color: "#4b4e57" }}>{label}</span>
                  <span style={{ fontWeight: 600 }}>{value}</span>
                </div>
              ))}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 14,
                fontSize: 18,
                color: "rgba(242,242,239,0.72)",
              }}
            >
              {/* Allo has no ★ glyph: rarity stars are drawn as sparks. */}
              <div style={{ display: "flex", gap: 6 }}>
                {Array.from({ length: Math.max(1, data.stars) }, (_, index) => (
                  <Spark key={index} size={20} color={FOIL[data.tier][3]} />
                ))}
              </div>
              <span>{l.flavor(data.trackedDays)}</span>
            </div>
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width,
            height,
            borderRadius: 36,
            backgroundImage: `${GLARE}, ${SHEEN}`,
          }}
        />
        {[
          [0.12, 0.24, 30],
          [0.84, 0.2, 22],
          [0.7, 0.3, 16],
          [0.1, 0.48, 18],
          [0.9, 0.5, 26],
        ].map(([x, y, size]) => (
          <div
            key={`${x}-${y}`}
            style={{
              position: "absolute",
              left: width * x,
              top: height * y,
              display: "flex",
            }}
          >
            <Spark size={size} color="rgba(255,255,255,0.9)" />
          </div>
        ))}
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 28,
          left: 0,
          width: CARD_IMAGE.width,
          display: "flex",
          justifyContent: "center",
        }}
      >
        <ShareLogo />
      </div>
    </Stage>
  );
}

/** 1200×300 banner, or the 468×60 forum strip with `size="forum"`. */
export function SignatureImage({
  data,
  locale,
  art,
  size,
}: {
  data: RiseCardData;
  locale: ShareLocale;
  art: RiseCardArt;
  size: keyof typeof SIGNATURE_IMAGE;
}) {
  const l = RISE_CARD_LABELS[locale];
  const { width, height } = SIGNATURE_IMAGE[size];
  const forum = size === "forum";
  const s = forum ? 0.2 : 1;
  const rim = forum ? 2 : 5;
  const yesterday =
    data.lastDayXp === null ? "—" : shareCompact(data.lastDayXp, locale);

  return (
    <div
      style={{
        width,
        height,
        position: "relative",
        display: "flex",
        borderRadius: forum ? 8 : 26,
        backgroundImage: foilGradient(data.tier),
        color: INK,
        fontFamily: "Allo",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: rim,
          top: rim,
          width: width - rim * 2,
          height: height - rim * 2,
          display: "flex",
          alignItems: "center",
          gap: forum ? 10 : 40,
          padding: forum ? "0 10px" : "0 48px",
          borderRadius: forum ? 6 : 22,
          backgroundImage: `${SHEEN}, linear-gradient(100deg, #12131a 0%, #191a24 60%, #241d0d 100%)`,
        }}
      >
        <div
          style={{
            width: forum ? 40 : 190,
            height: forum ? 40 : 190,
            display: "flex",
            borderRadius: 999,
            overflow: "hidden",
            border: `${forum ? 2 : 5}px solid ${FOIL[data.tier][1]}`,
          }}
        >
          {/* biome-ignore lint/performance/noImgElement: Satori renders plain img */}
          <img
            src={art.square}
            width={forum ? 36 : 180}
            height={forum ? 36 : 180}
            style={{ objectFit: "cover" }}
            alt=""
          />
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            gap: forum ? 2 : 14,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: forum ? 6 : 16,
            }}
          >
            <span
              style={{
                ...DISPLAY,
                fontWeight: 600,
                fontSize: forum ? 16 : data.name.length > 16 ? 46 : 62,
                letterSpacing: "-0.02em",
              }}
            >
              {data.name}
            </span>
            {!forum && (
              <span
                style={{
                  fontSize: 24,
                  fontWeight: 600,
                  letterSpacing: "0.1em",
                  textTransform: "uppercase",
                  color: FOIL[data.tier][1],
                }}
              >
                {l.tiers[data.tier]}
              </span>
            )}
          </div>
          {!forum && (
            <div
              style={{
                display: "flex",
                height: 16,
                borderRadius: 99,
                backgroundColor: "rgba(255,255,255,0.1)",
              }}
            >
              <div
                style={{
                  width: `${data.percentToNext}%`,
                  height: 16,
                  borderRadius: 99,
                  backgroundImage: "linear-gradient(90deg, #7be0b0, #f6d365)",
                }}
              />
            </div>
          )}
          <span style={{ fontSize: forum ? 11 : 28, color: MUTED }}>
            {`${l.yesterday} `}
            <span
              style={{
                color: "#7be0b0",
                marginLeft: 6 * s,
                marginRight: 6 * s,
              }}
            >
              {yesterday}
            </span>
            {` · ${l.streak} ${data.streak}${forum ? "" : ` · ${data.world}`}`}
          </span>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
          }}
        >
          <span
            style={{
              ...DISPLAY,
              fontWeight: 600,
              fontSize: forum ? 22 : 92,
              lineHeight: 1,
            }}
          >
            {data.level}
          </span>
          {!forum && (
            <span
              style={{
                fontSize: 22,
                color: MUTED,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
              }}
            >
              level
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** 1080×1920 story: levels gained, the week's bars and three highlights. */
export function RecapImage({
  data,
  recap,
  locale,
  art,
  narration,
}: {
  data: RiseCardData;
  recap: WeeklyRecap;
  locale: ShareLocale;
  art: RiseCardArt;
  /** The pet telling the week in the first person plural, when it may show. */
  narration?: { text: string; by: string; sprite: string | null } | null;
}) {
  const l = RISE_CARD_LABELS[locale];
  const color = vocationGlow(data.vocationKey);
  const max = Math.max(1, ...recap.days.map((day) => day.xp));
  const min = Math.min(0, ...recap.days.map((day) => day.xp));
  const chartHeight = 520;
  const zeroY = (max / (max - min)) * chartHeight;
  const weekday = new Intl.DateTimeFormat(SHARE_INTL[locale], {
    weekday: "short",
    timeZone: "UTC",
  });
  const range = `${shareDate(`${recap.from}T12:00:00Z`, locale, false)} – ${shareDate(`${recap.to}T12:00:00Z`, locale, false)}`;
  const highlights: Array<[string, string]> = [
    [
      l.bestDay,
      recap.best
        ? `${weekday.format(new Date(`${recap.best.day}T12:00:00Z`)).replace(".", "")} · +${shareCompact(recap.best.xp, locale)}`
        : l.none,
    ],
    [l.activeDays, `${recap.activeDays}/${recap.days.length}`],
    [l.losses, recap.losses ? String(recap.losses) : l.none],
  ];

  return (
    <Stage width={RECAP_IMAGE.width} height={RECAP_IMAGE.height} glow={color}>
      <div
        style={{
          width: RECAP_IMAGE.width,
          height: RECAP_IMAGE.height,
          display: "flex",
          flexDirection: "column",
          padding: "110px 90px 90px",
          gap: 40,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
          <div
            style={{
              width: 120,
              height: 120,
              display: "flex",
              borderRadius: 999,
              overflow: "hidden",
              border: `5px solid ${FOIL[data.tier][1]}`,
            }}
          >
            {/* biome-ignore lint/performance/noImgElement: Satori renders plain img */}
            <img
              src={art.square}
              width={110}
              height={110}
              style={{ objectFit: "cover" }}
              alt=""
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{
                fontSize: 28,
                color: GOLD,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
              }}
            >
              {l.recapTitle}
            </span>
            <span
              style={{
                ...DISPLAY,
                fontWeight: 600,
                fontSize: 54,
                letterSpacing: "-0.02em",
              }}
            >
              {data.name}
            </span>
            <span style={{ fontSize: 28, color: MUTED }}>{range}</span>
          </div>
        </div>

        {narration && (
          <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
            {narration.sprite && (
              // biome-ignore lint/performance/noImgElement: Satori renders plain img
              <img src={narration.sprite} width={160} height={160} alt="" />
            )}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 8,
                flex: 1,
                maxWidth: 740,
              }}
            >
              <span style={{ fontSize: 34, lineHeight: 1.3 }}>
                {narration.text}
              </span>
              <span style={{ fontSize: 24, color: MUTED }}>{narration.by}</span>
            </div>
          </div>
        )}

        <div
          style={{ display: "flex", flexDirection: "column", marginTop: 30 }}
        >
          {/* Under the clipped gradient Allo Display's "+" may lose its vertical
              stroke and reads as a minus, so the sign is drawn on its own,
              in solid gold and in Allo. */}
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {(recap.levelsGained > 0 || recap.xp > 0) && (
              <span
                style={{
                  fontFamily: "Allo",
                  fontWeight: 600,
                  fontSize: 150,
                  lineHeight: 1,
                  color: GOLD,
                }}
              >
                +
              </span>
            )}
            {recap.levelsGained === 0 && recap.xp < 0 && (
              <span
                style={{
                  fontFamily: "Allo",
                  fontWeight: 600,
                  fontSize: 150,
                  lineHeight: 1,
                  color: "#ff8a7a",
                }}
              >
                −
              </span>
            )}
            <span
              style={{
                ...DISPLAY,
                fontWeight: 600,
                fontSize: 200,
                lineHeight: 0.9,
                letterSpacing: "-0.04em",
                backgroundImage:
                  "linear-gradient(100deg, #fff1b8, #f6d365 30%, #ffd1f0 55%, #b8d8ff 80%, #fff1b8)",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              {recap.levelsGained > 0
                ? l.levels(recap.levelsGained)
                : shareCompact(Math.abs(recap.xp), locale)}
            </span>
          </div>
          <span style={{ marginTop: 20, fontSize: 36, color: MUTED }}>
            {recap.levelsGained > 0
              ? `${recap.levelFrom} → ${recap.levelTo} · ${l.weekXp(shareCompact(recap.xp, locale))}`
              : l.weekXpOnly(recap.levelTo)}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
            marginTop: 30,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 22,
              height: chartHeight,
              position: "relative",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 0,
                top: zeroY,
                width: RECAP_IMAGE.width - 180,
                height: 2,
                backgroundColor: "rgba(255,255,255,0.18)",
              }}
            />
            {recap.days.map((day) => {
              const top =
                day.xp >= 0
                  ? zeroY - (day.xp / (max - min)) * chartHeight
                  : zeroY;
              const barHeight = Math.max(
                6,
                (Math.abs(day.xp) / (max - min)) * chartHeight,
              );
              const best = recap.best?.day === day.day;
              return (
                <div
                  key={day.day}
                  style={{
                    flex: 1,
                    height: chartHeight,
                    position: "relative",
                    display: "flex",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      top,
                      width: "100%",
                      height: barHeight,
                      borderRadius: 14,
                      backgroundImage:
                        day.xp < 0
                          ? "linear-gradient(180deg, #ff8a7a, #c4473a)"
                          : best
                            ? "linear-gradient(180deg, #fff1b8, #f6a93b)"
                            : "linear-gradient(180deg, rgba(123,224,176,0.95), rgba(60,203,127,0.6))",
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: 22 }}>
            {recap.days.map((day) => (
              <div
                key={day.day}
                style={{
                  flex: 1,
                  display: "flex",
                  justifyContent: "center",
                  fontSize: 26,
                  color: MUTED,
                }}
              >
                {weekday
                  .format(new Date(`${day.day}T12:00:00Z`))
                  .replace(".", "")}
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
            marginTop: "auto",
          }}
        >
          {highlights.map(([label, value]) => (
            <div
              key={label}
              style={{
                display: "flex",
                justifyContent: "space-between",
                padding: "26px 32px",
                borderRadius: 26,
                backgroundColor: "rgba(255,255,255,0.05)",
                boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.07)",
                fontSize: 34,
              }}
            >
              <span style={{ color: MUTED }}>{label}</span>
              <span style={{ fontWeight: 600 }}>{value}</span>
            </div>
          ))}
        </div>

        <div
          style={{ display: "flex", justifyContent: "center", marginTop: 20 }}
        >
          <ShareLogo />
        </div>
      </div>
    </Stage>
  );
}
