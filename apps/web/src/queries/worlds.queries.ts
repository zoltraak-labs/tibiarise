"use client";
import { useQuery } from "@tanstack/react-query";
import type { Worlds } from "@/models/worlds.model";

const getWorlds = async () => {
  const data = await fetch(`/api/worlds`);
  const characterData = await data.json();
  return characterData;
};

export const useGetWorlds = () => {
  return useQuery<Worlds>({
    queryKey: ["worlds"],
    queryFn: () => getWorlds(),
    staleTime: 60 * 1000, // 1 minute
    retry: false,
  });
};
