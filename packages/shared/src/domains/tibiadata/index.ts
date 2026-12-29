export const DEFAULT_TIBIADATA_BASE_URL = "https://api.tibiadata.com/v5";

// TibiaData retires v4 on 2026-12-31 and v5 returns the same JSON, so a
// TIBIA_DATA_API_URL that still ends in /v4 is read as /v5.
function baseUrl(configured?: string): string {
  return (configured || DEFAULT_TIBIADATA_BASE_URL)
    .replace(/\/$/, "")
    .replace(/\/v4$/, "/v5");
}

export const tibiaDataEndpoint = {
  character(name: string, configuredBaseUrl?: string): string {
    return `${baseUrl(configuredBaseUrl)}/character/${encodeURIComponent(name)}`;
  },
  worlds(configuredBaseUrl?: string): string {
    return `${baseUrl(configuredBaseUrl)}/worlds`;
  },
  highscores(world: string, page: number, configuredBaseUrl?: string): string {
    return `${baseUrl(configuredBaseUrl)}/highscores/${encodeURIComponent(world)}/experience/all/${page}`;
  },
};
