import { type TibiaDataCharacter, tibiaDataEndpoint } from "@tibiarise/shared";
import {
  HttpResponseError,
  isRetryableRequestError,
  RequestScheduler,
  retryDelayMilliseconds,
} from "./request-policy";

const TIBIA_DATA_API_URL =
  process.env.TIBIA_DATA_API_URL || "https://api.tibiadata.com/v5";

export function positiveInteger(name: string, fallback: number): number {
  const configured = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(configured) && configured > 0 ? configured : fallback;
}

// Shared by the ownership and rename jobs, which run one character at a
// time. The variable names predate the rename job.
const REQUEST_CONCURRENCY = positiveInteger("OWNERSHIP_CHECK_CONCURRENCY", 1);
const MIN_REQUEST_INTERVAL_MS = positiveInteger(
  "OWNERSHIP_CHECK_INTERVAL_MS",
  1000,
);
const REQUEST_TIMEOUT_MS = positiveInteger("API_REQUEST_TIMEOUT_MS", 15_000);
const MAX_RETRIES = positiveInteger("API_MAX_RETRIES", 3);
const RETRY_BASE_DELAY_MS = positiveInteger("API_RETRY_BASE_DELAY_MS", 1000);
const RETRY_MAX_DELAY_MS = positiveInteger("API_RETRY_MAX_DELAY_MS", 30_000);

// The /character response as TibiaData sends it: account_information sits
// next to the character, inside the top-level `character` object.
export type UpstreamCharacter = {
  character: TibiaDataCharacter["character"];
  account_information?: { created?: string } | null;
};

const scheduler = new RequestScheduler(
  REQUEST_CONCURRENCY,
  MIN_REQUEST_INTERVAL_MS,
);

/**
 * The character on TibiaData, null when it doesn't exist, or "failed".
 * TibiaData follows former names: asking for an old name returns the
 * character under its current one.
 */
export async function fetchCharacter(
  name: string,
  retries = MAX_RETRIES,
): Promise<UpstreamCharacter | null | "failed"> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await scheduler.run(() =>
        fetch(tibiaDataEndpoint.character(name, TIBIA_DATA_API_URL), {
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }),
      );
      if (response.status === 404) return null;
      if (!response.ok) {
        throw new HttpResponseError({
          status: response.status,
          statusText: response.statusText,
          retryAfter: response.headers.get("retry-after"),
        });
      }
      const body = (await response.json()) as {
        character?: Partial<UpstreamCharacter>;
      };
      const upstream = body.character;
      return upstream?.character?.name ? (upstream as UpstreamCharacter) : null;
    } catch (error) {
      if (attempt === retries || !isRetryableRequestError(error)) {
        console.error(
          `Character lookup for ${name} failed:`,
          error instanceof Error ? error.message : error,
        );
        return "failed";
      }
      const delay = retryDelayMilliseconds({
        attempt,
        baseDelayMs: RETRY_BASE_DELAY_MS,
        maxDelayMs: RETRY_MAX_DELAY_MS,
        retryAfter:
          error instanceof HttpResponseError ? error.retryAfter : undefined,
      });
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  return "failed";
}
