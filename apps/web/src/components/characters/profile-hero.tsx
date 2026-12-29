"use client";

import { applyFrameChoice, BADGE_TIER_ORDER } from "@tibiarise/shared";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  type FrameTier,
  ProfileFrame,
  RingProgress,
  VocationAvatar,
  vocationCssVars,
} from "@tibiarise/ui";
import { isSameDay, subDays } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/routing";
import { track } from "@/lib/analytics";
import {
  type AppLocale,
  calendarDay,
  formatDate,
  formatNumber,
} from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";
import { useGetCharacterData } from "@/queries/character-data.queries";
import {
  calculateBadges,
  frameTierOf,
  sortByTier,
} from "@/utils/calculate-badges";
import { levelExperience } from "@/utils/level-formulae";
import { HeroShowcase } from "./achievements-section";
import { AvatarSlot, BannerSlot, ImageFooter } from "./character-image-slots";
import {
  CharacterImageUploadProvider,
  useCharacterImageUpload,
} from "./character-image-upload";

const SPARK = "M6 0l1.3 4.2L11.5 6 7.3 7.3 6 12 4.7 7.3.5 6l4.2-1.8z";
const CHECK = "M2.5 6.2l2.3 2.3 4.7-5";

const HERO_BACKGROUND =
  "radial-gradient(90% 130% at 100% 0%, color-mix(in srgb, var(--voc) 22%, transparent), transparent 55%), radial-gradient(80% 120% at 0% 0%, light-dark(rgba(232,180,60,0.16), rgba(246,211,101,0.12)), transparent 45%), var(--paper-2)";

const GRID_LINE = "color-mix(in srgb, var(--ink) 6%, transparent)";

/** Steps the hero name down for long names so it fits on one line. */
function nameSizeClass(name: string) {
  if (name.length > 22) return "text-[26px] sm:text-[40px]";
  if (name.length > 16) return "text-[30px] sm:text-[46px]";
  return "text-[44px] sm:text-[68px]";
}

/**
 * "Compartilhar": copies the page link (it carries the level-up OG image)
 * and offers the same image as a download.
 */
