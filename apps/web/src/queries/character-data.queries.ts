"use client";

import { useQuery } from "@tanstack/react-query";
import { tibiaDataEndpoint } from "@tibiarise/shared";
import { usePathname } from "next/navigation";
import type { CharacterData } from "@/models/character-data.model";

export const getCharacterData = async (name: string, page = 1) => {
  const data = await fetch(`/api/character/${name}?page=${page}`);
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
  const name = pathname.split("/").pop();

  return useQuery<CharacterData>({
    queryKey: ["character", name?.toLowerCase(), page],
    queryFn: () => getCharacterData(String(name).toLowerCase(), page),
    enabled: !!name,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
};

export const useGetCharacterDataByName = (name: string) => {
  return useQuery({
    queryKey: ["characterTibiaData", name.toLowerCase()],
    queryFn: () => getCharacterDataFromTibiaData(name.toLowerCase()),
    enabled: false,
    retry: false,
  });
};
