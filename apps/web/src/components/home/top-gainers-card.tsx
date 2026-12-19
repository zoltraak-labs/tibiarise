"use client";

import { ActiveIndicator, ProfileFrame, VocationAvatar } from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { PvpTypeGainers, TopGainer } from "@/app/actions/home";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatCompact, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BadgeTier } from "@/utils/calculate-badges";

const ALL = "all";
/** Grows a 34px pill to a 44px hit area without changing its look. */
const HIT_44 =
  "relative after:absolute after:inset-x-0 after:-inset-y-[5px] after:content-['']";

/** "Open PvP" → "Open". The filter pills already say they are world types. */
const shortPvpType = (pvpType: string) => pvpType.replace(/\s*PvP$/i, "");

/**
 * "Quem mais upou ontem": top XP gainers of the latest day, names link to the
 * profile. A pill per PvP type narrows the list, since worlds where deaths can
 * be bought (Hardcore) inflate the numbers. Every list ships with the page.
 */
export function TopGainersCard({
  gainers,
  byPvpType,
  tiers = {},
}: {
  gainers: TopGainer[];
  byPvpType: PvpTypeGainers[];
  /** Frame tier by character name; a missing name gets the plain frame. */
  tiers?: Record<string, BadgeTier>;
}) {
  const t = useTranslations("Homepage.Bento");
  const locale = useLocale() as AppLocale;
  const [pvpType, setPvpType] = useState(ALL);

  const selected = byPvpType.find((group) => group.pvpType === pvpType);
  const rows = selected?.gainers ?? gainers;

  return (
    <section
      aria-labelledby="home-top-gainers"
      data-reveal=""
      className="min-w-0 flex-[999_1_560px] rounded-[32px] bg-paper-2 p-6 shadow-[var(--shadow)]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2
            id="home-top-gainers"
            className="font-display text-[26px] font-semibold tracking-[-0.015em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("risingStars.title")}
          </h2>
          <p className="mt-0.5 text-[13px] text-ink-2">
            {selected
              ? t("risingStars.subtitlePvp", { type: selected.pvpType })
              : t("risingStars.subtitle")}
          </p>
        </div>
        <Link
          href="/world"
          className="inline-flex min-h-11 items-center rounded-full bg-paper-3 px-4 text-[13px] text-ink"
        >
          {t("risingStars.cta")}
        </Link>
      </div>

      {byPvpType.length > 1 && (
        <div
          role="group"
          aria-label={t("risingStars.filterLabel")}
          className="relative mt-4 flex flex-wrap gap-x-1.5 gap-y-2.5"
        >
          <ActiveIndicator className="bg-ink" />
          {[ALL, ...byPvpType.map((group) => group.pvpType)].map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={pvpType === option}
              onClick={() => setPvpType(option)}
              className={cn(
                "press h-[34px] rounded-full px-3.5 text-[13px]",
                HIT_44,
                pvpType === option
                  ? "text-paper"
                  : "bg-paper-3 text-ink hover:bg-border",
              )}
            >
              {option === ALL
                ? t("risingStars.filterAll")
                : shortPvpType(option)}
            </button>
          ))}
        </div>
      )}

      {rows.length > 0 ? (
        <ol className="mt-4 flex flex-col gap-1.5">
          {rows.map((gainer, index) => (
            <li key={gainer.id}>
              <Link
                href={`/character/${encodeURIComponent(gainer.characterName)}`}
                className={cn(
                  "lift flex items-center gap-3 rounded-[20px] px-3 py-3 text-ink sm:gap-4 sm:px-3.5",
                  index === 0 && "bg-paper-3",
                )}
              >
                <span
                  className={cn(
                    "w-7 text-xl font-semibold tabular-nums",
                    index === 0 ? "text-brand-text" : "text-ink-2",
                  )}
                >
                  {index + 1}
                </span>
                <ProfileFrame
                  tier={tiers[gainer.characterName] ?? "none"}
                  size={52}
                >
                  <VocationAvatar
                    vocation={gainer.vocation}
                    name={gainer.characterName}
                    photoUrl={gainer.photoUrl}
                    size="fill"
                  />
                </ProfileFrame>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold">
                    {gainer.characterName}
                  </span>
                  <span className="block text-[13px] text-ink-2">
                    {t("risingStars.level", { level: gainer.level })}
                  </span>
                </span>
                <span className="shrink-0 text-lg font-semibold tracking-[-0.02em] text-brand-text tabular-nums">
                  <span className="sm:hidden">
                    +{formatCompact(gainer.value, locale)}
                  </span>
                  <span className="hidden sm:inline">
                    +{formatNumber(gainer.value, locale)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="py-6 text-center text-sm text-ink-2">
          {t("risingStars.empty")}
        </p>
      )}
    </section>
  );
}
