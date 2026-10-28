"use client";

import { useLocale, useTranslations } from "next-intl";
import { type AppLocale, formatNumber } from "@/lib/format";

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

interface TodayKpisProps {
  trackedCharacters: number;
  topLevel: number | null;
  topGain: number | null;
}

/** Four headline numbers for the home page. Values come from the stats action. */
export function TodayKpis({
  trackedCharacters,
  topLevel,
  topGain,
}: TodayKpisProps) {
  const t = useTranslations("Homepage.today");
  const locale = useLocale() as AppLocale;
  const saveAt = nextServerSave();
  const saveLabel = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(saveAt);

  const items = [
    { label: t("tracked"), value: formatNumber(trackedCharacters, locale) },
    {
      label: t("topLevel"),
      value: topLevel === null ? "—" : formatNumber(topLevel, locale),
    },
    {
      label: t("topGain"),
      value: topGain === null ? "—" : formatNumber(topGain, locale),
    },
    { label: t("nextSave"), value: saveLabel },
  ];

  return (
    <section
      aria-label={t("title")}
      className="mx-auto w-full max-w-[1200px] px-6 sm:px-8"
    >
      <h2 className="mb-4 font-mono text-[11px] uppercase tracking-[0.08em] text-ink-3">
        {t("title")}
      </h2>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="rounded-[24px] p-5"
            style={{ background: "var(--paper-2)" }}
          >
            <dt className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3">
              {item.label}
            </dt>
            <dd
              className="mt-2 font-display text-[32px] font-medium leading-none text-ink tabular-nums sm:text-[40px]"
              style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
