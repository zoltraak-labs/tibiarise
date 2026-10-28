"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import type { RiseCardData } from "@/domains/rise-card";
import { riseCardArtUri } from "@/domains/rise-card/art";
import { type AppLocale, formatCompact } from "@/lib/format";
import styles from "./rise-card.module.css";

/**
 * The live signature as HTML: the share image's layout, with the foil rim
 * drifting and a light sweep. Used as the stream banner and as its preview.
 */
export function HoloBanner({
  data,
  className,
  celebrate = false,
}: {
  data: RiseCardData;
  className?: string;
  celebrate?: boolean;
}) {
  const t = useTranslations("RiseCard");
  const locale = useLocale() as AppLocale;
  const ref = useRef<HTMLDivElement>(null);
  const art = useMemo(
    () =>
      data.avatarUrl ??
      riseCardArtUri(data.vocationKey, {
        width: 300,
        height: 300,
        centerY: 0.5,
        scale: 0.32,
        mist: false,
      }),
    [data.avatarUrl, data.vocationKey],
  );

  useEffect(() => {
    const banner = ref.current;
    if (!banner) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const drift = (now: number) => {
      banner.style.setProperty(
        "--mx",
        `${(50 + Math.sin(now / 1800) * 50).toFixed(1)}%`,
      );
      frame = requestAnimationFrame(drift);
    };
    frame = requestAnimationFrame(drift);
    return () => cancelAnimationFrame(frame);
  }, []);

  const yesterday =
    data.lastDayXp === null ? "—" : formatCompact(data.lastDayXp, locale);

  return (
    <div
      ref={ref}
      className={`${styles.banner} ${celebrate ? styles.celebrate : ""} ${className ?? ""}`}
      data-tier={data.tier}
      role="img"
      aria-label={t("aria", {
        name: data.name,
        level: data.level,
        tier: t(`tiers.${data.tier}`),
      })}
    >
      <div className={styles.bannerAvatar}>
        {/* biome-ignore lint/performance/noImgElement: data URI or Blob URL inside a fixed-size frame */}
        <img src={art} alt="" draggable={false} />
      </div>
      <div className={styles.bannerMid}>
        <span className={styles.bannerName}>
          {data.name}
          <small>{t(`tiers.${data.tier}`)}</small>
        </span>
        <div className={styles.bannerBar}>
          <i style={{ width: `${data.percentToNext}%` }} />
        </div>
        <span className={styles.bannerMeta}>
          {t("yesterday")} <b>{yesterday}</b> · {t("streakShort")} {data.streak}{" "}
          · {data.world}
        </span>
      </div>
      <div className={styles.bannerSide}>
        <span className={styles.bannerLevel}>{data.level}</span>
        <span className={styles.bannerLabel}>level</span>
      </div>
    </div>
  );
}
