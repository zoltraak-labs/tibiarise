"use client";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger, Card, Skeleton } from "@tibiarise/ui";
import { Link } from "@/i18n/routing";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import { Seal, Shield } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { Goal } from "./goal";

export const CharacterInformation = () => {
  const t = useTranslations("CharacterPage");
  const { data, isLoading } = useGetCharacterData();
  const totalExperience = data?.experienceTable?.[0]?.totalExperience ?? 0;
  const streak = data?.character.streak || 0;

  if (isLoading) {
    return (
      <Card radius="md" padding="md" className="space-y-5">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-44" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-2 w-full" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="aspect-square rounded-full" />
          <Skeleton className="aspect-square rounded-full" />
          <Skeleton className="aspect-square rounded-full" />
        </div>
      </Card>
    );
  }

  const initials = (data?.character.name ?? "?")
    .split(" ")
    .map((n: string) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const currentLvl = Number(data?.character.level) || 1;
  const hpAndMana = (() => {
    const lower = (data?.character.vocation || "").toLowerCase();
    if (lower.includes("knight")) return { hp: 185 + (currentLvl - 8) * 15, mana: 90 + (currentLvl - 8) * 5 };
    if (lower.includes("paladin")) return { hp: 150 + (currentLvl - 8) * 10, mana: 150 + (currentLvl - 8) * 15 };
    if (lower.includes("sorcerer") || lower.includes("druid")) return { hp: 130 + (currentLvl - 8) * 5, mana: 210 + (currentLvl - 8) * 30 };
    return { hp: 150 + (currentLvl - 8) * 5, mana: 110 + (currentLvl - 8) * 5 };
  })();

  const share = { lower: Math.ceil(currentLvl / 1.5), upper: Math.floor(currentLvl * 1.5) };

  const todayXp = data?.experienceTable?.[0]?.experience ?? 0;
  const bestXpEver = data?.bestDayEver?.xp ?? 0;
  const totalDays = data?.pagination?.total ?? 0;

  const compactXP = (n: number) => {
    if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
    if (n >= 1e8) return `${Math.round(n / 1e6)}M`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(0)}K`;
    return String(n);
  };

  return (
    <Card radius="md" padding="md" className="flex flex-col gap-[14px]">
      {/* Header: avatar + name + badges */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-sage-light border-[1.5px] border-sage-mid flex items-center justify-center font-mono text-[13px] font-medium text-sage flex-shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[15px] font-medium text-foreground truncate">{data?.character.name}</span>
            {data?.character.isVerified && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Seal className="text-sage w-4 h-4 flex-shrink-0" />
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("verifiedAt", { date: new Date(data.character.verifiedAt!).toLocaleDateString() })}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
          <div className="font-mono text-[11px] text-muted-foreground">
            {data?.character.vocation} · {data?.character.world}
          </div>
        </div>
        {/* Tag pills */}
        <div className="flex gap-1.5 flex-shrink-0">
          {streak > 0 && (
            <span className="font-mono text-[9px] font-medium tracking-[0.06em] bg-sage-light text-sage px-2 py-0.5 rounded-full uppercase">
              {streak}d streak
            </span>
          )}
          {data?.character.guild.name && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    target="_blank"
                    href={`https://www.tibia.com/community/?subtopic=guilds&page=view&GuildName=${data.character.guild.name}`}
                    className="font-mono text-[9px] font-medium tracking-[0.06em] bg-muted/70 text-muted-foreground px-2 py-0.5 rounded-full uppercase hover:text-foreground transition-colors"
                  >
                    <Shield className="inline w-2.5 h-2.5 mr-0.5" />
                    {data.character.guild.rank}
                  </Link>
                </TooltipTrigger>
                <TooltipContent>{data.character.guild.name}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </div>

      {/* Level + XP */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <div className="font-mono text-[9px] tracking-[0.08em] uppercase text-muted-foreground mb-1">{t("level")}</div>
          <div className="text-[36px] font-light tracking-[-0.04em] text-foreground leading-none">
            <strong className="font-medium">{data?.character.level}</strong>
          </div>
        </div>
        <div>
          <div className="font-mono text-[9px] tracking-[0.08em] uppercase text-muted-foreground mb-1">{t("experience")}</div>
          <div className="font-mono text-[14px] font-medium text-sage">{formatNumberToLocale(totalExperience)}</div>
        </div>
      </div>

      {/* HP / Mana bars */}
      {[
        { label: t("health"), pct: 0.98, color: "#B85050" },
        { label: t("mana"),   pct: 0.95, color: "#4A7AAD" },
      ].map((bar) => (
        <div key={bar.label}>
          <div className="flex justify-between mb-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.06em] text-muted-foreground">{bar.label}</span>
            <span className="font-mono text-[9px] text-muted-foreground">{Math.round(bar.pct * 100)}%</span>
          </div>
          <div className="h-[5px] bg-muted/50 rounded-full overflow-hidden">
            <div className="h-full rounded-full" style={{ width: `${bar.pct * 100}%`, background: bar.color }} />
          </div>
        </div>
      ))}

      {/* 3 circle stat tiles */}
      <div className="flex gap-3">
        {[
          { v: todayXp > 0 ? compactXP(todayXp) : "—", l: t("lastTrack") },
          { v: String(streak), l: t("streakMilestones") },
          { v: String(totalDays), l: t("daysTracked") },
        ].map((s) => (
          <div key={s.l} className="flex-1 bg-muted/30 border border-border/50 rounded-full aspect-square flex flex-col items-center justify-center gap-1 p-2 text-center">
            <div className="text-[17px] font-medium tracking-[-0.02em] text-foreground leading-none">{s.v}</div>
            <div className="font-mono text-[8px] uppercase tracking-[0.04em] text-muted-foreground leading-tight px-1">{s.l}</div>
          </div>
        ))}
      </div>

      {/* Share range */}
      <p className="text-[12px] text-muted-foreground leading-relaxed">
        {t.rich("shareInfo", {
          lower: (chunks) => <strong className="text-foreground font-medium">{chunks}</strong>,
          upper: (chunks) => <strong className="text-foreground font-medium">{chunks}</strong>,
          min: share.lower,
          max: share.upper,
        })}
      </p>

      {/* Goal CTA */}
      {data?.experienceTable && data.experienceTable.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border/50 pt-[14px] mt-auto">
          <span className="text-[12px] text-muted-foreground">{t("goal.cta.description")}</span>
          <Goal experienceTable={data.experienceTable} />
        </div>
      )}
    </Card>
  );
};
