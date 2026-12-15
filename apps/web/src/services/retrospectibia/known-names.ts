import { tibiaDataEndpoint } from "@tibiarise/shared";
import { unstable_cache } from "next/cache";

/** Every name and world tibia.com links to one character. */
export interface KnownNames {
  name: string;
  formerNames: string[];
  worlds: string[];
}

const TIMEOUT_MS = 3_000;

/**
 * Asks TibiaData who a name belongs to. It answers an old name with the
 * character under its current one. Throws on a failure so the cache below
 * never keeps one.
 */
const lookUp = unstable_cache(
  async (name: string): Promise<KnownNames | null> => {
    const response = await fetch(
      tibiaDataEndpoint.character(name, process.env.TIBIA_DATA_API_URL),
      { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`TibiaData ${response.status}`);
    return parseKnownNames(await response.json());
  },
  ["retrospectibia-known-names"],
  { revalidate: 6 * 60 * 60 },
);

export function parseKnownNames(body: unknown): KnownNames | null {
  const character = (
    body as {
      character?: {
        character?: {
          name?: string;
          world?: string;
          former_names?: string[] | null;
          former_worlds?: string[] | null;
        };
      };
    }
  )?.character?.character;
  if (!character?.name) return null;
  return {
    name: character.name,
    formerNames: character.former_names ?? [],
    worlds: [character.world, ...(character.former_worlds ?? [])].filter(
      (world): world is string => Boolean(world),
    ),
  };
}

/**
 * The names of a character, or null when TibiaData is down or has none. The
 * story still works then, with the renames our own rows already know.
 */
export async function loadKnownNames(name: string): Promise<KnownNames | null> {
  try {
    return await lookUp(name.trim().toLowerCase());
  } catch (error) {
    console.warn("Retrospectibia could not read former names", error);
    return null;
  }
}