function ShareMenu({ name }: { name: string }) {
  const t = useTranslations("CharacterPage.header.actions");
  const locale = useLocale();
  const imageUrl = `/api/og/levelup/${encodeURIComponent(name)}?locale=${locale}`;

  const copyLink = async () => {
    track("share_action", {
      surface: "character_profile",
      action: "copy_link",
    });
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex h-11 items-center rounded-full bg-paper-3 px-4 text-[14px] text-ink hover:bg-paper-4"
        >
          {t("share")}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[200px]">
        <DropdownMenuItem
          className="min-h-11"
          onSelect={() => {
            void copyLink();
          }}
        >
          {t("copyLink")}
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <a
            href={imageUrl}
            download={`tibiarise-${name}.png`}
            onClick={() =>
              track("share_action", {
                surface: "og_card",
                action: "download",
              })
            }
          >
            {t("downloadImage")}
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link href={`/card/${encodeURIComponent(name)}`}>
            {t("riseCard")}
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Character header: frame, name, chips, level ring, actions and the showcase
 * band. Every value comes from the character API; nothing is estimated here.
 * Verified profiles get the photo and banner upload around it.
 */
export function ProfileHero() {
  const { data } = useGetCharacterData();
  if (!data) return null;
  if (!data.character.isVerified) return <HeroBody />;
  return (
    <CharacterImageUploadProvider name={data.character.name}>
      <HeroBody />
    </CharacterImageUploadProvider>
  );
}

function HeroBody() {
  const t = useTranslations("CharacterPage.header");
  const locale = useLocale() as AppLocale;
  const { data } = useGetCharacterData();
  const upload = useCharacterImageUpload();
  const hydrated = useHydrated();

  if (!data) return null;

  const { character, experienceTable } = data;
  // Re-declared here so the header keeps its accent wherever it is mounted.
  const vocationVars = {
    "--voc": "var(--brand)",
    "--voc-text": "var(--brand-text)",
    "--voc-tint": "var(--brand-tint)",
    ...vocationCssVars(character.vocation),
  } as React.CSSProperties;
  const savedBanner = character.images?.bannerUrl ?? null;
  // A file being uploaded shows right away, before the server answers.
  const bannerUrl = upload?.preview.banner ?? savedBanner;
  const avatarUrl =
    upload?.preview.avatar ?? character.images?.avatarUrl ?? null;
  const reportTargetId =
    character.images?.bannerId ?? character.images?.avatarId ?? null;
  const badges = calculateBadges(data);
  const frameTier: FrameTier = applyFrameChoice(
    frameTierOf(badges),
    data.achievements?.frameChoice,
    BADGE_TIER_ORDER,
  );
  // The title chip shows the owner's first pinned achievement, else the best.
  const featured = data.achievements?.featured ?? [];
  const earned = sortByTier(badges).filter((badge) => badge.tier !== "none");
  const top =
    featured
      .map((id) => earned.find((badge) => badge.id === id))
      .find(Boolean) ?? earned[0];

  const latest = experienceTable[0];
  const previous = experienceTable[1];
  const leveledUp =
    latest && previous && latest.level > previous.level ? previous : null;
  const latestDay = latest ? calendarDay(latest.day) : null;
  // "Yesterday" depends on the viewer's clock: decide it after hydration so
  // cached HTML and the client agree on the first render (React #418).
  const leveledUpYesterday =
    hydrated && latestDay
      ? isSameDay(latestDay, subDays(new Date(), 1))
      : false;

  const currentLevelXp = levelExperience(character.level);
  const nextLevelXp = levelExperience(character.level + 1);
  const totalXp = latest?.totalExperience ?? 0;
  const levelProgress =
    nextLevelXp > currentLevelXp
      ? Math.min(
          Math.max(
            (totalXp - currentLevelXp) / (nextLevelXp - currentLevelXp),
            0,
          ),
          1,
        )
      : 0;
  const percent = Math.round(levelProgress * 100);
  const nextLevel = formatNumber(character.level + 1, locale);
  const guildUrl = `https://www.tibia.com/community/?subtopic=guilds&page=view&GuildName=${encodeURIComponent(character.guild?.name ?? "")}`;

  const chipClass =
    "rounded-full bg-paper-3 px-3 py-[5px] text-[13px] text-ink";

  return (
    <section
      className="relative overflow-hidden rounded-[32px] shadow-[var(--shadow)]"
      style={{ ...vocationVars, background: HERO_BACKGROUND }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(70%_120%_at_90%_0%,#000,transparent_70%)]"
        style={{
          backgroundImage: `linear-gradient(${GRID_LINE} 1px, transparent 1px), linear-gradient(90deg, ${GRID_LINE} 1px, transparent 1px)`,
          backgroundSize: "32px 32px",
        }}
      />

      <BannerSlot bannerUrl={savedBanner} verified={character.isVerified} />

      <div
        className={`relative flex flex-wrap gap-7 px-6 sm:px-8 ${
          bannerUrl ? "items-start pt-6 pb-8" : "items-center py-8"
        }`}
      >
        <div
          className={`flex min-w-0 flex-[999_1_460px] flex-col gap-6 sm:flex-row ${
            bannerUrl ? "sm:items-end" : "sm:items-center"
          }`}
        >
          <div
            className={`shrink-0 self-start ${
              bannerUrl
                ? // Rises 72px over the banner (spec §5); start-aligned so the
                  // negative margin isn't swallowed by the row's end alignment.
                  // 72px over the banner plus the row's 24px top padding.
                  "-mt-[96px] rounded-full shadow-[0_0_0_6px_var(--paper-2)]"
                : "sm:self-auto"
            }`}
          >
            <AvatarSlot hasAvatar={Boolean(avatarUrl)}>
              <ProfileFrame
                tier={frameTier}
                size={bannerUrl ? 168 : 140}
                tag={frameTier !== "none" ? t(`tiers.${frameTier}`) : undefined}
              >
                <VocationAvatar
                  vocation={character.vocation}
                  name={character.name}
                  photoUrl={avatarUrl}
                  size="fill"
                />
              </ProfileFrame>
            </AvatarSlot>
          </div>

          <div className="flex min-w-0 flex-col gap-2.5">
            {(top || leveledUp) && (
              <div className="flex flex-wrap gap-1.5">
                {top && (
                  <span className="rounded-full bg-gold-tint px-2.5 py-1 text-[12px] font-medium text-gold-text">
                    {t(`titles.${top.id}`, { tier: t(`tiers.${top.tier}`) })}
                  </span>
                )}
                {leveledUp && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full py-1 pl-2 pr-2.5 text-[12px] font-medium"
                    style={{
                      background: "var(--voc-tint)",
                      color: "var(--voc-text)",
                    }}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      aria-hidden="true"
                      fill="currentColor"
                      className="twinkle"
                    >
                      <path d={SPARK} />
                    </svg>
                    {leveledUpYesterday || !latestDay
                      ? t("levelUp", {
                          from: formatNumber(leveledUp.level, locale),
                          to: formatNumber(latest?.level ?? 0, locale),
                        })
                      : t("levelUpOn", {
                          date: formatDate(latestDay, locale, {
                            day: "numeric",
                            month: "short",
                          }),
                          from: formatNumber(leveledUp.level, locale),
                          to: formatNumber(latest?.level ?? 0, locale),
                        })}
                  </span>
                )}
              </div>
            )}

            <div>
              <h1
                className={`min-w-0 break-words font-display font-semibold leading-[0.95] tracking-[-0.03em] text-ink ${nameSizeClass(character.name)}`}
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {character.name}
                {character.isVerified && (
                  <span
                    role="img"
                    aria-label={t("verified")}
                    title={t("verified")}
                    className="ml-2.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full align-middle"
                    style={{ background: "var(--voc)" }}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      aria-hidden="true"
                      fill="none"
                      stroke="#0D0E10"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d={CHECK} />
                    </svg>
                  </span>
                )}
              </h1>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {character.vocation && (
                <span className={`${chipClass} font-medium`}>
                  {character.vocation}
                </span>
              )}
              <span className={chipClass}>{character.world}</span>
              {character.guild?.name && (
                <a
                  href={guildUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={chipClass}
                >
                  {character.guild.name}
                  {character.guild.rank && (
                    <span className="text-ink-3">
                      {" "}
                      · {character.guild.rank}
                    </span>
                  )}
                </a>
              )}
            </div>

            <div className="text-[13px] text-ink-3">
              {t("trackedFor", { days: data.pagination.total })} ·{" "}
              {t("shareRange", {
                min: Math.ceil(character.level / 1.5),
                max: Math.floor(character.level * 1.5),
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-[1_1_340px] flex-wrap items-center justify-end gap-6">
          <RingProgress
            value={levelProgress}
            size={136}
            strokeWidth={10}
            color="var(--voc)"
            label={t("levelProgress", {
              level: formatNumber(character.level, locale),
              percent,
              next: nextLevel,
            })}
          >
            <div className="flex flex-col items-center">
              <span className="text-[11px] font-medium uppercase tracking-[0.04em] text-ink-3">
                {t("levelLabel")}
              </span>
              <span
                className="font-display text-[40px] font-semibold leading-none tracking-[-0.02em] text-ink [font-variant-numeric:lining-nums]"
                style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
              >
                {formatNumber(character.level, locale)}
              </span>
              <span className="text-[11px] text-ink-3">
                {t("ringToNext", { percent, next: nextLevel })}
              </span>
            </div>
          </RingProgress>

          <div className="flex flex-col gap-1">
            <div className="flex gap-2">
              <Link
                href={`/tools/compare-characters?a=${encodeURIComponent(character.name)}`}
                className="inline-flex h-11 items-center rounded-full bg-paper-3 px-4 text-[14px] text-ink hover:bg-paper-4"
              >
                {t("actions.compare")}
              </Link>
              <ShareMenu name={character.name} />
            </div>
            {!character.isVerified && (
              <Link
                href={`/dashboard?name=${encodeURIComponent(character.name)}`}
                className="inline-flex min-h-11 items-center justify-center text-[13px] text-ink-2 underline-offset-4 hover:text-ink hover:underline"
              >
                {t("actions.claim")}
              </Link>
            )}
          </div>
        </div>
      </div>

      <HeroShowcase />

      <ImageFooter
        hasAvatar={Boolean(avatarUrl)}
        reportTargetId={reportTargetId}
      />
    </section>
  );
}
