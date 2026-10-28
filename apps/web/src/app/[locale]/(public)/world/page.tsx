import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buildLocalizedMetadata } from "@/lib/seo";
import {
  getDefaultRankingWorld,
  getWorldRanking,
  isRankingPeriod,
} from "@/services/world/get-world-ranking";
import ExperienceByWorld from "@/views/experience-by-world";

interface WorldPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ world?: string; filter?: string }>;
}

async function rankingState(searchParams: WorldPageProps["searchParams"]) {
  const query = await searchParams;
  const explicit = Boolean(query.world || query.filter);
  // Open with data: the URL's world, else the most-tracked one; daily by default.
  const world = query.world?.trim() || (await getDefaultRankingWorld()) || "";
  const period = query.filter || "daily";
  const valid = world.length >= 2 && isRankingPeriod(period);
  const ranking = valid ? await getWorldRanking(world, period) : null;
  return { world, period, valid, ranking, explicit };
}

export async function generateMetadata({
  params,
  searchParams,
}: WorldPageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale,
    namespace: "ExperienceByWorldPage",
  });
  const state = await rankingState(searchParams);
  const indexable = Boolean(state.ranking?.topGainers.length);
  const path = indexable
    ? `/world?world=${encodeURIComponent(state.ranking?.world ?? state.world)}&filter=${state.period}`
    : "/world";

  return buildLocalizedMetadata({
    locale,
    path,
    title: indexable
      ? t("meta.rankingTitle", {
          world: state.ranking?.world ?? state.world,
          period: t(`periods.${state.period}`),
        })
      : t("meta.title"),
    description: indexable
      ? t("meta.rankingDescription", {
          world: state.ranking?.world ?? state.world,
          period: t(`periods.${state.period}`),
        })
      : t("meta.description"),
    index: indexable,
  });
}

export default async function WorldPage({
  params,
  searchParams,
}: WorldPageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const state = await rankingState(searchParams);

  return (
    <ExperienceByWorld
      locale={locale}
      world={state.world}
      period={state.period}
      ranking={state.ranking}
      invalid={state.explicit && !state.valid}
    />
  );
}
