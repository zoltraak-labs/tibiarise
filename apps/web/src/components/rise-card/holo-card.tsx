"use client";

import { useLocale, useTranslations } from "next-intl";
import { type CSSProperties, useEffect, useMemo, useRef } from "react";
import type { RiseCardData } from "@/domains/rise-card";
import { riseCardArtUri, vocationGlow } from "@/domains/rise-card/art";
import {
  type AppLocale,
  calendarDay,
  formatCompact,
  formatDate,
} from "@/lib/format";
import styles from "./rise-card.module.css";

type Motion = "pointer" | "sway" | "still";

function useHoloMotion(
  ref: React.RefObject<HTMLElement | null>,
  stage: React.RefObject<HTMLElement | null>,
  motion: Motion,
) {
  useEffect(() => {
    const card = ref.current;
    const area = stage.current;
    if (!card) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const apply = (px: number, py: number, glare: number, tilt = 1) => {
      card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      card.style.setProperty(
        "--rx",
        `${((py - 0.5) * -18 * tilt).toFixed(2)}deg`,
      );
      card.style.setProperty(
        "--ry",
        `${((px - 0.5) * 22 * tilt).toFixed(2)}deg`,
      );
      card.style.setProperty("--glare", glare.toFixed(2));
    };

    if (reduce || motion === "still") {
      apply(0.62, 0.35, 0.4, 0);
      return;
    }

    let active = false;
    let frame = 0;
    let start = performance.now();
    const sway = (now: number) => {
      if (!active) {
        const t = (now - start) / 1000;
        apply(
          0.5 + Math.sin(t * 0.7) * 0.28,
          0.5 + Math.cos(t * 0.5) * 0.2,
          0.35,
          motion === "sway" ? 0.4 : 1,
        );
      }
      frame = requestAnimationFrame(sway);
    };
    frame = requestAnimationFrame(sway);

    if (motion !== "pointer" || !area) {
      return () => cancelAnimationFrame(frame);
    }

    const move = (event: PointerEvent) => {
      const rect = card.getBoundingClientRect();
      const px = Math.min(
        1,
        Math.max(0, (event.clientX - rect.left) / rect.width),
      );
      const py = Math.min(
        1,
        Math.max(0, (event.clientY - rect.top) / rect.height),
      );
      active = true;
      apply(px, py, 0.55 + Math.hypot(px - 0.5, py - 0.5) * 0.5);
    };
    const leave = () => {
      active = false;
      start = performance.now();
    };
    area.addEventListener("pointermove", move);
    area.addEventListener("pointerdown", move);
    area.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerdown", move);
      area.removeEventListener("pointerleave", leave);
    };
  }, [ref, stage, motion]);
}

/**
 * The holographic RiseCard. `pointer` follows the mouse or finger (share
 * page, profile), `sway` drifts on its own (stream overlay), `still` holds
 * one angle. The photo the owner uploaded is the art; otherwise the
 * vocation art.
 */
export function HoloCard({
  data,
  motion = "pointer",
  compact = false,
  className,
  celebrate = false,
}: {
  data: RiseCardData;
  motion?: Motion;
  compact?: boolean;
  className?: string;
  celebrate?: boolean;
}) {
  const t = useTranslations("RiseCard");
  const locale = useLocale() as AppLocale;
  const cardRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  useHoloMotion(cardRef, stageRef, motion);

  const art = useMemo(
    () => data.avatarUrl ?? riseCardArtUri(data.vocationKey),
    [data.avatarUrl, data.vocationKey],
  );
  const recordDay = data.record
    ? formatDate(calendarDay(data.record.day), locale, {
        day: "numeric",
        month: "short",
      })
    : null;

  return (
    <div ref={stageRef} className={`${styles.stage} ${className ?? ""}`}>
      <div
        ref={cardRef}
        className={`${styles.card} ${compact ? styles.compact : ""} ${celebrate ? styles.celebrate : ""}`}
        data-tier={data.tier}
        style={{ "--voc": vocationGlow(data.vocationKey) } as CSSProperties}
        role="img"
        aria-label={t("aria", {
          name: data.name,
          level: data.level,
          tier: t(`tiers.${data.tier}`),
        })}
      >
        <div className={styles.foil} />
        <div className={styles.inner}>
          {/* biome-ignore lint/performance/noImgElement: art is a data URI or a Blob URL rendered under foil layers */}
          <img className={styles.art} src={art} alt="" draggable={false} />
          {data.avatarUrl && <div className={styles.photoShade} />}
          <div className={styles.content}>
            <div className={styles.top}>
              {!compact && (
                <span className={styles.pill}>{t(`tiers.${data.tier}`)}</span>
              )}
              <span
                className={`${styles.name} ${
                  data.name.length > 18
                    ? styles.nameLonger
                    : data.name.length > 12
                      ? styles.nameLong
                      : ""
                }`}
              >
                {data.name}
              </span>
              <span className={styles.level}>
                <small>LV</small>
                <span>{data.level}</span>
              </span>
              <span className={styles.vocDot} aria-hidden="true" />
            </div>
            <p className={styles.sub}>
              {[data.vocation, data.world].filter(Boolean).join(" · ")}
            </p>
            <div className={styles.spacer} />
            <div className={styles.moves}>
              {compact ? (
                <>
                  <Move
                    energy={1}
                    name={t("yesterday")}
                    value={
                      data.lastDayXp === null
                        ? "—"
                        : formatCompact(data.lastDayXp, locale)
                    }
                  />
                  <Move
                    energy={2}
                    name={t("streakShort")}
                    value={String(data.streak)}
                  />
                </>
              ) : (
                <>
                  <Move
                    energy={2}
                    name={t("record")}
                    note={
                      recordDay
                        ? t("recordNote", { day: recordDay })
                        : t("noRecord")
                    }
                    value={
                      data.record ? formatCompact(data.record.xp, locale) : "—"
                    }
                  />
                  <Move
                    energy={3}
                    name={t("average")}
                    note={t("averageNote", {
                      active: data.activeDays,
                      observed: data.observedDays,
                    })}
                    value={formatCompact(data.average30, locale)}
                  />
                </>
              )}
            </div>
            <div className={styles.stats}>
              <div className={styles.stat}>
                <span>{t("streak")}</span>
                <strong>{t("days", { n: data.streak })}</strong>
              </div>
              <div className={styles.stat}>
                <span>{t("nextLevel")}</span>
                <strong>{data.percentToNext}%</strong>
              </div>
            </div>
            <div className={styles.foot}>
              <span>
                <span className={styles.stars}>
                  {"★".repeat(Math.max(1, data.stars))}
                </span>{" "}
                tibiarise.com
              </span>
              <span className={styles.flavor}>
                {t("flavor", { days: data.trackedDays })}
              </span>
            </div>
          </div>
        </div>
        <div className={styles.shine} />
        <div className={styles.sparkle} />
        <div className={styles.glare} />
      </div>
    </div>
  );
}

function Move({
  energy,
  name,
  note,
  value,
}: {
  energy: number;
  name: string;
  note?: string;
  value: string;
}) {
  return (
    <div className={styles.move}>
      <span className={styles.energy} aria-hidden="true">
        {Array.from({ length: energy }, (_, index) => (
          <i key={index} className={index === 0 ? undefined : styles.neutral} />
        ))}
      </span>
      <span>
        <span className={styles.moveName}>{name}</span>
        {note && <span className={styles.moveNote}>{note}</span>}
      </span>
      <span className={styles.damage}>{value}</span>
    </div>
  );
}
