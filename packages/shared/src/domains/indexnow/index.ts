const INDEXNOW_KEY_PATTERN = /^[A-Za-z0-9-]{8,128}$/;
const SUPPORTED_LOCALES = ["en", "pt", "es", "pl"] as const;
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

export interface IndexNowConfig {
  endpoint: string;
  key: string;
  keyLocation: string;
  siteUrl: string;
}

export interface CharacterIndexState {
  eligible: boolean;
  name: string;
}

export interface CharacterIndexChange {
  current?: CharacterIndexState;
  previous?: CharacterIndexState;
  relevantContentChanged?: boolean;
}

type Fetcher = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<{ ok: boolean; status: number }>;

type IndexNowLog = (event: {
  attempt: number;
  event: "indexnow.failed" | "indexnow.retry";
  status: number | null;
  urlCount: number;
}) => void;

export function getIndexNowConfig(
  environment: Record<string, string | undefined>,
): IndexNowConfig | null {
  const key = environment.INDEXNOW_KEY;
  if (!key || !INDEXNOW_KEY_PATTERN.test(key)) return null;

  const siteUrl = normalizedHttpsOrigin(
    environment.INDEXNOW_SITE_URL ?? "https://tibiarise.app",
  );
  const endpoint = normalizedHttpsUrl(
    environment.INDEXNOW_ENDPOINT ?? "https://api.indexnow.org/indexnow",
  );
  if (!siteUrl || !endpoint) return null;

  return {
    endpoint,
    key,
    keyLocation: `${siteUrl}/indexnow-key.txt`,
    siteUrl,
  };
}

export function canonicalCharacterUrls(
  name: string,
  siteUrl = "https://tibiarise.app",
): string[] {
  const origin = normalizedHttpsOrigin(siteUrl);
  if (!origin || name.trim().length === 0) return [];
  const encodedName = encodeURIComponent(name);
  return SUPPORTED_LOCALES.map(
    (locale) => `${origin}/${locale}/character/${encodedName}`,
  );
}

export function characterLifecycleUrls(
  change: CharacterIndexChange,
  siteUrl = "https://tibiarise.app",
): string[] {
  const previous = change.previous;
  const current = change.current;
  const renamed =
    previous !== undefined &&
    current !== undefined &&
    previous.name !== current.name;
  const urls: string[] = [];

  if (previous?.eligible && (!current?.eligible || renamed)) {
    urls.push(...canonicalCharacterUrls(previous.name, siteUrl));
  }
  if (
    current?.eligible &&
    (!previous?.eligible || renamed || change.relevantContentChanged)
  ) {
    urls.push(...canonicalCharacterUrls(current.name, siteUrl));
  }

  return [...new Set(urls)];
}

export async function submitIndexNowUrls({
  config,
  fetcher = fetch,
  logger = () => undefined,
  maxAttempts = 3,
  sleep = (milliseconds) =>
    new Promise<void>((resolve) => setTimeout(resolve, milliseconds)),
  urls,
}: {
  config: IndexNowConfig | null;
  fetcher?: Fetcher;
  logger?: IndexNowLog;
  maxAttempts?: number;
  sleep?: (milliseconds: number) => Promise<void>;
  urls: string[];
}): Promise<"failed" | "skipped" | "submitted"> {
  if (!config) return "skipped";
  const urlList = validCanonicalUrls(urls, config.siteUrl).slice(0, 10_000);
  if (urlList.length === 0) return "skipped";

  const attempts = Math.max(1, Math.min(maxAttempts, 3));
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    let status: number | null = null;
    try {
      const response = await fetcher(config.endpoint, {
        body: JSON.stringify({
          host: new URL(config.siteUrl).host,
          key: config.key,
          keyLocation: config.keyLocation,
          urlList,
        }),
        headers: { "Content-Type": "application/json; charset=utf-8" },
        method: "POST",
      });
      status = response.status;
      if (response.ok) return "submitted";
      if (!RETRYABLE_STATUS.has(response.status)) {
        logger({
          attempt,
          event: "indexnow.failed",
          status,
          urlCount: urlList.length,
        });
        return "failed";
      }
    } catch {
      // Network failures are retryable and deliberately logged without the error payload.
    }

    if (attempt < attempts) {
      logger({
        attempt,
        event: "indexnow.retry",
        status,
        urlCount: urlList.length,
      });
      await sleep(250 * 2 ** (attempt - 1));
    } else {
      logger({
        attempt,
        event: "indexnow.failed",
        status,
        urlCount: urlList.length,
      });
    }
  }
  return "failed";
}

function normalizedHttpsOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.pathname !== "/") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function normalizedHttpsUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function validCanonicalUrls(urls: string[], siteUrl: string): string[] {
  const origin = new URL(siteUrl).origin;
  return [...new Set(urls)].filter((value) => {
    try {
      const url = new URL(value);
      return (
        url.origin === origin &&
        url.search === "" &&
        url.hash === "" &&
        /^\/(en|pt|es|pl)\/character\/[^/]+$/.test(url.pathname)
      );
    } catch {
      return false;
    }
  });
}
