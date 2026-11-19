/**
 * How often the companion talks to the server for Party Live, decided by the
 * server.
 *
 * A desktop app cannot be fixed with a deploy: a release with a bad interval
 * keeps running until every player updates. So every answer carries the pace
 * (`nextMs`) and the app follows it, within bounds it enforces itself. Three
 * environment variables change it for every app at once:
 *
 * - `COMPANION_KEEPALIVE_MS`: the heartbeat when nothing changed.
 * - `COMPANION_PARTY_POLL_MS`: how often an open Party Live reads the party.
 * - `COMPANION_LIVE_PAUSED=1`: the kill switch. Every Party Live request is
 *   answered 503 with `Retry-After`, before any database work.
 *
 * `COMPANION_LIVE_URL` moves the Party Live requests to another host (the
 * always-on service in `apps/live`) without a release.
 *
 * Request budget at the defaults, per player with Party Live open:
 * 3600/30 + 3600/10 = 480 requests an hour (the 0.4.0 draft made ~2,500).
 */

/** The heartbeat when the character did not change. */
export const DEFAULT_KEEPALIVE_MS = 30_000;
/** How often an open Party Live reads the party. */
export const DEFAULT_PARTY_POLL_MS = 10_000;
/** How long a paused app waits before asking again. */
export const PAUSED_RETRY_SECONDS = 600;

/** The same bounds the app clamps to, so a typo cannot flood or freeze it. */
export const KEEPALIVE_BOUNDS = { min: 15_000, max: 900_000 } as const;
export const PARTY_POLL_BOUNDS = { min: 5_000, max: 900_000 } as const;

export type LivePace = {
  keepaliveMs: number;
  pollMs: number;
  paused: boolean;
  /** Where the app should send Party Live requests; null means this site. */
  liveUrl: string | null;
};

/**
 * A heartbeat older than this counts as gone: two missed keepalives plus some
 * slack for a slow request.
 */
export function presenceGraceMs(keepaliveMs: number): number {
  return keepaliveMs * 2 + 15_000;
}

function bounded(
  raw: string | undefined,
  fallback: number,
  bounds: { min: number; max: number },
): number {
  const value = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(bounds.max, Math.max(bounds.min, value));
}

function httpUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function readLivePace(
  env: Record<string, string | undefined> = process.env,
): LivePace {
  return {
    keepaliveMs: bounded(
      env.COMPANION_KEEPALIVE_MS,
      DEFAULT_KEEPALIVE_MS,
      KEEPALIVE_BOUNDS,
    ),
    pollMs: bounded(
      env.COMPANION_PARTY_POLL_MS,
      DEFAULT_PARTY_POLL_MS,
      PARTY_POLL_BOUNDS,
    ),
    paused: ["1", "true", "yes"].includes(
      (env.COMPANION_LIVE_PAUSED ?? "").trim().toLowerCase(),
    ),
    liveUrl: httpUrl(env.COMPANION_LIVE_URL),
  };
}
