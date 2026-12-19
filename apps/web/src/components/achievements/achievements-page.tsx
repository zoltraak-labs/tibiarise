import {
  type BadgeId,
  COLLECTION_BADGE_IDS,
  COLLECTION_TIERS,
  type CollectionBadgeId,
  cohortLevelRange,
  flagOutlierDays,
  MIN_TRACKED_DAYS,
  PERCENTILE_TIERS,
  PERFORMANCE_BADGE_IDS,
  tierRank,
  vocationFamilyOf,
} from "@tibiarise/shared";
import {
  AchievementCard,
  type AchievementLadderStep,
  type AchievementTier,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Chip,
  FrameLadder,
  type FrameTier,
  KpiCard,
  ProfileFrame,
  VocationAvatar,
  vocationCssVars,
} from "@tibiarise/ui";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import {
  badgeValue,
  FEATURED_MAX,
  formatPercent,
  limitText,
  TIER_KEYS,
} from "@/lib/achievements-ui";
import {
  type AppLocale,
  formatCompact,
  formatDate,
  formatNumber,
} from "@/lib/format";
import type { CharacterData } from "@/models/character-data.model";
import type { AchievementRarity } from "@/services/character/get-achievement-rarity";
import { BADGE_GLYPHS } from "@/utils/badge-glyphs";
import {
  type Badge,
  calculateBadges,
  frameProgressOf,
  frameTierOf,
} from "@/utils/calculate-badges";
import { FeatureToggle } from "./feature-toggle";
import { MigrationNotice } from "./migration-notice";
import { OutlierChart } from "./outlier-chart";

const CARD = "rounded-[28px] bg-paper-2 p-6 shadow-[var(--shadow)]";

function isLocked(badge: Badge): boolean {
  return (
    badge.locked ||
    (badge.category === "desempenho" &&
      badge.tier === "none" &&
      badge.currentPercentile === null)
  );
}

/** Days until the badge reaches its next limit at the last-30-days pace. */
function monthsToGo(badge: Badge, data: CharacterData): number | null {
  const last30 = data.experienceTable.slice(-30);
  if (last30.length < 7 || badge.progress >= 1) return null;
  let perDay = 0;
  let remaining = 0;
  if (badge.id === "a_grande_conta") {
    perDay =
      last30.reduce((sum, day) => sum + day.experience, 0) / last30.length;
    remaining = badge.threshold - badge.current;
  } else if (badge.id === "presenca") {
    perDay = last30.filter((day) => day.experience > 0).length / last30.length;
    remaining = badge.threshold - badge.current;
  } else {
    return null;
  }
  if (perDay <= 0 || remaining <= 0) return null;
  return Math.max(1, Math.ceil(remaining / perDay / 30));
}

