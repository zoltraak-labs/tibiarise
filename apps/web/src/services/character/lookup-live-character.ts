import { tibiaDataEndpoint } from "@tibiarise/shared";
import { unstable_cache } from "next/cache";
import type { LiveCharacterLookup } from "./live-character-lookup";

export type { LiveCharacterLookup };

const TIMEOUT_MS = 3_000;
const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v4";

const BOT_UA =
  /bot|crawler|spider|crawling|googlebot|bingbot|yandex|baiduspider|duckduckbot|slurp|facebookexternalhit|ia_archiver|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|amazonbot|ccbot|googleother/i;

/** Crawlers that execute JS would otherwise turn every 404 into a TibiaData hit. */
export function isCrawlerUserAgent(userAgent: string | null): boolean {
  return Boolean(userAgent && BOT_UA.test(userAgent));
}

export function parseLiveCharacter(body: unknown): LiveCharacterLookup {
  const character = (
    body as {
      character?: {
        character?: {
          name?: string;
          level?: number;
          world?: string;
          vocation?: string;
        };
      };
    }
  )?.character?.character;
  if (!character?.name || !character.world) return { status: "missing" };
  const level = Number(character.level);
  if (!Number.isFinite(level)) return { status: "missing" };
  return {
    status: "found",
    name: character.name,
    level,
    world: character.world,
    ...(character.vocation ? { vocation: character.vocation } : {}),
  };
}

/**
 * Asks TibiaData v5 whether a name exists. 404/422 mean the name is not a
 * live character; timeouts and 5xx stay unavailable so the page can keep
 * the old copy.
 */
export async function fetchLiveCharacter(
  name: string,
  fetchImpl: typeof fetch = fetch,
): Promise<LiveCharacterLookup> {
  try {
    const response = await fetchImpl(
      tibiaDataEndpoint.character(name, TIBIA_DATA_API_URL),
      { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (response.status === 404 || response.status === 422) {
      return { status: "missing" };
    }
    if (!response.ok) return { status: "unavailable" };
    return parseLiveCharacter(await response.json());
  } catch {
    return { status: "unavailable" };
  }
}

const cachedLookup = unstable_cache(
  async (
    name: string,
  ): Promise<Exclude<LiveCharacterLookup, { status: "unavailable" }>> => {
    const result = await fetchLiveCharacter(name);
    if (result.status === "unavailable") {
      throw new Error("TibiaData unavailable");
    }
    return result;
  },
  ["live-character-lookup"],
  { revalidate: 3600 },
);

/** Cached found/missing answers. Failures are not stored. */
export async function lookupLiveCharacter(
  name: string,
): Promise<LiveCharacterLookup> {
  try {
    return await cachedLookup(name.trim().toLowerCase());
  } catch {
    return { status: "unavailable" };
  }
}
