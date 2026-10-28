"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { CountUp } from "@/components/shared/count-up";
import { type AppLocale, formatCompact, formatNumber } from "@/lib/format";

/** Tibia runs server save at 10:00 in Central European time. */
const SERVER_SAVE_ZONE = "Europe/Berlin";
const SERVER_SAVE_HOUR = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Wall-clock parts of an instant in the Berlin zone. */
function zonedParts(instant: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SERVER_SAVE_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}

/** Next 10:00 in Berlin after `now`, as a Date. */
export function nextServerSave(now: Date = new Date()): Date {
  const local = zonedParts(now.getTime());
  const asUtc = Date.UTC(
    local.year,
    local.month - 1,
    local.day,
    SERVER_SAVE_HOUR,
  );
  const shown = zonedParts(asUtc);
  const offset =
    Date.UTC(
      shown.year,
      shown.month - 1,
      shown.day,
      shown.hour,
      shown.minute,
      shown.second,
    ) - asUtc;
  let target = asUtc - offset;
  if (target <= now.getTime()) target += DAY_MS;
  return new Date(target);
}

interface Highlight {
  name: string;
  detail: string | number | null;
}

interface TodayKpisProps {
  /** Null when the stats could not be loaded. */
  trackedCharacters: number | null;
  topLevel: (Highlight & { level: number }) | null;
  topGain: { name: string; detail: number; xp: number } | null;
}

/** Four headline numbers for the home page. Values come from the stats action. */
export function TodayKpis({
  trackedCharacters,
  topLevel,
  topGain,
}: TodayKpisProps) {
  const t = useTranslations("Homepage.today");
  const locale = useLocale() as AppLocale;
  const [saveAt, setSaveAt] = useState<Date | null>(null);

  // The server has no viewer time zone: render UTC first, then switch to local.
  useEffect(() => {
    setSaveAt(nextServerSave());
  }, []);

  const save = saveAt ?? nextServerSave();
  const clock = (timeZone: string | undefined) =>
    new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone,
    }).format(save);

  const items = [
    {
      label: t("tracked"),
      value:
        trackedCharacters === null ? (
          "—"
        ) : (
          <CountUp
            value={trackedCharacters}
            format={(v) => formatNumber(v, locale)}
          />
        ),
      sub: trackedCharacters === null ? null : t("trackedSub"),
    },
    {
      label: t("topLevel"),
      value: topLevel ? (
        <CountUp
          value={topLevel.level}
          format={(v) => formatNumber(v, locale)}
        />
      ) : (
        "—"
      ),
      sub: topLevel
        ? [topLevel.name, topLevel.detail].filter(Boolean).join(" · ")
        : null,
    },
    {
      label: t("topGain"),
      value: topGain ? (
        <CountUp
          value={topGain.xp}
          format={(v) => `+${formatCompact(v, locale)}`}
        />
      ) : (
        "—"
      ),
      sub: topGain
        ? t("topGainSub", { name: topGain.name, level: topGain.detail })
        : null,
    },
    {
      label: t("nextSave"),
      value: saveAt ? clock(undefined) : clock("UTC"),
      sub: t("nextSaveSub", { utc: clock("UTC") }),
    },
  ];

  return (
    <section
      aria-label={t("title")}
      data-reveal=""
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-[24px] bg-paper-2 px-[22px] py-5 shadow-[var(--shadow)]"
        >
          <div className="text-[13px] text-ink-2">{item.label}</div>
          <div
            className="mt-1.5 font-display text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] text-ink xl:text-[38px]"
            style={{
              fontVariationSettings: "'SOFT' 100, 'opsz' 144",
              fontVariantNumeric: "lining-nums",
            }}
          >
            {item.value}
          </div>
          {item.sub && (
            <div className="truncate text-[13px] text-ink-2">{item.sub}</div>
          )}
        </div>
      ))}
    </section>
  );
}
