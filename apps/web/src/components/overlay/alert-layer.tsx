"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import {
  type AlertQueueState,
  emptyAlertQueue,
  enqueueAlerts,
  type LiveAlert,
  tickAlerts,
} from "./alert-queue";
import { ALERT_EVENT } from "./overlay-pet";

const POLL_MS = 3000;
const TICK_MS = 250;

const DISPLAY = {
  fontFamily: "var(--font-fraunces), Georgia, serif",
  fontVariationSettings: "'SOFT' 100, 'opsz' 144",
} as const;

const TROPHY =
  "M8 21h8 M12 17v4 M7 4h10v5a5 5 0 0 1-10 0V4z M17 5h3v2a3 3 0 0 1-3 3 M7 5H4v2a3 3 0 0 0 3 3";
const ARROW = "M12 19V5 M6 11l6-6 6 6";
const STAR =
  "M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8 9.5 8z";
const BOOK = "M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z M8 9l2 2 4-4";

function look(type: string) {
  if (type === "ACHIEVEMENT") return { icon: TROPHY, color: "#F6D365" };
  if (type === "LEVEL_UP" || type === "SKILL_UP")
    return { icon: ARROW, color: "#A9AAFF" };
  if (type.startsWith("BESTIARY")) return { icon: BOOK, color: "#7FE3AC" };
  return { icon: STAR, color: "#FFA676" };
}

/**
 * Live companion alerts on the OBS overlay. Polls the database cursor (no
 * in-memory push, so it works across serverless instances) and shows each
 * alert for a few seconds, oldest first.
 */
export function AlertLayer({ token }: { token: string }) {
  const [queue, setQueue] = useState<AlertQueueState>(emptyAlertQueue);
  const cursor = useRef<string | null>(null);

  useEffect(() => {
    let stopped = false;
    const poll = async () => {
      const search = cursor.current
        ? `?after=${encodeURIComponent(cursor.current)}`
        : "";
      try {
        const response = await fetch(
          `/api/overlay/${encodeURIComponent(token)}/alerts${search}`,
          { cache: "no-store" },
        );
        if (!response.ok || stopped) return;
        const body = (await response.json()) as {
          alerts: LiveAlert[];
          cursor: string;
        };
        cursor.current = body.cursor;
        if (body.alerts.length > 0) {
          setQueue((state) => enqueueAlerts(state, body.alerts));
        }
      } catch {
        // A missed poll is retried on the next interval.
      }
    };
    void poll();
    const pollTimer = setInterval(poll, POLL_MS);
    const tickTimer = setInterval(
      () => setQueue((state) => tickAlerts(state, Date.now())),
      TICK_MS,
    );
    return () => {
      stopped = true;
      clearInterval(pollTimer);
      clearInterval(tickTimer);
    };
  }, [token]);

  const current = queue.current?.alert;
  // The pet on the overlay cheers for level ups and bosses.
  useEffect(() => {
    if (!current) return;
    window.dispatchEvent(
      new CustomEvent(ALERT_EVENT, { detail: { type: current.type } }),
    );
  }, [current]);
  if (!current) return null;
  return <AlertCard alert={current} waiting={queue.waiting.length} />;
}

/** One live alert at the top of the 1920×1080 scene. The studio preview shows it too. */
export function AlertCard({
  alert: current,
  waiting = 0,
}: {
  alert: LiveAlert;
  waiting?: number;
}) {
  const t = useTranslations("Overlay.alerts");
  const tTypes = useTranslations("CompanionEvents.types");
  const { icon, color } = look(current.type);

  return (
    <div
      role="status"
      key={current.id}
      className="absolute flex items-center motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-4"
      style={{
        top: 40,
        left: 660,
        width: 600,
        gap: 22,
        padding: "18px 26px 18px 18px",
        borderRadius: 32,
        background: "rgba(22,23,26,0.94)",
        boxShadow: `0 0 0 1px ${color}66, 0 16px 56px ${color}33`,
      }}
    >
      <span
        className="flex flex-none items-center justify-center"
        style={{
          width: 84,
          height: 84,
          borderRadius: 24,
          background: `${color}29`,
          color,
        }}
      >
        <svg
          width="42"
          height="42"
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={icon} />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block" style={{ fontSize: 16, color }}>
          {t(`heading.${current.type}`)}
        </span>
        <span
          className="block truncate"
          style={{
            ...DISPLAY,
            fontSize: 48,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            lineHeight: 1.05,
          }}
        >
          {current.name ?? tTypes(current.type)}
        </span>
        <span className="block" style={{ fontSize: 16, color: "#9A9DA5" }}>
          {t("source")}
        </span>
      </span>
      {waiting > 0 && (
        <span
          className="self-start rounded-full"
          style={{
            fontSize: 14,
            padding: "4px 12px",
            background: "rgba(255,255,255,0.08)",
            color: "#9A9DA5",
          }}
        >
          {t("queued", { count: waiting })}
        </span>
      )}
    </div>
  );
}
