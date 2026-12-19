import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { getHomeStats } from "@/app/actions/home";
import { ArsenalShortcuts } from "@/components/home/arsenal-shortcuts";
import { CommunityHunts } from "@/components/home/community-hunts";
import { CompanionBanner } from "@/components/home/companion-banner";
import { HomeEggs } from "@/components/home/home-eggs";
import { HomeSearch } from "@/components/home/home-search";
import { MyCharactersCard } from "@/components/home/my-characters-card";
import { RetrospectibiaBanner } from "@/components/home/retrospectibia-banner";
import { TodayKpis } from "@/components/home/today-kpis";
import { TopGainersCard } from "@/components/home/top-gainers-card";
import { PartnershipCard } from "@/components/partnerships/partnership-card";
import { isRiselingsEnabled } from "@/domains/pet/flag";
import { Link } from "@/i18n/routing";
import { type AppLocale, formatNumber } from "@/lib/format";
import { getMemberFrameTiers } from "@/services/party/get-member-frame-tiers";

export const revalidate = 600;

const GRID_MASK = "radial-gradient(60% 90% at 50% 0%, #000, transparent 75%)";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Homepage");
  const codeSigning = await getTranslations("CodeSigningPolicy");
  const stats = await getHomeStats();
  const leader = stats.topGainers[0];
  const riselings = isRiselingsEnabled();
  // Frame tiers of everyone listed as a top gainer (profiles are cached).
  const gainerNames = [
    ...new Set(
      [
        ...stats.topGainers,
        ...stats.topGainersByPvpType.flatMap((group) => group.gainers),
      ].map((gainer) => gainer.characterName),
    ),
  ];
  const tiers = Object.fromEntries(await getMemberFrameTiers(gainerNames));

  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 pb-[72px] pt-2 sm:px-8">
      <CompanionBanner />
      <p className="px-1 text-[13px] text-ink-3">
        <Link
          href="/code-signing"
          className="rounded-sm hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          {codeSigning("title")}
        </Link>
      </p>

      <section className="relative flex flex-col items-center gap-[18px] overflow-hidden rounded-[36px] bg-paper-2 px-4 pb-[60px] pt-20 text-center shadow-[var(--shadow)] sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(60% 80% at 50% 0%, color-mix(in srgb, var(--brand) 22%, transparent), transparent 70%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(var(--map-grid) 1px, transparent 1px), linear-gradient(90deg, var(--map-grid) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
            backgroundPosition: "center top",
            maskImage: GRID_MASK,
            WebkitMaskImage: GRID_MASK,
          }}
        />
        {stats.totalCharacters > 0 && (
          <span className="relative rounded-full bg-paper-3 px-3 py-1.5 text-[13px] text-ink-2">
            {t("hero.badge", {
              count: formatNumber(stats.totalCharacters, locale as AppLocale),
            })}
          </span>
        )}
        <h1
          className="relative font-display text-[clamp(44px,6.5vw,84px)] font-semibold leading-[0.98] tracking-[-0.03em] text-ink"
          style={{ fontVariationSettings: "'SOFT' 100, 'opsz' 144" }}
        >
          {t("title")}
        </h1>
        <p className="relative max-w-[520px] text-[17px] text-ink-2">
          {t("description")}
        </p>
        <div className="relative w-full">
          <Suspense fallback={<div className="h-16" aria-hidden="true" />}>
            <HomeSearch />
          </Suspense>
        </div>
      </section>

      <RetrospectibiaBanner />

      <h2 className="sr-only">{t("today.title")}</h2>
      <TodayKpis
        riselings={riselings}
        trackedCharacters={stats.error ? null : stats.totalCharacters}
        topLevel={
          stats.topLevel
            ? {
                name: stats.topLevel.characterName,
                detail: stats.topLevel.vocation,
                level: stats.topLevel.level,
              }
            : null
        }
        topGain={
          leader
            ? {
                name: leader.characterName,
                detail: leader.level,
                xp: leader.value,
              }
            : null
        }
      />

      {riselings && <HomeEggs />}

      <div className="flex flex-wrap items-stretch gap-4">
        <TopGainersCard
          gainers={stats.topGainers}
          byPvpType={stats.topGainersByPvpType}
          tiers={tiers}
        />
        <MyCharactersCard />
      </div>

      <CommunityHunts
        hunts={stats.recentHunts}
        totalProfit={stats.totalProfit}
      />

      <ArsenalShortcuts />

      <PartnershipCard placement="home-feed" />
    </div>
  );
}
