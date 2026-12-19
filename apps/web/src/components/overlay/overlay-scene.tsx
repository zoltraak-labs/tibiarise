"use client";

import {
  AchievementBadge,
  getVocationFill,
  LogoIcon,
  ProfileFrame,
  VocationAvatar,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { type CSSProperties, type ReactNode, useRef } from "react";
import {
  blockPosition,
  blockScale,
  CORNERS,
  type Corner,
  clampPosition,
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
  fontFamily: "Allo, system-ui, sans-serif",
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
/** What the studio passes so blocks in the preview can be dragged. */
export type SceneEditor = {
  /** The preview's on-screen size over the 1920×1080 scene. */
  scale: number;
  /** A block's name, for assistive tech. */
  label: (block: OverlayBlock) => string;
  /** A block was dropped at a new top-left (scene pixels). */
  onMove: (block: OverlayBlock, position: { x: number; y: number }) => void;
};

const KEY_STEP = 10;
const KEY_STEP_BIG = 50;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * One block of the scene. On stream it is a plain box; with an `editor` it
 * can be dragged (pointer or arrow keys) and reports where it was dropped.
 * Dragging only translates the element, so it keeps its place in the tree and
 * the pointer capture; the new position is saved on release.
 */
function SceneBlock({
  block,
  layout,
  editor,
  label,
  children,
}: {
  block: OverlayBlock;
  layout: OverlayLayout[OverlayBlock];
  editor?: SceneEditor;
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    pointer: number;
    x: number;
    y: number;
    startX: number;
    startY: number;
    width: number;
    height: number;
    next: { x: number; y: number };
  } | null>(null);
  const free = blockPosition(layout);

  /** The block's top-left and size in scene pixels, wherever it sits now. */
  const measure = () => {
    const el = ref.current;
    const root = el?.closest("[data-overlay-root]");
    if (!el || !root || !editor) return null;
    const box = el.getBoundingClientRect();
    const origin = root.getBoundingClientRect();
    return {
      x: (box.left - origin.left) / editor.scale,
      y: (box.top - origin.top) / editor.scale,
      width: box.width / editor.scale,
      height: box.height / editor.scale,
    };
  };

  const dragProps = editor
    ? {
        tabIndex: 0,
        role: "button" as const,
        "aria-label": label,
        className:
          "cursor-grab touch-none outline-offset-[6px] hover:outline-[4px] hover:outline-dashed hover:outline-[#B57CFF] focus-visible:outline-[4px] focus-visible:outline-dashed focus-visible:outline-[#B57CFF] active:cursor-grabbing",
        onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
          const start = measure();
          if (!start || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {
            pointer: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            startX: start.x,
            startY: start.y,
            width: start.width,
            height: start.height,
            next: { x: start.x, y: start.y },
          };
        },
        onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
          const state = drag.current;
          if (!state || !editor || state.pointer !== event.pointerId) return;
          state.next = clampPosition(
            {
              x: state.startX + (event.clientX - state.x) / editor.scale,
              y: state.startY + (event.clientY - state.y) / editor.scale,
            },
            { width: state.width, height: state.height },
          );
          if (ref.current) {
            ref.current.style.transform = `translate(${state.next.x - state.startX}px, ${state.next.y - state.startY}px)`;
          }
        },
        onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => {
          const state = drag.current;
          if (!state || state.pointer !== event.pointerId) return;
          drag.current = null;
          if (ref.current) ref.current.style.transform = "";
          if (state.next.x !== state.startX || state.next.y !== state.startY) {
            editor?.onMove(block, state.next);
          }
        },
        onPointerCancel: () => {
          drag.current = null;
          if (ref.current) ref.current.style.transform = "";
        },
        onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
          const arrow = ARROWS[event.key];
          const now = measure();
          if (!arrow || !now || !editor) return;
          event.preventDefault();
          const step = event.shiftKey ? KEY_STEP_BIG : KEY_STEP;
          editor.onMove(
            block,
            clampPosition(
              { x: now.x + arrow[0] * step, y: now.y + arrow[1] * step },
              now,
            ),
          );
        },
      }
    : {};

  return (
    <div
      ref={ref}
      data-block={block}
      style={
        free
          ? {
              position: "absolute",
              left: free.x,
              top: free.y,
              width: "max-content",
            }
          : undefined
      }
      {...dragProps}
    >
      {/* zoom (unlike transform) resizes the box, so stacked blocks keep
          their spacing at every size. */}
      <div style={{ zoom: blockScale(layout.size) }}>{children}</div>
    </div>
  );
}

export function OverlayScene({
  data,
  preview = false,
  editor,
}: {
  data: OverlayData;
  preview?: boolean;
  editor?: SceneEditor;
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
    layout.characterBar.corner === layout.personalRecord.corner &&
    !blockPosition(layout.characterBar) &&
    !blockPosition(layout.personalRecord);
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
      <div
        aria-hidden="true"
        className="ml-1.5 flex shrink-0 items-center justify-center"
        style={{
          width: 40,
          height: 40,
          borderRadius: 8,
          background: "#26272e",
        }}
      >
        <LogoIcon size={22} tone="dark" />
      </div>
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
      data-overlay-root=""
      className="dark relative overflow-hidden text-[#F2F2EF]"
      style={{
        width: OVERLAY_WIDTH,
        height: OVERLAY_HEIGHT,
        fontFamily: "Allo, system-ui, sans-serif",
      }}
    >
      {CORNERS.map((corner) => {
        const blocks = OVERLAY_BLOCKS.filter(
          (block) =>
            layout[block].on &&
            !blockPosition(layout[block]) &&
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
              <SceneBlock
                key={block}
                block={block}
                layout={layout[block]}
                editor={editor}
                label={editor?.label(block) ?? ""}
              >
                {content[block]}
              </SceneBlock>
            ))}
          </div>
        );
      })}
      {OVERLAY_BLOCKS.filter(
        (block) =>
          layout[block].on && blockPosition(layout[block]) && content[block],
      ).map((block) => (
        <SceneBlock
          key={block}
          block={block}
          layout={layout[block]}
          editor={editor}
          label={editor?.label(block) ?? ""}
        >
          {content[block]}
        </SceneBlock>
      ))}
      {data.card &&
        (layout.riseCard.on || (layout.characterBar.on && holoBar)) && (
          <LevelBurst level={data.card.level} />
        )}
    </div>
  );
}
