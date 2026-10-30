"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { createContext, createElement, useContext } from "react";
import type { ExperienceByWorld } from "@/models/experience-by-world.model";

const RankingContext = createContext<{
  world: string;
  period: string;
  initialData: ExperienceByWorld | null;
} | null>(null);

export function WorldRankingProvider({
  world,
  period,
  initialData,
  children,
}: {
  world: string;
  period: string;
  initialData: ExperienceByWorld | null;
  children: React.ReactNode;
}) {
  return createElement(
    RankingContext.Provider,
    { value: { world, period, initialData } },
    children,
  );
}

const getExperienceByWorld = async (world: string, filter: string) => {
  const data = await fetch(
    `/api/experience-by-world/${encodeURIComponent(world)}/${filter}`,
  );
  if (!data.ok) throw new Error(`Ranking request failed: ${data.status}`);

  const experienceByWorld = await data.json();

  return experienceByWorld;
};

/**
 * The ranking the page is asking for: the URL first (filters update it in
 * place), else what the server resolved (remembered or default world).
 */
export const useRankingParams = () => {
  const searchParams = useSearchParams();
  const serverRanking = useContext(RankingContext);
  return {
    world: searchParams.get("world") || serverRanking?.world || "",
    period: (
      searchParams.get("filter") ||
      serverRanking?.period ||
      "daily"
    ).toLowerCase(),
  };
};

/**
 * Switches world or period without a server round trip: Next syncs
 * useSearchParams with the native history API, the query below fetches the
 * new key, and the last result stays on screen (isPlaceholderData) until
 * the new one lands.
 */
export const setRankingParams = (world: string, period: string) => {
  const url = `${window.location.pathname}?world=${encodeURIComponent(world)}&filter=${period}`;
  window.history.pushState(null, "", url);
};

export const useGetExperienceByWorld = () => {
  const serverRanking = useContext(RankingContext);
  const { world, period } = useRankingParams();
  const fromServer =
    serverRanking?.initialData &&
    serverRanking.world === world &&
    serverRanking.period.toLowerCase() === period;

  return useQuery<ExperienceByWorld>({
    queryKey: ["world", world, period],
    queryFn: () => getExperienceByWorld(world, period),
    enabled: !!world && !!period,
    initialData: fromServer
      ? (serverRanking.initialData ?? undefined)
      : undefined,
    placeholderData: keepPreviousData,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });
};
