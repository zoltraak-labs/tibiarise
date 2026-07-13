import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";

export interface CharacterMeta {
  name: string;
  level: number;
  vocation: string | null;
  world: string;
  verified: boolean;
}

async function fetchCharacterMeta(name: string): Promise<CharacterMeta | null> {
  const character = await prisma.character.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: {
      name: true,
      level: true,
      vocation: true,
      world: true,
      verified: true,
    },
  });

  if (!character) return null;

  return {
    name: character.name,
    level: character.level,
    vocation: character.vocation,
    world: character.world,
    verified: character.verified ?? false,
  };
}

/**
 * Lightweight character lookup for `generateMetadata` — only the fields
 * needed for title/description/JSON-LD, not the full profile payload the
 * page's own data fetching (`/api/character/[name]`) returns.
 */
export const getCharacterMeta = unstable_cache(
  fetchCharacterMeta,
  ["character-meta"],
  { revalidate: 300 },
);
