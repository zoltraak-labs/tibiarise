"use client";

import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import type { ExperienceTableValue } from "@/models/character-data.model";
import {
  getCharacterData,
  useGetCharacterData,
} from "@/queries/character-data.queries";

/** Each API page holds 30 days. */
const PAGE_DAYS = 30;

/**
 * Daily experience rows, newest first, for the last `days` days. Page one
 * comes from the server render; further pages are fetched on demand and share
 * the cache with `useGetCharacterData`.
 */
export function useCharacterHistory(days: number) {
  const first = useGetCharacterData(1);
  const name = first.data?.character.name.toLowerCase();
  const pageCount = Math.max(1, Math.ceil(days / PAGE_DAYS));

  const more = useQueries({
    queries: Array.from({ length: pageCount - 1 }, (_, index) => {
      const page = index + 2;
      return {
        queryKey: ["character", name, page],
        queryFn: () => getCharacterData(String(name), page),
        enabled: Boolean(name) && (first.data?.pagination.total ?? 0) > 30,
        staleTime: 1000 * 60 * 5,
      };
    }),
  });

  const rows = useMemo(() => {
    const all: ExperienceTableValue[] = [
      ...(first.data?.experienceTable ?? []),
    ];
    for (const query of more) {
      all.push(
        ...((query.data?.experienceTable as ExperienceTableValue[]) ?? []),
      );
    }
    return all.slice(0, days);
  }, [first.data, more, days]);

  return {
    rows,
    total: first.data?.pagination.total ?? 0,
    isLoadingMore: more.some((query) => query.isLoading),
  };
}
