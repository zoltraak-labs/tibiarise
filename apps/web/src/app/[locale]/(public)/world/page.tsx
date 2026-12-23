import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buildLocalizedMetadata } from "@/lib/seo";
import {
  ALL_WORLDS,
  RANKING_WORLD_COOKIE,
} from "@/models/experience-by-world.model";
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

function readRememberedWorld(value: string | undefined): string {
  if (!value) return "";
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return "";
  }
}

async function rankingState(searchParams: WorldPageProps["searchParams"]) {
  const query = await searchParams;
  const explicit = Boolean(query.world || query.filter);
  const period = query.filter || "daily";
  const periodValid = isRankingPeriod(period);
  const load = (name: string) =>
    name.length >= 2 && isRankingPeriod(period)
      ? getWorldRanking(name, period)
      : Promise.resolve(null);

  // Open with data: the URL's world, else the last world this browser viewed,
  // else the most-tracked one; daily by default.
  let world = query.world?.trim() ?? "";
  let ranking: Awaited<ReturnType<typeof getWorldRanking>> = null;
  if (world) {
    ranking = await load(world);
  } else {
    const remembered = readRememberedWorld(
      (await cookies()).get(RANKING_WORLD_COOKIE)?.value,
    );
    if (remembered) {
      ranking = await load(remembered);
      if (ranking?.topGainers.length) world = remembered;
    }
    if (!world) {
      world = (await getDefaultRankingWorld()) || "";
      ranking = await load(world);
    }
  }
  const valid = world.length >= 2 && periodValid;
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

  if (indexable && state.world === ALL_WORLDS) {
    const period = t(`periods.${state.period}`);
    return buildLocalizedMetadata({
      locale,
      path,
      title: t("meta.allTitle", { period }),
      description: t("meta.allDescription", { period }),
      index: true,
    });
  }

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
