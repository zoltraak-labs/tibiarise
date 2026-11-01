"use client";

import {
  AchievementBadge,
  getVocationFill,
  LogoIcon,
  ProfileFrame,
  VocationAvatar,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import {
  blockScale,
  CORNERS,
  type Corner,
  type LastHunt,
  OVERLAY_BLOCKS,
  type OverlayBlock,
  type OverlayColor,
  type OverlayLayout,
  type OverlayStyle,
} from "@/domains/overlay";
import type { RiseCardData } from "@/domains/rise-card";
import { type AppLocale, formatCompact, formatNumber } from "@/lib/format";
import type { OverlayPayload } from "@/services/overlay/overlay-data";
import { BADGE_GLYPHS } from "@/utils/badge-glyphs";
import type { BadgeId } from "@/utils/calculate-badges";
import { OverlayPet, type OverlayPetData } from "./overlay-pet";
import { LevelBurst, RiseCardBlock } from "./rise-card-scene";

export type OverlayData = OverlayPayload & {
  /** RiseCard numbers, for the card and banner styles. */
  card?: RiseCardData;
  style: OverlayStyle;
  color: OverlayColor;
  /** Background opacity of the glass and solid styles, 0-100. */
  opacity: number;
  blocks: OverlayLayout;
  lastHunt?: LastHunt | null;
  /** The owner's pet, when Riselings are on and it may show on the overlay. */
  pet?: OverlayPetData | null;
};

export const OVERLAY_WIDTH = 1920;
export const OVERLAY_HEIGHT = 1080;

const FIXED_ACCENT: Record<"brand" | "gold" | "green", string> = {
  brand: "#8C8DFF",
  gold: "#F6D365",
  green: "#3CCB7F",
};

export function overlayAccent(color: OverlayColor, vocation?: string | null) {
  if (color === "vocation") return getVocationFill(vocation) ?? "#8C8DFF";
  if (color.startsWith("#")) return color;
  return FIXED_ACCENT[color as keyof typeof FIXED_ACCENT];
}

const DISPLAY = {
  fontFamily: "var(--font-fraunces), Georgia, serif",
  fontVariationSettings: "'SOFT' 100, 'opsz' 144",
} as const;

const MUTED = "#9A9DA5";
const GOLD = "#F6D365";
const EDGE = 40;
/** The middle slots start a quarter of the way in from the top or bottom. */
const MIDDLE = OVERLAY_HEIGHT / 4 + EDGE / 2;
const LEFT: CSSProperties = { left: EDGE, alignItems: "flex-start" };
const RIGHT: CSSProperties = { right: EDGE, alignItems: "flex-end" };
// Top slots stack downward; bottom slots stack upward.
const DOWN = { justifyContent: "flex-start" } as const;
const UP = { justifyContent: "flex-end" } as const;
const POSITION: Record<Corner, CSSProperties> = {
  tl: { top: EDGE, ...LEFT, ...DOWN },
  tr: { top: EDGE, ...RIGHT, ...DOWN },
  ul: { top: MIDDLE, ...LEFT, ...DOWN },
  ur: { top: MIDDLE, ...RIGHT, ...DOWN },
  ll: { bottom: MIDDLE, ...LEFT, ...UP },
  lr: { bottom: MIDDLE, ...RIGHT, ...UP },
  bl: { bottom: EDGE, ...LEFT, ...UP },
  br: { bottom: EDGE, ...RIGHT, ...UP },
};

/**
 * The block background. A browser source in OBS cannot see the game behind
 * it, so glass cannot blur the scene: it reads as glass through a see-through
 * tint, a light rim and a sheen from the top. Solid is an opaque panel.
 */
export function overlaySurface(
  style: OverlayStyle,
  opacity: number,
  accent: string,
): CSSProperties {
  const alpha = Math.min(Math.max(opacity, 0), 100) / 100;
  if (style === "glass") {
    return {
      background: `linear-gradient(180deg, rgba(255,255,255,${0.16 * alpha}) 0%, rgba(255,255,255,${0.04 * alpha}) 42%, rgba(255,255,255,0) 100%), rgba(16,17,20,${0.62 * alpha})`,
      boxShadow: `inset 0 1px 0 rgba(255,255,255,${0.28 * alpha}), 0 0 0 1px rgba(255,255,255,${0.16 * alpha}), 0 18px 48px rgba(0,0,0,${0.3 * alpha}), 0 0 40px ${accent}${Math.round(
        26 * alpha,
      )
        .toString(16)
        .padStart(2, "0")}`,
      backdropFilter: "blur(18px) saturate(160%)",
    };
  }
  if (style === "solid") {
    return {
      background: `rgba(22,23,26,${alpha})`,
      boxShadow: `0 0 0 1px rgba(255,255,255,${0.06 * alpha}), 0 16px 48px rgba(0,0,0,${0.4 * alpha})`,
    };
  }
  return {
    background: "transparent",
    textShadow: "0 2px 12px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.9)",
  };
}

function Big({ color, children }: { color: string; children: ReactNode }) {
  return (
    <div
      style={{
        ...DISPLAY,
        fontSize: 34,
        fontWeight: 600,
        color,
        lineHeight: 1.1,
      }}
    >
      {children}
    </div>
  );
}

/**
 * The 1920×1080 overlay. Each block sits in the corner the streamer chose,
 * at its size; blocks sharing a corner stack. Always rendered on a dark
 * theme; the page around it is transparent in OBS. In the studio preview a
 * block without data shows a placeholder so it can still be placed.
 */
export function OverlayScene({
  data,
  preview = false,
}: {
  data: OverlayData;
  preview?: boolean;
}) {
  const t = useTranslations("Overlay");
  const badges = useTranslations("CharacterPage.header.badges");
  const locale = useLocale() as AppLocale;

  const accent = overlayAccent(data.color, data.vocation);
  const surface = overlaySurface(data.style, data.opacity, accent);
  const minimal = data.style === "minimal";
  const bar = minimal ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.1)";
  const layout = data.blocks;
  // The record rides inside the character bar when both sit in one corner.
  const holoBar = layout.characterBar.variant === "holo";
  const recordInBar =
    !holoBar &&
    layout.characterBar.on &&
    layout.personalRecord.on &&
    layout.characterBar.corner === layout.personalRecord.corner;
  const achievementId = data.latestAchievement?.id as BadgeId | undefined;
  const hunt = data.lastHunt;

  const goal = (
    <div
      style={{ width: 380, padding: "20px 22px", borderRadius: 28, ...surface }}
    >
      <div style={{ fontSize: 16, color: MUTED }}>{t("goalTitle")}</div>
      <div
        style={{
          ...DISPLAY,
          fontSize: 36,
          fontWeight: 600,
          letterSpacing: "-0.02em",
          marginTop: 4,
        }}
      >
        {t("goalHeading", { level: String(data.goal.level) })}
      </div>
      <div
        style={{
          height: 12,
          borderRadius: 999,
          background: bar,
          marginTop: 14,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${data.goal.progress}%`,
            height: "100%",
            borderRadius: 999,
            background: `linear-gradient(90deg, #8C8DFF, ${accent})`,
          }}
        />
      </div>
      <div
        className="flex justify-between"
        style={{ fontSize: 15, color: MUTED, marginTop: 8 }}
      >
        <span>{t("goalRemaining", { count: data.goal.remainingLevels })}</span>
        {data.goal.days !== null && (
          <span>
            {t("goalDays", { days: formatNumber(data.goal.days, locale) })}
          </span>
        )}
      </div>
    </div>
  );

  const showRecordInBar = recordInBar && data.personalRecord;
  const characterBar = (
    <div
      className="flex items-center"
      style={{
        gap: 22,
        padding: "18px 30px 18px 18px",
        borderRadius: 999,
        ...surface,
      }}
    >
      <ProfileFrame tier={data.frameTier} size={104}>
        <VocationAvatar
          vocation={data.vocation}
          name={data.name}
          photoUrl={data.avatarUrl}
          size="fill"
        />
      </ProfileFrame>
      <div className="flex flex-col" style={{ gap: 8, minWidth: 420 }}>
        <div className="flex items-baseline" style={{ gap: 14 }}>
          <span
            style={{
              ...DISPLAY,
              fontSize: 40,
              fontWeight: 600,
              letterSpacing: "-0.02em",
              lineHeight: 1,
            }}
          >
            {data.name}
          </span>
          <span style={{ fontSize: 18, color: MUTED }}>
            {t("vocationWorld", { vocation: data.vocation, world: data.world })}
          </span>
        </div>
        <div className="flex items-center" style={{ gap: 12 }}>
          <span style={{ fontSize: 18, fontWeight: 600 }}>
            {t("levelShort", { level: String(data.level) })}
          </span>
          <span
            className="flex-1 overflow-hidden"
            style={{ height: 10, borderRadius: 999, background: bar }}
          >
            <span
              className="block"
              style={{
                width: `${data.percentToNext}%`,
                height: "100%",
                borderRadius: 999,
                background: accent,
              }}
            />
          </span>
          <span style={{ fontSize: 16, color: MUTED }}>
            {formatNumber(Math.round(data.percentToNext), locale)}%
          </span>
        </div>
      </div>
      {(data.lastDayXp !== null || showRecordInBar) && (
        <>
          <div
            style={{
              width: 1,
              height: 72,
              background: "rgba(255,255,255,0.12)",
            }}
          />
          <div className="flex" style={{ gap: 28 }}>
            {data.lastDayXp !== null && (
              <div>
                <div style={{ fontSize: 15, color: MUTED }}>
                  {t("xpYesterday")}
                </div>
                <Big color={accent}>
                  +{formatCompact(data.lastDayXp, locale)}
                </Big>
              </div>
            )}
            {showRecordInBar && data.personalRecord && (
              <div>
                <div style={{ fontSize: 15, color: MUTED }}>{t("record")}</div>
                <Big color={GOLD}>
                  +{formatCompact(data.personalRecord.xp, locale)}
                </Big>
              </div>
            )}
          </div>
        </>
      )}
      <LogoIcon size={40} className="ml-1.5 shrink-0" />
    </div>
  );

  // In the studio a block without data still shows, dashed, so it can be
  // placed and sized; on stream it stays hidden until there is data.
  const placeholder = (title: string, text: string) => (
    <div
      style={{
        width: 400,
        padding: "18px 22px",
        borderRadius: 28,
        ...surface,
        outline: "2px dashed rgba(255,255,255,0.2)",
        outlineOffset: -2,
      }}
    >
      <div style={{ fontSize: 16, color: MUTED }}>{title}</div>
      <div style={{ fontSize: 20, marginTop: 6, color: "#C9CBD1" }}>{text}</div>
    </div>
  );

  const record = data.personalRecord && (
    <div style={{ padding: "16px 24px", borderRadius: 28, ...surface }}>
      <div style={{ fontSize: 15, color: MUTED }}>{t("record")}</div>
      <Big color={GOLD}>+{formatCompact(data.personalRecord.xp, locale)}</Big>
    </div>
  );

  const achievement = achievementId && data.latestAchievement && (
    <div
      className="flex items-center"
      style={{
        gap: 16,
        padding: "14px 24px 14px 14px",
        borderRadius: 28,
        ...surface,
        ...(minimal
          ? {}
          : {
              boxShadow: `0 0 0 1px rgba(246,211,101,0.35), 0 12px 40px rgba(246,211,101,0.18)`,
            }),
      }}
    >
      <AchievementBadge
        glyph={BADGE_GLYPHS[achievementId]}
        tier={data.latestAchievement.tier}
        size={64}
        label={badges(achievementId)}
      />
      <span>
        <span className="block" style={{ fontSize: 15, color: GOLD }}>
          {t("latestAchievement")}
        </span>
        <span className="block" style={{ fontSize: 24, fontWeight: 600 }}>
          {t("achievementName", {
            name: badges(achievementId),
            tier: t(`tiers.${data.latestAchievement.tier}`),
          })}
        </span>
      </span>
    </div>
  );

  const profitColor = (value: number) => (value < 0 ? "#FF8A7A" : "#3CCB7F");
  const lastHunt = hunt ? (
    <div
      style={{ width: 400, padding: "18px 22px", borderRadius: 28, ...surface }}
    >
      <div className="flex items-baseline justify-between" style={{ gap: 12 }}>
        <span style={{ fontSize: 16, color: MUTED }}>{t("hunt.title")}</span>
        {hunt.minutes !== null && (
          <span style={{ fontSize: 15, color: MUTED }}>
            {t("hunt.duration", {
              hours: Math.floor(hunt.minutes / 60),
              minutes: String(hunt.minutes % 60).padStart(2, "0"),
            })}
          </span>
        )}
      </div>
      <div
        className="truncate"
        style={{
          ...DISPLAY,
          fontSize: 30,
          fontWeight: 600,
          letterSpacing: "-0.02em",
          marginTop: 2,
        }}
      >
        {hunt.name}
      </div>
      <div className="flex" style={{ gap: 28, marginTop: 10 }}>
        {(hunt.xpPerHour ?? hunt.xp) !== null && (
          <div>
            <div style={{ fontSize: 15, color: MUTED }}>
              {hunt.xpPerHour !== null ? t("hunt.xpPerHour") : t("hunt.xp")}
            </div>
            <Big color={accent}>
              +{formatCompact((hunt.xpPerHour ?? hunt.xp) as number, locale)}
            </Big>
          </div>
        )}
        <div>
          <div style={{ fontSize: 15, color: MUTED }}>
            {hunt.profitPerHour !== null
              ? t("hunt.profitPerHour")
              : t("hunt.profit")}
          </div>
          <Big color={profitColor(hunt.profitPerHour ?? hunt.profit)}>
            {(hunt.profitPerHour ?? hunt.profit) >= 0 ? "+" : ""}
            {formatCompact(hunt.profitPerHour ?? hunt.profit, locale)}
          </Big>
        </div>
      </div>
    </div>
  ) : preview ? (
    placeholder(t("hunt.title"), t("hunt.empty"))
  ) : null;

  const content: Record<OverlayBlock, ReactNode> = {
    pet: data.pet ? <OverlayPet pet={data.pet} /> : null,
    // The holo variant is the RiseCard banner; without card data the
    // classic bar stands in.
    characterBar:
      holoBar && data.card ? (
        <RiseCardBlock card={data.card} layout="banner" />
      ) : (
        characterBar
      ),
    goal,
    latestAchievement:
      achievement ||
      (preview
        ? placeholder(t("latestAchievement"), t("emptyAchievement"))
        : null),
    personalRecord: showRecordInBar
      ? null
      : record || (preview ? placeholder(t("record"), t("emptyRecord")) : null),
    lastHunt,
    riseCard: data.card ? (
      <RiseCardBlock card={data.card} layout="card" />
    ) : null,
  };

  return (
    <div
      className="dark relative overflow-hidden text-[#F2F2EF]"
      style={{
        width: OVERLAY_WIDTH,
        height: OVERLAY_HEIGHT,
        fontFamily: "var(--font-geist), system-ui, sans-serif",
      }}
    >
      {CORNERS.map((corner) => {
        const blocks = OVERLAY_BLOCKS.filter(
          (block) =>
            layout[block].on &&
            layout[block].corner === corner &&
            content[block],
        );
        if (blocks.length === 0) return null;
        return (
          <div
            key={corner}
            className="absolute flex flex-col"
            style={{ gap: 20, ...POSITION[corner] }}
          >
            {blocks.map((block) => (
              // zoom (unlike transform) resizes the box, so stacked blocks
              // keep their spacing at every size.
              <div
                key={block}
                data-block={block}
                style={{ zoom: blockScale(layout[block].size) }}
              >
                {content[block]}
              </div>
            ))}
          </div>
        );
      })}
      {data.card &&
        (layout.riseCard.on || (layout.characterBar.on && holoBar)) && (
          <LevelBurst level={data.card.level} />
        )}
    </div>
  );
}
