"use client";

import {
  AchievementBadge,
  type AchievementTier,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/routing";
import { limitText } from "@/lib/achievements-ui";
import type { AppLocale } from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { useSocialProfile } from "@/queries/social.queries";
import { BADGE_GLYPHS } from "@/utils/badge-glyphs";
import {
  type Badge,
  type BadgeId,
  type BadgeTier,
  calculateBadges,
  frameProgressOf,
  frameTierOf,
  sortByTier,
} from "@/utils/calculate-badges";

type Translate = ReturnType<typeof useTranslations>;

/** A badge amount with its unit, from the limit tables ("100 server saves", "10.000 kk"). */
function badgeAmount(
  t: Translate,
  id: BadgeId,
  value: number,
  locale: AppLocale,
): string {
  return t(`achievements.amounts.${id}`, { n: limitText(id, value, locale) });
}

const GLYPHS = BADGE_GLYPHS;

const NEXT_TIER: Record<BadgeTier, BadgeTier | null> = {
  none: "novato",
  novato: "cacador",
  cacador: "veterano",
  veterano: "mestre",
  mestre: "lendario",
  lendario: null,
};

/** Gold for Veterano, muted for locked, plain ink for the rest. */
function tierTextClass(tier: BadgeTier): string {
  if (tier === "veterano") return "text-gold-text";
  if (tier === "none") return "text-ink-3";
  return "text-ink";
}

function tierPillClass(tier: BadgeTier): string {
  if (tier === "veterano") return "bg-gold-tint text-gold-text";
  if (tier === "none") return "bg-ink-4 text-ink-3";
  return "bg-paper-2 text-ink";
}

/** Where the badge stands: the next tier, what unlocks it, or the top tier reached. */
function badgeStatus(t: Translate, badge: Badge, locale: AppLocale): string {
  const next = NEXT_TIER[badge.tier];
  const target =
    badge.category === "desempenho"
      ? t("achievements.topShare", { pct: badge.threshold * 100 })
      : badgeAmount(t, badge.id, badge.threshold, locale);
  if (next === null) return t("achievements.complete", { target });
  if (badge.locked)
    return t(`achievements.lock.${badge.lock}`, { n: badge.missing ?? 10 });
  if (!badge.unlocked) return t("achievements.unlocksAt", { target });
  return t("achievements.nextTier", {
    tier: t(`header.tiers.${next}`),
    target,
  });
}

/** The badge art, with its meaning and status on hover or focus. */
function BadgeGlyph({
  badge,
  size,
  label,
}: {
  badge: Badge;
  size: number;
  label: string;
}) {
  const t = useTranslations("CharacterPage");
  const locale = useLocale() as AppLocale;
  const tier = badge.unlocked
    ? t(`header.tiers.${badge.tier}`)
    : badge.locked
      ? t("achievements.locked")
      : t("achievements.notYet");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="shrink-0 cursor-help rounded-full">
          <AchievementBadge
            glyph={GLYPHS[badge.id]}
            tier={badge.tier as AchievementTier}
            locked={!badge.unlocked && badge.locked}
            size={size}
            label={label}
          />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-64 rounded-[14px] px-3 py-2 text-[12px]">
        <div className="font-semibold">
          {label} · {tier}
        </div>
        <div className="opacity-80">{t(`achievements.items.${badge.id}`)}</div>
        <div className="mt-0.5">{badgeStatus(t, badge, locale)}</div>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Hero band: the character's three best achievements and the one closest to
 * its next tier. Hidden parts disappear when there is nothing to show.
 */
export function HeroShowcase() {
  const t = useTranslations("CharacterPage");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  const { data: social } = useSocialProfile(data?.character.name ?? "");
  if (!data) return null;
  // Only the verified owner can pin achievements (see setFeaturedAchievements).
  const isOwner =
    data.character.isVerified && social?.viewer.isOwnCharacter === true;

  const badges = calculateBadges(data);
  const earned = sortByTier(badges).filter((badge) => badge.unlocked);
  // The verified owner's pinned achievements come first; the best fill the rest.
  const pinned = (data.achievements?.featured ?? [])
    .map((id) => earned.find((badge) => badge.id === id))
    .filter((badge): badge is Badge => Boolean(badge));
  const showcase = [
    ...pinned,
    ...earned.filter((badge) => !pinned.includes(badge)),
  ].slice(0, 3);
  const closestId = frameProgressOf(badges).closest[0]?.id;
  const next = badges.find((badge) => badge.id === closestId);
  if (showcase.length === 0 && !next) return null;

  const nextTier = next ? NEXT_TIER[next.tier] : null;
  const nextName = next ? t(`header.badges.${next.id}`) : "";

  return (
    <div
      data-reveal=""
      className="relative flex flex-wrap items-stretch gap-6 border-t border-border px-6 pb-7 pt-6 sm:px-8"
    >
      {showcase.length > 0 && (
        <div className="min-w-0 flex-[999_1_520px]">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[13px] font-medium text-ink-3">
              {t("header.showcase")}
            </h2>
            {isOwner && (
              <Link
                href={`/character/${encodeURIComponent(data.character.name)}/conquistas`}
                className="text-[13px] text-ink-3 hover:text-ink hover:underline"
              >
                {t("header.pickShowcase")}
              </Link>
            )}
          </div>
          <ul className="mt-3.5 flex flex-wrap gap-7">
            {showcase.map((badge) => {
              const name = t(`header.badges.${badge.id}`);
              return (
                <li key={badge.id} className="flex items-center gap-3.5">
                  <BadgeGlyph badge={badge} size={72} label={name} />
                  <div>
                    <div className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                      {name}
                    </div>
                    <div
                      className={`text-[12px] font-medium ${tierTextClass(badge.tier)}`}
                    >
                      {t(`header.tiers.${badge.tier}`)}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {next && nextTier && (
        <div className="flex flex-[1_1_300px] items-center gap-3.5 rounded-[22px] bg-paper-3 px-[18px] py-4">
          <BadgeGlyph badge={next} size={60} label={nextName} />
          <div className="min-w-0 flex-1">
            <div className="text-[12px] text-ink-3">
              {t("nextAchievement.title")}
            </div>
            <div className="text-[15px] font-semibold text-ink">{nextName}</div>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-4"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(Math.min(next.progress, 1) * 100)}
              aria-label={nextName}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(next.progress, 1) * 100}%`,
                  background: "var(--voc)",
                }}
              />
            </div>
            <div className="mt-1.5 text-[12px] text-ink-3">
              {next.category === "desempenho"
                ? t("nextAchievement.enterTop", {
                    pct: next.threshold * 100,
                  })
                : t("nextAchievement.remaining", {
                    target: badgeAmount(
                      t,
                      next.id,
                      Math.max(next.threshold - next.current, 0),
                      locale,
                    ),
                  })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AchievementsSection() {
  const t = useTranslations("CharacterPage");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  const [showHowTo, setShowHowTo] = useState(false);

  if (!data) return null;

  const badges = calculateBadges(data);
  const unlocked = badges.filter((badge) => badge.unlocked);
  const top = frameTierOf(badges);

  return (
    <section
      aria-labelledby="achievements-title"
      data-reveal=""
      className="rounded-[32px] bg-paper-2 p-7 shadow-[var(--shadow)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="achievements-title"
            className="font-display text-[32px] font-semibold tracking-[-0.02em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("achievements.title")}
          </h2>
          <p className="mt-0.5 text-[14px] text-ink-3">
            {t("achievements.summary", {
              n: unlocked.length,
              total: badges.length,
            })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {top !== "none" && (
            <span className="inline-flex items-center rounded-full bg-gold-tint px-3 py-[5px] text-[12px] font-medium text-gold-text">
              {t("achievements.currentFrame", {
                tier: t(`header.tiers.${top}`),
              })}
            </span>
          )}
          <Link
            href={`/character/${encodeURIComponent(data.character.name)}/conquistas`}
            className="press inline-flex min-h-11 items-center rounded-full bg-paper-3 px-3 text-[13px] text-ink"
          >
            {t("achievements.viewAll")}
          </Link>
          <button
            type="button"
            aria-expanded={showHowTo}
            aria-controls="achievements-how"
            onClick={() => setShowHowTo((value) => !value)}
            className="press min-h-11 rounded-full bg-paper-3 px-3 text-[13px] text-ink"
          >
            {t("achievements.howTo")}
          </button>
        </div>
      </div>
      {showHowTo && (
        <p
          id="achievements-how"
          className="mt-4 rounded-[18px] bg-paper-3 px-4 py-3 text-[13px] text-ink-2"
        >
          {t("achievements.howToText")}
        </p>
      )}
      <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
        {badges.map((badge) => {
          const name = t(`header.badges.${badge.id}`);
          const lockedTier: BadgeTier = badge.unlocked ? badge.tier : "none";
          return (
            <li
              key={badge.id}
              className="flex items-center gap-3.5 rounded-[24px] bg-paper-3 p-[18px]"
            >
              <BadgeGlyph badge={badge} size={68} label={name} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[15px] font-semibold ${badge.unlocked ? "text-ink" : "text-ink-3"}`}
                  >
                    {name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${tierPillClass(lockedTier)}`}
                  >
                    {badge.unlocked
                      ? t(`header.tiers.${badge.tier}`)
                      : badge.locked
                        ? t("achievements.locked")
                        : t("achievements.notYet")}
                  </span>
                </div>
                <div className="mt-0.5 text-[12px] text-ink-3">
                  {t(`achievements.items.${badge.id}`)}
                </div>
                <div className="mt-1.5 text-[12px] text-ink">
                  {badgeStatus(t, badge, locale)}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
