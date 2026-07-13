export const DEFAULT_TIBIADATA_BASE_URL = "https://api.tibiadata.com/v4";

function baseUrl(configured?: string): string {
  return (configured || DEFAULT_TIBIADATA_BASE_URL).replace(/\/$/, "");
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
