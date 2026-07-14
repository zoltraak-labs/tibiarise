"use client";
import { useQuery } from "@tanstack/react-query";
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

export const useGetExperienceByWorld = () => {
  const searchParams = useSearchParams();
  const serverRanking = useContext(RankingContext);
  const world = serverRanking?.world || searchParams.get("world");
  const filter = serverRanking?.period || searchParams.get("filter");

  return useQuery<ExperienceByWorld>({
    queryKey: ["world", world, filter?.toLowerCase()],
    queryFn: () =>
      getExperienceByWorld(String(world), String(filter).toLowerCase()),
    enabled: !!world && !!filter,
    initialData: serverRanking?.initialData ?? undefined,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
};
