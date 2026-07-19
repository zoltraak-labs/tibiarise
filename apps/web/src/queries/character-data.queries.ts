"use client";

import { useQuery } from "@tanstack/react-query";
import { tibiaDataEndpoint } from "@tibiarise/shared";
import { usePathname } from "next/navigation";
import { createContext, createElement, useContext } from "react";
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

function isCharacterData(value: unknown): value is CharacterData {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  const character = (value as { character?: unknown }).character;
  return Boolean(
    character &&
      typeof character === "object" &&
      typeof (character as { name?: unknown }).name === "string" &&
      (character as { name: string }).name.trim().length > 0,
  );
}

export const getCharacterData = async (name: string, page = 1) => {
  const data = await fetch(
    `/api/character/${encodeURIComponent(name)}?page=${page}`,
  );
  if (!data.ok) throw new Error(`Character request failed: ${data.status}`);
  const characterData: unknown = await data.json();
  if (!isCharacterData(characterData)) {
    throw new Error("Invalid character response");
  }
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

export const useGetCharacterDataByName = (name: string) => {
  return useQuery({
    queryKey: ["characterTibiaData", name.toLowerCase()],
    queryFn: () => getCharacterDataFromTibiaData(name.toLowerCase()),
    enabled: false,
    retry: false,
  });
};
