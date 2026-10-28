"use client";

import {
  AchievementBadge,
  getVocationFill,
  LogoIcon,
  ProfileFrame,
  VocationAvatar,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import type { RiseCardData } from "@/domains/rise-card";
import { type AppLocale, formatCompact, formatNumber } from "@/lib/format";
import type { OverlayPayload } from "@/services/overlay/overlay-data";
import { BADGE_GLYPHS } from "@/utils/badge-glyphs";
import type { BadgeId } from "@/utils/calculate-badges";
import { RiseCardScene } from "./rise-card-scene";

export type OverlayColor = "vocation" | "brand" | "gold" | "green";
export type OverlayStyle = "glass" | "solid" | "minimal" | "card" | "banner";
export type OverlayBlock =
  | "characterBar"
  | "goal"
  | "latestAchievement"
  | "personalRecord";

export type OverlayData = OverlayPayload & {
  /** RiseCard numbers, for the card and banner styles. */
  card?: RiseCardData;
  style: OverlayStyle;
  color: OverlayColor;
  blocks: Partial<Record<OverlayBlock, boolean>>;
};

export const OVERLAY_WIDTH = 1920;
export const OVERLAY_HEIGHT = 1080;

const FIXED_ACCENT: Record<Exclude<OverlayColor, "vocation">, string> = {
  brand: "#8C8DFF",
  gold: "#F6D365",
  green: "#3CCB7F",
};

export function overlayAccent(color: OverlayColor, vocation?: string | null) {
  if (color === "vocation") return getVocationFill(vocation) ?? "#8C8DFF";
  return FIXED_ACCENT[color];
}

const DISPLAY = {
  fontFamily: "var(--font-fraunces), Georgia, serif",
  fontVariationSettings: "'SOFT' 100, 'opsz' 144",
} as const;

const TRACK = "rgba(255,255,255,0.08)";
const MUTED = "#9A9DA5";

/**
 * The 1920×1080 overlay: goal top right, character bar bottom left, latest
 * achievement bottom right. Always rendered on a dark theme; the page around
 * it is transparent in OBS.
 */
export function OverlayScene({ data }: { data: OverlayData }) {
  const t = useTranslations("Overlay");
  const badges = useTranslations("CharacterPage.header.badges");
  const locale = useLocale() as AppLocale;

  if ((data.style === "card" || data.style === "banner") && data.card) {
    return (
      <div
        className="dark relative overflow-hidden text-[#F2F2EF]"
        style={{ width: OVERLAY_WIDTH, height: OVERLAY_HEIGHT }}
      >
        <RiseCardScene card={data.card} layout={data.style} />
      </div>
    );
  }

  const accent = overlayAccent(data.color, data.vocation);
  const surface =
    data.style === "glass"
      ? {
          background: "rgba(22,23,26,0.88)",
          boxShadow: "0 0 0 1px rgba(255,255,255,0.06)",
          backdropFilter: "blur(12px)",
        }
      : data.style === "solid"
        ? {
            background: "#16171A",
            boxShadow: "0 0 0 1px rgba(255,255,255,0.06)",
          }
        : {
            background: "transparent",
            textShadow: "0 2px 12px rgba(0,0,0,0.7)",
          };
  const bar = data.style === "minimal" ? "rgba(255,255,255,0.18)" : TRACK;

  const showGoal = data.blocks.goal === true;
  const showBar = data.blocks.characterBar !== false;
  const showAchievement =
    data.blocks.latestAchievement === true && data.latestAchievement;
  const showRecord = data.blocks.personalRecord === true && data.personalRecord;
  const achievementId = data.latestAchievement?.id as BadgeId | undefined;

  return (
    <div
      className="dark relative overflow-hidden text-[#F2F2EF]"
      style={{
        width: OVERLAY_WIDTH,
        height: OVERLAY_HEIGHT,
        fontFamily: "var(--font-geist), system-ui, sans-serif",
      }}
    >
      {showGoal && (
        <div
          className="absolute"
          style={{
            top: 40,
            right: 40,
            width: 380,
            padding: "20px 22px",
            borderRadius: 28,
            ...surface,
          }}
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
            <span>
              {t("goalRemaining", { count: data.goal.remainingLevels })}
            </span>
            {data.goal.days !== null && (
              <span>
                {t("goalDays", { days: formatNumber(data.goal.days, locale) })}
              </span>
            )}
          </div>
        </div>
      )}

      {showBar && (
        <div
          className="absolute flex items-center"
          style={{
            left: 40,
            bottom: 40,
            gap: 22,
            padding: "18px 30px 18px 18px",
            borderRadius: 999,
            ...surface,
            ...(data.style === "minimal"
              ? {}
              : {
                  boxShadow:
                    "0 0 0 1px rgba(255,255,255,0.06), 0 16px 48px rgba(0,0,0,0.4)",
                }),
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
                {t("vocationWorld", {
                  vocation: data.vocation,
                  world: data.world,
                })}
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
          {(data.lastDayXp !== null || showRecord) && (
            <>
              <div
                style={{
                  width: 1,
                  height: 72,
                  background: "rgba(255,255,255,0.1)",
                }}
              />
              <div className="flex" style={{ gap: 28 }}>
                {data.lastDayXp !== null && (
                  <div>
                    <div style={{ fontSize: 15, color: MUTED }}>
                      {t("xpYesterday")}
                    </div>
                    <div
                      style={{
                        ...DISPLAY,
                        fontSize: 34,
                        fontWeight: 600,
                        color: accent,
                        lineHeight: 1.1,
                      }}
                    >
                      +{formatCompact(data.lastDayXp, locale)}
                    </div>
                  </div>
                )}
                {showRecord && data.personalRecord && (
                  <div>
                    <div style={{ fontSize: 15, color: MUTED }}>
                      {t("record")}
                    </div>
                    <div
                      style={{
                        ...DISPLAY,
                        fontSize: 34,
                        fontWeight: 600,
                        color: "#F6D365",
                        lineHeight: 1.1,
                      }}
                    >
                      +{formatCompact(data.personalRecord.xp, locale)}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
          <LogoIcon size={40} className="ml-1.5 shrink-0" />
        </div>
      )}

      {!showBar && showRecord && data.personalRecord && (
        <div
          className="absolute"
          style={{
            left: 40,
            bottom: 40,
            padding: "16px 24px",
            borderRadius: 28,
            ...surface,
          }}
        >
          <div style={{ fontSize: 15, color: MUTED }}>{t("record")}</div>
          <div
            style={{
              ...DISPLAY,
              fontSize: 34,
              fontWeight: 600,
              color: "#F6D365",
              lineHeight: 1.1,
            }}
          >
            +{formatCompact(data.personalRecord.xp, locale)}
          </div>
        </div>
      )}

      {showAchievement && achievementId && data.latestAchievement && (
        <div
          className="absolute flex items-center"
          style={{
            right: 40,
            bottom: 40,
            gap: 16,
            padding: "14px 24px 14px 14px",
            borderRadius: 28,
            background:
              data.style === "minimal" ? "transparent" : "rgba(22,23,26,0.9)",
            boxShadow:
              data.style === "minimal"
                ? "none"
                : "0 0 0 1px rgba(246,211,101,0.35), 0 12px 40px rgba(246,211,101,0.18)",
          }}
        >
          <AchievementBadge
            glyph={BADGE_GLYPHS[achievementId]}
            tier={data.latestAchievement.tier}
            size={64}
            label={badges(achievementId)}
          />
          <span>
            <span className="block" style={{ fontSize: 15, color: "#F6D365" }}>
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
      )}
    </div>
  );
}
