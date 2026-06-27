"use client";

import { useGetCharacterData } from "@/queries/character-data.queries";
import { useTranslations } from "next-intl";

export function XpHeroStat() {
  const { data, isLoading } = useGetCharacterData();
  const t = useTranslations("CharacterPage.hero");

  if (isLoading || !data) return null;

  const table = data.experienceTable;
  const last30 = table.slice(0, 30);

  const totalMonthXP = last30.reduce((sum: number, e: { experience: number }) => sum + e.experience, 0);
  const avgPerDay = Math.round(totalMonthXP / (last30.length || 1));
  const bestDayXP = Math.max(...last30.map((e: { experience: number }) => e.experience));
  const activeDays = last30.filter((e: { experience: number }) => e.experience > 0).length;

  const fmt = (n: number) => new Intl.NumberFormat().format(n);

  return (
    <div className="text-center px-8 py-9 border-b border-border/50 mb-[14px]">
      <div className="font-mono text-[11px] tracking-[0.12em] uppercase text-muted-foreground mb-2.5">
        {t("xpThisMonth")}
      </div>
      <div className="text-[clamp(40px,6vw,64px)] font-light tracking-[-0.04em] text-sage leading-none mb-1">
        <strong className="font-medium">{fmt(totalMonthXP)}</strong>
      </div>
      <div className="font-mono text-[12px] text-muted-foreground mb-5">
        {data.character.vocation} · {data.character.world}
      </div>
      <div className="flex gap-8 justify-center">
        {[
          { l: t("dayStreak"), v: String(activeDays) },
          { l: t("avgDay"), v: fmt(avgPerDay) },
          { l: t("bestDay"), v: fmt(bestDayXP) },
        ].map((s) => (
          <div key={s.l} className="text-center">
            <div className="text-[20px] font-light tracking-[-0.02em] text-foreground">
              <strong className="font-medium">{s.v}</strong>
            </div>
            <div className="font-mono text-[10px] tracking-[0.06em] uppercase text-muted-foreground mt-0.5">
              {s.l}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
