"use client";

import { useEffect, useRef, useState } from "react";
import { HoloBanner } from "@/components/rise-card/holo-banner";
import { HoloCard } from "@/components/rise-card/holo-card";
import styles from "@/components/rise-card/rise-card.module.css";
import type { RiseCardData } from "@/domains/rise-card";

const CELEBRATION_MS = 2600;

/** True for a moment after a poll brings a higher level than the last one. */
function useLevelCelebration(level: number) {
  const previous = useRef(level);
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    if (level <= previous.current) {
      previous.current = level;
      return;
    }
    previous.current = level;
    setCelebrating(true);
    const timer = setTimeout(() => setCelebrating(false), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [level]);

  return celebrating;
}

/**
 * The RiseCard as an overlay block: the compact card or the banner. When a
 * poll brings a higher level, the card flips and the new level shines.
 */
export function RiseCardBlock({
  card,
  layout,
}: {
  card: RiseCardData;
  layout: "card" | "banner";
}) {
  const celebrating = useLevelCelebration(card.level);
  return layout === "card" ? (
    <div style={{ width: 340 }}>
      <HoloCard data={card} motion="sway" compact celebrate={celebrating} />
    </div>
  ) : (
    <div style={{ width: 900 }}>
      <HoloBanner data={card} celebrate={celebrating} />
    </div>
  );
}

/** "LEVEL n" across the middle of the scene when the level goes up. */
export function LevelBurst({ level }: { level: number }) {
  const celebrating = useLevelCelebration(level);
  if (!celebrating) return null;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "grid",
        placeItems: "center",
        pointerEvents: "none",
      }}
    >
      <span className={styles.burst} style={{ fontSize: 120 }}>
        LEVEL {level}
      </span>
    </div>
  );
}