export async function AchievementsPage({
  data,
  rarity,
  owner,
}: {
  data: CharacterData;
  rarity: AchievementRarity;
  /** Verified owner: can pin achievements to the profile. */
  owner: { characterId: string } | null;
}) {
  const t = await getTranslations("AchievementsPage");
  const tc = await getTranslations("CharacterPage");
  const locale = (await getLocale()) as AppLocale;
  const { character } = data;
  const achievements = data.achievements;
  const trackedDays = achievements?.trackedDays ?? 0;
  const hardcore = achievements?.pvpFamily === "hardcore";
  const badges = calculateBadges(data);
  const byId = new Map(badges.map((badge) => [badge.id, badge]));
  const frameTier = frameTierOf(badges);
  const progress = frameProgressOf(badges);
  const featured = achievements?.featured ?? [];
  const earned = badges.filter((badge) => badge.tier !== "none");
  const tierName = (tier: string) => tc(`header.tiers.${tier}`);
  const badgeName = (id: BadgeId) => tc(`header.badges.${id}`);

  const accent = {
    "--voc": "var(--brand)",
    "--voc-text": "var(--brand-text)",
    "--voc-tint": "var(--brand-tint)",
    ...vocationCssVars(character.vocation),
  } as React.CSSProperties;

  const date = (iso: string) =>
    formatDate(iso, locale, { day: "numeric", month: "short" });

  function ladderFor(badge: Badge): AchievementLadderStep[] {
    return TIER_KEYS.map((tier) => {
      const share = rarity.badges[badge.id]?.[tier];
      return {
        tier,
        label: tierName(tier),
        limit:
          badge.category === "desempenho"
            ? t("cards.top", { pct: PERCENTILE_TIERS[tier] * 100 })
            : limitText(
                badge.id,
                COLLECTION_TIERS[badge.id as CollectionBadgeId][tier],
                locale,
              ),
        share: share === undefined ? undefined : formatPercent(share, locale),
        reached: tierRank(badge.tier) >= tierRank(tier),
        current: badge.tier === tier,
      };
    });
  }

  function card(badge: Badge) {
    const locked = isLocked(badge);
    const nextTier = TIER_KEYS[tierRank(badge.tier)] ?? null;
    const performance = badge.category === "desempenho";
    const { value, unit } = badgeValue(badge, locale);
    const topLabel =
      badge.percentile !== null
        ? t("cards.topShort", { pct: formatPercent(badge.percentile, locale) })
        : null;

    let lockedText: string | undefined;
    if (locked) {
      lockedText =
        badge.lock === "need_hunts"
          ? t("cards.locked.need_hunts", { n: badge.missing ?? 10 })
          : badge.lock === "small_cohort"
            ? t("cards.locked.small_cohort")
            : t("cards.locked.no_data");
    }

    let detail: string | undefined;
    if (!locked) {
      const parts: string[] = [t(`cards.detail.${badge.id}`)];
      if (badge.bestAt && performance) parts.push(date(badge.bestAt));
      if (topLabel) parts.push(topLabel);
      else if (performance && badge.currentPercentile !== null) {
        parts.push(
          t("cards.topShort", {
            pct: formatPercent(badge.currentPercentile, locale),
          }),
        );
      }
      detail = parts.join(" · ");
    }

    // Mestre and Lendário open only after 30 and 90 tracked server saves.
    const gate =
      nextTier === "mestre" || nextTier === "lendario"
        ? MIN_TRACKED_DAYS[nextTier]
        : null;
    const gated = gate !== null && trackedDays < gate;

    let progressProps: React.ComponentProps<typeof AchievementCard>["progress"];
    if (!locked && nextTier) {
      if (gated) {
        progressProps = {
          value: badge.progress,
          label: t("cards.gate", { tier: tierName(nextTier), n: gate }),
        };
      } else if (performance) {
        progressProps = {
          value: badge.progress,
          label: t("cards.nextTop", {
            tier: tierName(nextTier),
            pct: PERCENTILE_TIERS[nextTier] * 100,
          }),
        };
      } else {
        const remaining = Math.max(badge.threshold - badge.current, 0);
        progressProps = {
          value: badge.progress,
          label: t("cards.nextLimit", {
            tier: tierName(nextTier),
            target: limitText(badge.id, badge.threshold, locale),
          }),
          amount: t("cards.remaining", {
            n: limitText(badge.id, remaining, locale),
          }),
        };
      }
    }

    return (
      <AchievementCard
        key={badge.id}
        name={badgeName(badge.id)}
        glyph={BADGE_GLYPHS[badge.id]}
        tier={(locked ? "none" : badge.tier) as AchievementTier}
        tierLabel={
          locked
            ? tc("achievements.locked")
            : badge.tier === "none"
              ? tc("achievements.notYet")
              : tierName(badge.tier)
        }
        badgeLabel={[
          badgeName(badge.id),
          locked ? tc("achievements.locked") : tierName(badge.tier),
          topLabel,
        ]
          .filter(Boolean)
          .join(", ")}
        rule={t(`cards.rule.${badge.id}`)}
        value={locked ? "—" : value}
        unit={
          locked
            ? undefined
            : unit
              ? `${unit} ${t(`cards.unit.${badge.id}`)}`.trim()
              : t(`cards.unit.${badge.id}`)
        }
        detail={detail}
        locked={locked}
        lockedText={lockedText}
        progress={progressProps}
        ladder={ladderFor(badge)}
        action={
          owner && badge.tier !== "none" ? (
            <FeatureToggle
              characterId={owner.characterId}
              id={badge.id}
              featured={featured}
            />
          ) : undefined
        }
      />
    );
  }

  // KPIs
  const performanceBadges = PERFORMANCE_BADGE_IDS.map((id) =>
    byId.get(id),
  ).filter((badge): badge is Badge => Boolean(badge));
  const rarestPerformance = performanceBadges
    .filter((badge) => badge.percentile !== null)
    .sort((a, b) => (a.percentile as number) - (b.percentile as number))[0];
  const rarest =
    rarestPerformance ??
    [...earned].sort((a, b) => tierRank(b.tier) - tierRank(a.tier))[0];
  const nextUp = badges
    .filter((badge) => badge.tier !== "lendario" && !isLocked(badge))
    .sort((a, b) => b.progress - a.progress)[0];
  const tierSum = badges.reduce((sum, badge) => sum + tierRank(badge.tier), 0);

  // Next frame
  const closest = progress.closest[0];
  const closestBadge = closest ? byId.get(closest.id) : undefined;
  const slots = Array.from({ length: progress.needed }, (_, index) => {
    const held = earned
      .filter(
        (badge) =>
          progress.next && tierRank(badge.tier) >= tierRank(progress.next),
      )
      .at(index);
    return held ?? null;
  });
  const months = closestBadge ? monthsToGo(closestBadge, data) : null;

  // Cohort
  const family = vocationFamilyOf(character.vocation);
  // The widest cohort any performance badge needed: the subtitle states it.
  const widest = performanceBadges.reduce<{
    band: number;
    anyVocation: boolean;
  }>(
    (acc, badge) => {
      const w = badge.widened;
      if (!w) return acc;
      if (w.anyVocation && !acc.anyVocation) return w;
      if (w.anyVocation === acc.anyVocation && w.band > acc.band) return w;
      return acc;
    },
    { band: 10, anyVocation: false },
  );
  const range = cohortLevelRange(character.level, widest.band / 100);
  const cohortSize = Math.max(
    0,
    ...performanceBadges.map((badge) => badge.cohortSize ?? 0),
  );
  const outlierDays = hardcore
    ? flagOutlierDays(
        data.experienceTable.slice(-30).map((day) => ({
          date: day.date.slice(0, 10),
          xp: day.experience,
        })),
      )
    : [];
  const outlierCount = outlierDays.filter((day) => day.outlier).length;

  const frameTiers: FrameTier[] = [
    "none",
    "novato",
    "cacador",
    "veterano",
    "mestre",
    "lendario",
  ];
  const cumulative = (tier: string) =>
    tier === "none" ? 1 : (rarity.frames[tier] ?? 0);
  const frames = frameTiers.map((tier, index) => {
    const next = frameTiers[index + 1];
    const share = cumulative(tier) - (next ? cumulative(next) : 0);
    return {
      tier,
      name: t(`frames.names.${tier}`),
      requirement: t(`frames.requirements.${tier}`),
      share: Object.keys(rarity.frames).length
        ? formatPercent(Math.max(share, 0), locale)
        : "—",
    };
  });

  const profileHref = `/character/${encodeURIComponent(character.name)}`;

  return (
    <div
      className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-[72px] pt-2 sm:px-8"
      style={accent}
    >
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href={profileHref}>{character.name}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{t("breadcrumb")}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <MigrationNotice />

      <section
        className="relative flex flex-wrap items-center gap-8 overflow-hidden rounded-[28px] bg-paper-2 p-6 shadow-[var(--shadow)] sm:p-8"
        style={{
          background:
            "radial-gradient(90% 130% at 100% 0%, color-mix(in srgb, var(--voc) 22%, transparent), transparent 55%), var(--paper-2)",
        }}
      >
        <div className="flex min-w-0 flex-[1_1_380px] items-center gap-6">
          <ProfileFrame
            tier={frameTier}
            size={140}
            tag={frameTier !== "none" ? tierName(frameTier) : undefined}
            label={t("hero.frame", { tier: tierName(frameTier) })}
          >
            {character.images?.avatarUrl ? (
              // biome-ignore lint/performance/noImgElement: user image from object storage
              <img
                src={character.images.avatarUrl}
                alt=""
                className="size-full object-cover"
              />
            ) : (
              <VocationAvatar vocation={character.vocation} size="fill" />
            )}
          </ProfileFrame>
          <div className="min-w-0">
            <p className="text-[13px] text-ink-3">
              {frameTier === "none"
                ? t("hero.noFrame")
                : t("hero.frame", { tier: tierName(frameTier) })}
            </p>
            <h1
              className="font-display text-[34px] font-semibold leading-tight tracking-[-0.02em] text-ink sm:text-[40px]"
              style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
            >
              {t("hero.title", { name: character.name })}
            </h1>
            <p className="mt-1 text-[13px] text-ink-2">
              {t("hero.line", {
                vocation: character.vocation,
                world: hardcore
                  ? `${character.world} · Hardcore PvP`
                  : character.world,
                level: formatNumber(character.level, locale),
                days: formatNumber(trackedDays, locale),
              })}
            </p>
          </div>
        </div>

        <div className="flex-[1_1_320px] rounded-[22px] bg-paper-3 p-5">
          {progress.next ? (
            <>
              <h2 className="text-[14px] font-semibold text-ink">
                {t("nextFrame.title", {
                  tier: tierName(progress.next),
                  have: Math.min(progress.have, progress.needed),
                  needed: progress.needed,
                })}
              </h2>
              <ul className="mt-3 flex gap-3">
                {slots.map((held, index) =>
                  held ? (
                    <li
                      key={held.id}
                      className="flex flex-col items-center gap-1"
                    >
                      <span className="text-[11px] text-ink-2">
                        {badgeName(held.id)}
                      </span>
                    </li>
                  ) : (
                    <li
                      key={`empty-${index}`}
                      className="flex h-16 w-16 flex-col items-center justify-center rounded-[18px] border-2 border-dashed border-border-strong text-center text-[10px] leading-tight text-ink-3"
                    >
                      {closest && index === slots.filter(Boolean).length
                        ? `${badgeName(closest.id)} · ${Math.round(closest.progress * 100)}%`
                        : "—"}
                    </li>
                  ),
                )}
              </ul>
              {progress.needsPerformance ? (
                <p className="mt-3 text-[12px] text-ink-2">
                  {t("nextFrame.needsPerformance")}
                </p>
              ) : closestBadge ? (
                <p className="mt-3 text-[12px] text-ink-2">
                  {t("nextFrame.closest", {
                    name: badgeName(closestBadge.id),
                    remaining:
                      closestBadge.category === "desempenho"
                        ? t("nextFrame.enterTop")
                        : limitText(
                            closestBadge.id,
                            Math.max(
                              closestBadge.threshold - closestBadge.current,
                              0,
                            ),
                            locale,
                          ),
                    pace:
                      months !== null ? t("nextFrame.pace", { months }) : "",
                  })}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-[14px] font-semibold text-ink">
              {t("nextFrame.top")}
            </p>
          )}
        </div>
      </section>

      <section
        aria-label={t("kpis.label")}
        className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3"
      >
        <KpiCard
          size="sm"
          label={t("kpis.unlocked")}
          value={formatNumber(earned.length, locale)}
          unit={`/ ${badges.length}`}
        />
        <KpiCard
          size="sm"
          label={t("kpis.rarest")}
          value={
            rarestPerformance
              ? formatPercent(rarestPerformance.percentile as number, locale)
              : rarest
                ? tierName(rarest.tier)
                : "—"
          }
          unit={rarestPerformance ? "top" : undefined}
          detail={rarest ? badgeName(rarest.id) : undefined}
        />
        <KpiCard
          size="sm"
          label={t("kpis.nextUp")}
          value={nextUp ? `${Math.round(nextUp.progress * 100)}%` : "—"}
          detail={nextUp ? badgeName(nextUp.id) : undefined}
        />
        <KpiCard
          size="sm"
          label={t("kpis.tierSum")}
          value={formatNumber(tierSum, locale)}
          unit={`/ ${badges.length * 5}`}
        />
      </section>

      <section aria-labelledby="perf-title" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="perf-title"
              className="font-display text-[28px] font-semibold tracking-[-0.02em] text-ink"
              style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
            >
              {t("performance.title")}
            </h2>
            <p className="text-[13px] text-ink-2">
              {family
                ? t("performance.subtitle", {
                    family: t(
                      `performance.families.${widest.anyVocation ? "any" : family}`,
                    ),
                    min: formatNumber(Math.round(range.min), locale),
                    max: formatNumber(Math.round(range.max), locale),
                    worlds: t(
                      hardcore
                        ? "performance.worldsHardcore"
                        : "performance.worldsRegular",
                    ),
                  })
                : t("performance.noVocation")}
            </p>
          </div>
          {cohortSize > 0 ? (
            <Chip>
              {t("performance.cohort", { n: formatNumber(cohortSize, locale) })}
            </Chip>
          ) : null}
        </div>

        {hardcore && outlierDays.length > 0 ? (
          <div className={CARD}>
            <h3 className="text-[15px] font-semibold text-ink">
              {t("outliers.title", { n: outlierCount })}
            </h3>
            <p className="mt-1 text-[13px] text-ink-2">{t("outliers.text")}</p>
            <div className="mt-4">
              <OutlierChart
                days={outlierDays}
                label={t("outliers.chart")}
                outlierLabel={t("outliers.outlier")}
                formatXp={(xp) => formatCompact(xp, locale)}
              />
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-ink-2">
              <li>{t("outliers.legendCounts")}</li>
              <li>{t("outliers.legendOutlier")}</li>
              <li>{t("outliers.legendLimit")}</li>
            </ul>
          </div>
        ) : null}

        <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-3">
          {PERFORMANCE_BADGE_IDS.map((id) => byId.get(id)).map((badge) =>
            badge ? card(badge) : null,
          )}
        </div>
      </section>

      <section aria-labelledby="coll-title" className="flex flex-col gap-3">
        <div>
          <h2
            id="coll-title"
            className="font-display text-[28px] font-semibold tracking-[-0.02em] text-ink"
            style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
          >
            {t("collection.title")}
          </h2>
          <p className="text-[13px] text-ink-2">{t("collection.subtitle")}</p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-3">
          {COLLECTION_BADGE_IDS.map((id) => byId.get(id)).map((badge) =>
            badge ? card(badge) : null,
          )}
          <aside className="rounded-[28px] bg-paper-3 p-6">
            <h3 className="text-[15px] font-semibold text-ink">
              {t("rules.title")}
            </h3>
            <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-[13px] text-ink-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <li key={n}>{t(`rules.r${n}`, { max: FEATURED_MAX })}</li>
              ))}
            </ol>
          </aside>
        </div>
      </section>

      <section aria-labelledby="frames-title" className={CARD}>
        <h2
          id="frames-title"
          className="font-display text-[28px] font-semibold tracking-[-0.02em] text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("frames.title")}
        </h2>
        <p className="mb-4 text-[13px] text-ink-2">{t("frames.subtitle")}</p>
        <FrameLadder frames={frames} current={frameTier} />
        <p className="mt-4 text-[12px] text-ink-3">{t("frames.note")}</p>
      </section>
    </div>
  );
}
