export const DEFAULT_TIBIADATA_BASE_URL = "https://api.tibiadata.com/v4";

function baseUrl(configured?: string): string {
  return (configured || DEFAULT_TIBIADATA_BASE_URL).replace(/\/$/, "");
}

// TibiaData's public v4 /character answers 502 for every name, while v5
// returns the same JSON. The other endpoints still work on v4.
function characterBaseUrl(configured?: string): string {
  return baseUrl(configured).replace(/\/v4$/, "/v5");
}

export const tibiaDataEndpoint = {
  character(name: string, configuredBaseUrl?: string): string {
    return `${characterBaseUrl(configuredBaseUrl)}/character/${encodeURIComponent(name)}`;
  },
  worlds(configuredBaseUrl?: string): string {
    return `${baseUrl(configuredBaseUrl)}/worlds`;
  },
  highscores(world: string, page: number, configuredBaseUrl?: string): string {
    return `${baseUrl(configuredBaseUrl)}/highscores/${encodeURIComponent(world)}/experience/all/${page}`;
  },
};
