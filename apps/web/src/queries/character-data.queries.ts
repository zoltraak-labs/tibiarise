"use client";

import { useQuery } from "@tanstack/react-query";
import {
  type ProgressionMetrics,
  progressionMetrics,
  tibiaDataEndpoint,
} from "@tibiarise/shared";
import { usePathname } from "next/navigation";
import { createContext, createElement, useContext, useMemo } from "react";
import type { CharacterData } from "@/models/character-data.model";

const CharacterDataContext = createContext<{
  name: string;
  initialData: CharacterData;
} | null>(null);

export function CharacterDataProvider({
  name,
  initialData,
  children,
}: {
  name: string;
  initialData: CharacterData;
  children: React.ReactNode;
}) {
  return createElement(
    CharacterDataContext.Provider,
    { value: { name, initialData } },
    children,
  );
}

export const getCharacterData = async (name: string, page = 1) => {
  const data = await fetch(
    `/api/character/${encodeURIComponent(name)}?page=${page}`,
  );
  if (!data.ok) throw new Error(`Character request failed: ${data.status}`);
  const characterData = await data.json();
  return characterData;
};

export const getCharacterDataFromTibiaData = async (name: string) => {
  const data = await fetch(tibiaDataEndpoint.character(name));
  const res = await data.json();

  if (!res?.character) {
    throw new Error("Character data not found");
  }

  return {
    name: res.character.character.name,
    vocation: res.character.character.vocation,
    level: res.character.character.level,
    world: res.character.character.world,
  };
};

export const useGetCharacterData = (page = 1) => {
  const pathname = usePathname();
  const serverData = useContext(CharacterDataContext);
  const name = serverData?.name ?? pathname.split("/").pop();

  return useQuery<CharacterData>({
    queryKey: ["character", name?.toLowerCase(), page],
    queryFn: () => getCharacterData(String(name).toLowerCase(), page),
    enabled: !!name,
    initialData: page === 1 ? serverData?.initialData : undefined,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
};

/**
 * Every progression figure the character profile renders, derived once.
 *
 * Components read fields off this instead of recomputing. Three components used
 * to each do their own arithmetic over the same table, which is how the page
 * ended up showing six mutually inconsistent numbers for three facts.
 */
export const useProgressionMetrics = (
  page = 1,
): { metrics: ProgressionMetrics | null; isLoading: boolean } => {
  const { data, isLoading } = useGetCharacterData(page);

  const metrics = useMemo(() => {
    if (!data) return null;
    return progressionMetrics({
      days: data.experienceTable,
      currentLevel: Number(data.character.level) || 0,
      streak: data.character.streak ?? 0,
      // `pagination.total` counts stored snapshots, and a gain needs two of
      // them, so the number of days we can actually report a gain for is one
      // lower. Rendering the raw count made "days tracked" disagree with every
      // figure derived from the same rows.
      totalTrackedDays: data.pagination
        ? Math.max(0, data.pagination.total - 1)
        : data.experienceTable.length,
      bestDayAllTime: data.bestDayEver,
    });
  }, [data]);

  return { metrics, isLoading };
};

export const useGetCharacterDataByName = (name: string) => {
  return useQuery({
    queryKey: ["characterTibiaData", name.toLowerCase()],
    queryFn: () => getCharacterDataFromTibiaData(name.toLowerCase()),
    enabled: false,
    retry: false,
  });
};
