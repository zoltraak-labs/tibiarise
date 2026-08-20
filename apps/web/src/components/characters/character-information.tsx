"use client";

import { Seal, Shield } from "@phosphor-icons/react";
import {
  Card,
  Skeleton,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import {
  useGetCharacterData,
  useProgressionMetrics,
} from "@/queries/character-data.queries";
import { formatNumberToLocale } from "@/utils/format-number";
import { Goal } from "./goal";

export const CharacterInformation = () => {
  const t = useTranslations("CharacterPage");
  const { data, isLoading } = useGetCharacterData();
  const { metrics } = useProgressionMetrics();
  const totalExperience = data?.experienceTable?.[0]?.totalExperience ?? 0;
  const streak = metrics?.streak ?? 0;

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
  // HP / Mana derived from level + vocation (standard Tibia formulae, base 185 HP / 90 Mana at level 8)
  const hpAndMana = (() => {
    const steps = currentLvl - 8;
    const lower = (data?.character.vocation || "").toLowerCase();
    if (lower.includes("knight"))
      return { hp: 185 + steps * 15, mana: 90 + steps * 5 };
    if (lower.includes("paladin"))
      return { hp: 185 + steps * 10, mana: 90 + steps * 15 };
    if (lower.includes("sorcerer") || lower.includes("druid"))
      return { hp: 185 + steps * 5, mana: 90 + steps * 30 };
    return { hp: 185 + steps * 5, mana: 90 + steps * 5 };
  })();

  const share = {
    lower: Math.ceil(currentLvl / 1.5),
    upper: Math.floor(currentLvl * 1.5),
  };

  const lastTrackXp = metrics?.window[0]?.experience ?? 0;
  const totalDays = metrics?.totalTrackedDays ?? 0;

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
        <div className="w-10 h-10 rounded-pill bg-sage-light border-2 border-sage-mid flex items-center justify-center font-mono text-[14px] font-medium text-sage flex-shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[16px] font-medium text-ink truncate">
              {data?.character.name}
            </span>
            {data?.character.isVerified && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger>
                    <Seal className="text-sage w-4 h-4 flex-shrink-0" />
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("verifiedAt", {
                      date: new Date(
                        data.character.verifiedAt!,
                      ).toLocaleDateString(),
                    })}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </div>
          <div className="font-mono text-[11px] text-ink-3">
            {data?.character.vocation} · {data?.character.world}
          </div>
        </div>
        {/* Tag pills */}
        <div className="flex gap-1.5 flex-shrink-0">
          {streak > 0 && (
            <span className="font-mono text-[9px] font-medium tracking-[0.06em] bg-sage-light text-sage px-2 py-0.5 rounded-pill uppercase">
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
                    className="font-mono text-[9px] font-medium tracking-[0.06em] bg-paper-3 text-ink-3 px-2 py-0.5 rounded-pill uppercase hover:text-ink transition-colors border border-border"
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
          <div className="font-mono text-[9px] tracking-[0.08em] uppercase text-ink-3 mb-1">
            {t("level")}
          </div>
          <div className="text-[34px] font-light tracking-[-0.04em] text-ink leading-none">
            <strong className="font-medium">{data?.character.level}</strong>
          </div>
        </div>
        <div>
          <div className="font-mono text-[9px] tracking-[0.08em] uppercase text-ink-3 mb-1">
            {t("experience")}
          </div>
          <div className="font-mono text-[14px] font-medium text-sage">
            {formatNumberToLocale(totalExperience)}
          </div>
        </div>
      </div>

      {/* HP / Mana bars */}
      {[
        { label: t("health"), value: hpAndMana.hp, color: "#B85050" },
        { label: t("mana"), value: hpAndMana.mana, color: "#4A7AAD" },
      ].map((bar) => (
        <div key={bar.label}>
          <div className="flex justify-between mb-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-3">
              {bar.label}
            </span>
            <span className="font-mono text-[10px] text-ink-3">
              {formatNumberToLocale(bar.value)}
            </span>
          </div>
          <div className="h-1.5 bg-paper-3 rounded-[3px] overflow-hidden">
            <div
              className="h-full w-full rounded-[3px]"
              style={{ background: bar.color }}
            />
          </div>
        </div>
      ))}

      {/* Stat chips. The streak lives in the pill above and in the hero; it is
          deliberately not repeated here. */}
      <div className="flex gap-2">
        {[
          {
            v: lastTrackXp !== 0 ? compactXP(lastTrackXp) : "—",
            l: t("lastTrack"),
          },
          { v: String(totalDays), l: t("daysTracked") },
        ].map((s) => (
          <div
            key={s.l}
            className="flex-1 bg-paper-3 border border-border rounded-sm p-2.5 text-center"
          >
            <div className="text-[16px] font-medium tracking-[-0.02em] text-ink leading-none mb-1">
              {s.v}
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.04em] text-ink-3 leading-tight">
              {s.l}
            </div>
          </div>
        ))}
      </div>

      {/* Share range */}
      <p className="text-[12px] text-ink-3 leading-relaxed">
        {t.rich("shareInfo", {
          lower: (chunks) => (
            <strong className="text-ink font-medium">{chunks}</strong>
          ),
          upper: (chunks) => (
            <strong className="text-ink font-medium">{chunks}</strong>
          ),
          min: share.lower,
          max: share.upper,
        })}
      </p>

      {/* Goal CTA */}
      {data?.experienceTable && data.experienceTable.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-border pt-[14px] mt-auto">
          <span className="text-[12px] text-ink-3">
            {t("goal.cta.description")}
          </span>
          <Goal experienceTable={data.experienceTable} />
        </div>
      )}
    </Card>
  );
};
