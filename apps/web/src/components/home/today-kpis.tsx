"use client";

import { nextServerSave as nextSharedServerSave } from "@tibiarise/shared/server-save";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Faisca } from "@/components/pet/riseling";
import { CountUp } from "@/components/shared/count-up";
import { type AppLocale, formatCompact, formatNumber } from "@/lib/format";

/** Next server save after `now` (10:00 Europe/Berlin). */
export function nextServerSave(now: Date = new Date()): Date {
  return nextSharedServerSave(now);
}

interface Highlight {
  name: string;
  detail: string | number | null;
}

interface TodayKpisProps {
  /** Riselings are on: the Faísca appears in the next server save card. */
  riselings?: boolean;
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
  riselings = false,
}: TodayKpisProps) {
  const t = useTranslations("Homepage.today");
  const tp = useTranslations("Riselings.home");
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
      faisca: true,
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
          {riselings && "faisca" in item && (
            <div className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-brand-text">
              <Faisca variant="faisca_save" size={32} />
              {tp("nextSave")}
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
