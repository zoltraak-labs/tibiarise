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
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import {
  useGetCharacterData,
  useProgressionMetrics,
} from "@/queries/character-data.queries";
import {
  useCompactNumber,
  useLocalizedNumber,
} from "@/utils/use-localized-number";
import { Goal } from "./goal";

export const CharacterInformation = () => {
  const t = useTranslations("CharacterPage");
  const format = useFormatter();
  const fmtNumber = useLocalizedNumber();
  const fmtCompact = useCompactNumber();
  const { data, isLoading } = useGetCharacterData();
  const { metrics } = useProgressionMetrics();
  // Read off the derivation rather than the raw table, so this figure and the
  // achievement threshold that reads it cannot disagree.
  const totalExperience = metrics?.storedTotalExperience ?? null;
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

  // Null only when there is no observation at all. A tracked day that gained
  // nothing is a real zero and is rendered as one: the em dash is reserved for
  // figures the data cannot support, and using it here contradicted the same
  // zero rendered twice more on this screen.
  const lastTrackXp = metrics?.window[0]?.experience ?? null;
  const totalDays = metrics?.totalTrackedDays ?? 0;

  const verifiedOn = data?.character.verifiedAt
    ? format.dateTime(new Date(data.character.verifiedAt), {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : "";

  return (
    <Card radius="md" padding="md" className="flex flex-col gap-[14px]">
      {/* Header: avatar + name + badges */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="w-10 h-10 rounded-pill bg-sage-light border border-sage-mid flex items-center justify-center font-mono text-[14px] font-medium text-sage-dark flex-shrink-0">
          {initials}
        </div>
        <div className="min-w-[8rem] flex-1">
          <div className="flex items-start gap-1.5">
            <h2 className="text-[16px] font-medium text-ink break-words">
              {data?.character.name}
            </h2>
            {data?.character.isVerified && data.character.verifiedAt && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={t("verifiedAt", {
                        date: verifiedOn,
                      })}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm"
                    >
                      <Seal className="text-sage w-4 h-4" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {t("verifiedAt", { date: verifiedOn })}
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
        <div className="flex flex-wrap items-center gap-1.5">
          {streak > 0 && (
            <span className="font-mono text-[11px] font-medium tracking-[0.06em] bg-sage-light text-sage-dark px-2 py-0.5 rounded-pill uppercase">
              {t("streakPill", { days: streak })}
            </span>
          )}
          {data?.character.guild.name && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    target="_blank"
                    href={`https://www.tibia.com/community/?subtopic=guilds&page=view&GuildName=${data.character.guild.name}`}
                    className="inline-flex min-h-11 items-center gap-1 rounded-pill border border-border bg-paper-3 px-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-ink-3 transition-colors hover:text-ink"
                  >
                    <Shield className="w-3 h-3" aria-hidden="true" />
                    {data.character.guild.rank}
                  </Link>
                </TooltipTrigger>
                <TooltipContent>{data.character.guild.name}</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
      </div>

      {/* Total experience. The level itself is the hero's job now — repeating it
          here at 34px was the largest duplicated figure on the page. */}
      <div>
        <div className="font-mono text-[11px] tracking-[0.08em] uppercase text-ink-3 mb-1">
          {t("experience")}
        </div>
        <div className="font-mono text-[15px] font-medium text-sage">
          {totalExperience === null ? "—" : fmtNumber(totalExperience)}
        </div>
      </div>

      {/* HP / Mana are computed from level and vocation, not read from the game.
          They used to render as full-width bars filled to 100%, which reads as a
          measured gauge. Shown as labelled figures with their provenance stated
          instead. */}
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: t("health"), value: hpAndMana.hp },
          { label: t("mana"), value: hpAndMana.mana },
        ].map((stat) => (
          <div key={stat.label}>
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-ink-3 mb-1">
              {stat.label}
            </div>
            <div className="font-mono text-[14px] font-medium text-ink-2">
              {fmtNumber(stat.value)}
            </div>
          </div>
        ))}
      </div>
      <p className="font-mono text-[11px] leading-relaxed text-ink-3">
        {t("derivedStatsNote")}
      </p>

      {/* Stat chips. The streak lives in the pill above and in the hero; it is
          deliberately not repeated here. */}
      <div className="flex gap-2">
        {[
          {
            v: lastTrackXp === null ? "—" : fmtCompact(lastTrackXp),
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
            <div className="font-mono text-[11px] uppercase tracking-[0.04em] text-ink-3 leading-tight">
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
          <Goal />
        </div>
      )}
    </Card>
  );
};
