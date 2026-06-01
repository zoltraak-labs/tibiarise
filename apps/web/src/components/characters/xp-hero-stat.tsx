"use client";

import { useGetCharacterData } from "@/queries/character-data.queries";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

function AnimatedBar({ value }: { value: number }) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setWidth(value), 100);
    return () => clearTimeout(timer);
  }, [value]);

  return (
    <div className="w-full h-3 rounded-full bg-muted overflow-hidden mt-3">
      <div
        className="h-full rounded-full bg-gold transition-all duration-1000 ease-out"
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

export function XpHeroStat() {
  const { data, isLoading } = useGetCharacterData();
  const t = useTranslations("CharacterPage.hero");

  if (isLoading || !data) return null;

  const table = data.experienceTable;
  const last30 = table.slice(0, 30);

  const totalMonthXP = last30.reduce((sum: number, e: { experience: number }) => sum + e.experience, 0);

  const streakIndex = table.findIndex((e: { experience: number }) => e.experience === 0);
  const streak = streakIndex === -1 ? table.length : streakIndex;

  const bestDayXP = Math.max(...last30.map((e: { experience: number }) => e.experience));

  const barPercent =
    bestDayXP > 0 ? Math.min((totalMonthXP / (bestDayXP * 30)) * 100, 100) : 0;

  const formatNumber = (n: number) =>
    new Intl.NumberFormat().format(n);

  return (
    <div className="text-center py-8 px-4">
      <p className="text-sm text-muted-foreground uppercase tracking-widest mb-2">
        {t("xpThisMonth")}
      </p>
      <p className="text-5xl md:text-6xl font-bold text-gold tabular-nums">
        {formatNumber(totalMonthXP)}
      </p>
      <p className="text-sm text-muted-foreground mt-1">
        {data.character.vocation} · {data.character.world}
      </p>
      <AnimatedBar value={barPercent} />
      <div className="flex justify-center gap-8 mt-6 text-sm">
        <div className="text-center">
          <p className="font-bold">{streak}</p>
          <p className="text-muted-foreground">{t("dayStreak")}</p>
        </div>
        <div className="text-center">
          <p className="font-bold">{formatNumber(Math.round(totalMonthXP / (last30.length || 1)))}</p>
          <p className="text-muted-foreground">{t("avgDay")}</p>
        </div>
        <div className="text-center">
          <p className="font-bold">{formatNumber(bestDayXP)}</p>
          <p className="text-muted-foreground">{t("bestDay")}</p>
        </div>
      </div>
    </div>
  );
}
