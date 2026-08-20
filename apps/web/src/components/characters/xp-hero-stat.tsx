"use client";

import { useTranslations } from "next-intl";
import {
  useGetCharacterData,
  useProgressionMetrics,
} from "@/queries/character-data.queries";

const NOT_AVAILABLE = "—";

export function XpHeroStat() {
  const { data } = useGetCharacterData();
  const { metrics, isLoading } = useProgressionMetrics();
  const t = useTranslations("CharacterPage.hero");

  if (isLoading || !metrics || !data) return null;

  const fmt = (n: number | null) =>
    n === null ? NOT_AVAILABLE : new Intl.NumberFormat().format(Math.round(n));

  return (
    <div className="text-center px-8 py-9 border-b border-border mb-[14px]">
      <div className="font-mono text-[11px] tracking-[0.12em] uppercase text-ink-3 mb-2.5">
        {/* Names the window actually covered, not a calendar month. */}
        {t("xpOverDays", { days: metrics.spanDays })}
      </div>
      <div className="text-[clamp(40px,6vw,64px)] font-light tracking-[-0.04em] text-sage leading-none mb-1">
        <strong className="font-medium">{fmt(metrics.totalXp)}</strong>
      </div>
      <div className="font-mono text-[12px] text-ink-3 mb-5">
        {data.character.vocation} · {data.character.world}
      </div>
      <div className="flex gap-8 justify-center">
        {[
          // Consecutive days of gain, not the count of days with any gain. The
          // two are different facts and used to share the "day streak" label.
          { l: t("dayStreak"), v: String(metrics.streak) },
          { l: t("activeDays"), v: String(metrics.activeDays) },
          { l: t("avgDay"), v: fmt(metrics.avgXpPerCalendarDay) },
          {
            l: t("bestDay"),
            v: metrics.bestDayInWindow
              ? fmt(metrics.bestDayInWindow.xp)
              : NOT_AVAILABLE,
          },
        ].map((s) => (
          <div key={s.l} className="text-center">
            <div className="text-[20px] font-light tracking-[-0.02em] text-ink">
              <strong className="font-medium">{s.v}</strong>
            </div>
            <div className="font-mono text-[11px] tracking-[0.06em] uppercase text-ink-3 mt-0.5">
              {s.l}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
