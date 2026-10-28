"use client";

import { SealCheckIcon } from "@phosphor-icons/react";
import {
  type FrameTier,
  getVocationFill,
  ProfileFrame,
  RingProgress,
  VocationAvatar,
} from "@tibiarise/ui";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatNumber } from "@/lib/format";
import { useGetCharacterData } from "@/queries/character-data.queries";
import {
  type Badge,
  type BadgeTier,
  calculateBadges,
} from "@/utils/calculate-badges";
import { levelExperience } from "@/utils/level-formulae";
import { CharacterImageControls } from "./character-image-controls";

const TIER_ORDER: BadgeTier[] = [
  "none",
  "novato",
  "cacador",
  "veterano",
  "mestre",
  "lendario",
];

/** Highest achievement the character holds, or null if none unlocked. */
function topBadge(badges: Badge[]): Badge | null {
  return badges.reduce<Badge | null>((best, badge) => {
    if (TIER_ORDER.indexOf(badge.tier) === 0) return best;
    if (
      !best ||
      TIER_ORDER.indexOf(badge.tier) > TIER_ORDER.indexOf(best.tier)
    ) {
      return badge;
    }
    return best;
  }, null);
}

/**
 * Character header: frame, name, chips, level ring and actions.
 * Every value comes from the character API; nothing is estimated here.
 */
export function ProfileHero() {
  const t = useTranslations("CharacterPage.header");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();

  if (!data) return null;

  const { character, experienceTable } = data;
  const accent = getVocationFill(character.vocation) ?? "var(--brand)";
  const bannerUrl = character.images?.bannerUrl ?? null;
  const avatarUrl = character.images?.avatarUrl ?? null;
  const reportTargetId = (bannerUrl ?? avatarUrl)?.split("/").pop() ?? null;
  const badges = calculateBadges(data);
  const top = topBadge(badges);
  const frameTier: FrameTier = top?.tier ?? "none";

  const latest = experienceTable[0];
  const previous = experienceTable[1];
  const leveledUp =
    latest && previous && latest.level > previous.level ? previous : null;

  const currentLevelXp = levelExperience(character.level);
  const nextLevelXp = levelExperience(character.level + 1);
  const totalXp = latest?.totalExperience ?? 0;
  const levelProgress =
    nextLevelXp > currentLevelXp
      ? (totalXp - currentLevelXp) / (nextLevelXp - currentLevelXp)
      : 0;

  return (
    <section
      className="relative overflow-hidden border-b border-border px-6 pb-10 sm:px-8"
      style={{ "--voc": accent } as React.CSSProperties}
    >
      {bannerUrl && (
        <div className="relative -mx-6 mb-0 h-44 overflow-hidden sm:-mx-8 sm:h-56">
          {/* biome-ignore lint/performance/noImgElement: user banners come from a dynamic origin */}
          <img src={bannerUrl} alt="" className="h-full w-full object-cover" />
          <span className="absolute right-4 top-4 rounded-full bg-paper-2/90 px-3 py-1 font-sans text-[12px] font-medium text-brand-text">
            {t("verified")}
          </span>
        </div>
      )}
      <div className={bannerUrl ? "pt-0" : "pt-10"} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background: `radial-gradient(60% 80% at 15% 0%, color-mix(in srgb, var(--voc) 22%, transparent), transparent 70%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]"
        style={{
          backgroundImage:
            "linear-gradient(to right, color-mix(in srgb, var(--ink) 6%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--ink) 6%, transparent) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />

      <div className="relative flex flex-wrap items-end gap-8">
        <div
          className={
            bannerUrl
              ? "-mt-[72px] shrink-0 -mb-16 sm:-mb-20"
              : "-mb-16 sm:-mb-20"
          }
        >
          <ProfileFrame tier={frameTier} size={bannerUrl ? 168 : 140}>
            <VocationAvatar
              vocation={character.vocation}
              name={character.name}
              photoUrl={avatarUrl}
              size="fill"
            />
          </ProfileFrame>
        </div>

        <div className="min-w-0 flex-1 pt-6">
          <div className="mb-3 flex flex-wrap gap-2">
            {top && (
              <span className="rounded-full bg-gold-tint px-3 py-1 text-[12px] font-medium text-gold-text">
                {t("titleChip", {
                  tier: t(`tiers.${top.tier}`),
                  badge: t(`badges.${top.id}`),
                })}
              </span>
            )}
            {leveledUp && (
              <span className="rounded-full bg-paper-3 px-3 py-1 font-mono text-[12px] text-ink-2">
                {t("levelUp", {
                  from: formatNumber(leveledUp.level, locale),
                  to: formatNumber(latest?.level ?? 0, locale),
                })}
              </span>
            )}
          </div>

          <h1
            className="font-display text-[44px] font-medium leading-none tracking-[-0.02em] text-ink sm:text-[68px]"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            <span className="inline-flex flex-wrap items-center gap-3">
              {character.name}
              {character.isVerified && (
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-brand-tint px-2.5 py-1 font-sans text-[12px] font-medium text-brand-text"
                  title={t("verified")}
                >
                  <SealCheckIcon size={14} weight="fill" aria-hidden="true" />
                  {t("verified")}
                </span>
              )}
            </span>
          </h1>

          <div className="mt-4 flex flex-wrap gap-2 text-[13px]">
            <span className="rounded-full px-3 py-1 text-[var(--voc)] bg-[color-mix(in_srgb,var(--voc)_14%,var(--paper-2))]">
              {character.vocation}
            </span>
            <span className="rounded-full bg-paper-3 px-3 py-1 text-ink-2">
              {character.world}
            </span>
            {character.guild?.name && (
              <span className="rounded-full bg-paper-3 px-3 py-1 text-ink-2">
                {t("guildRank", {
                  rank: character.guild.rank,
                  guild: character.guild.name,
                })}
              </span>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-6">
            <RingProgress
              value={levelProgress}
              size={112}
              strokeWidth={10}
              color="var(--voc)"
            >
              <div className="text-center">
                <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-3">
                  {t("levelLabel")}
                </div>
                <div
                  className="font-display text-[34px] font-medium leading-none text-ink"
                  style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
                >
                  {formatNumber(character.level, locale)}
                </div>
              </div>
            </RingProgress>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/dashboard/characters"
                className="inline-flex h-11 items-center rounded-full bg-brand px-5 text-[14px] font-medium text-[#0d0e10]"
              >
                {t("actions.follow")}
              </Link>
              <Link
                href="/tools/compare-characters"
                className="inline-flex h-11 items-center rounded-full bg-paper-3 px-5 text-[14px] font-medium text-ink"
              >
                {t("actions.compare")}
              </Link>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(window.location.href);
                }}
                className="inline-flex h-11 items-center rounded-full bg-paper-3 px-5 text-[14px] font-medium text-ink"
              >
                {t("actions.share")}
              </button>
            </div>
          </div>
        </div>
      </div>
      {character.isVerified && (
        <div className="relative mt-6">
          <CharacterImageControls
            name={character.name}
            hasBanner={Boolean(bannerUrl)}
            hasAvatar={Boolean(avatarUrl)}
            canReport={Boolean(reportTargetId)}
            reportTargetId={reportTargetId}
          />
        </div>
      )}
    </section>
  );
}
