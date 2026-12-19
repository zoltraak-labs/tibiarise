import type { RequestFailure } from "./request-failure";

export type WorldsApiResult = {
  worlds: string[];
  error?: RequestFailure;
};

export type ResolvedSeedWorlds = {
  worlds: string[];
  source: "env" | "tibiadata" | "database" | "none";
  fallbackUsed: boolean;
  apiError?: RequestFailure;
};

/**
 * Picks the world list for a seed run. `SEED_WORLDS` wins when set. Otherwise
 * TibiaData `/worlds` is the source of truth; if that call fails, the stored
 * `World` rows are used so a blip after server save does not abort the run.
 */
export async function resolveSeedWorlds(input: {
  onlyWorlds: string[];
  fetchWorldsFromApi: () => Promise<WorldsApiResult>;
  loadWorldsFromDatabase: () => Promise<string[]>;
}): Promise<ResolvedSeedWorlds> {
  if (input.onlyWorlds.length > 0) {
    return {
      worlds: input.onlyWorlds,
      source: "env",
      fallbackUsed: false,
    };
  }

  const api = await input.fetchWorldsFromApi();
  if (api.worlds.length > 0) {
    return {
      worlds: api.worlds,
      source: "tibiadata",
      fallbackUsed: false,
    };
  }

  const stored = (await input.loadWorldsFromDatabase())
    .map((world) => world.trim())
    .filter(Boolean);
  if (stored.length > 0) {
    return {
      worlds: stored,
      source: "database",
      fallbackUsed: true,
      apiError: api.error,
    };
  }

  return {
    worlds: [],
    source: "none",
    fallbackUsed: false,
    apiError: api.error,
  };
}
