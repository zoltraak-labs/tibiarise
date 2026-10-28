"use client";

import { useEffect, useRef, useState } from "react";
import { HoloBanner } from "@/components/rise-card/holo-banner";
import { HoloCard } from "@/components/rise-card/holo-card";
import styles from "@/components/rise-card/rise-card.module.css";
import type { RiseCardData } from "@/domains/rise-card";

const CELEBRATION_MS = 2600;

/**
 * The card and banner overlay styles on the 1920×1080 canvas: the compact
 * card in the bottom-left corner or the banner as a lower third. When a
 * poll brings a higher level, the card flips and the new level shines.
 */
export function RiseCardScene({
  card,
  layout,
}: {
  card: RiseCardData;
  layout: "card" | "banner";
}) {
  const previous = useRef(card.level);
  const [celebrating, setCelebrating] = useState(false);

  useEffect(() => {
    if (card.level <= previous.current) {
      previous.current = card.level;
      return;
    }
    previous.current = card.level;
    setCelebrating(true);
    const timer = setTimeout(() => setCelebrating(false), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [card.level]);

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {layout === "card" ? (
        <div style={{ position: "absolute", left: 48, bottom: 48, width: 340 }}>
          <HoloCard data={card} motion="sway" compact celebrate={celebrating} />
        </div>
      ) : (
        <div style={{ position: "absolute", left: 48, bottom: 48, width: 900 }}>
          <HoloBanner data={card} celebrate={celebrating} />
        </div>
      )}
      {celebrating && (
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
            LEVEL {card.level}
          </span>
        </div>
      )}
    </div>
  );
}
