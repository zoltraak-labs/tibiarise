import { hasSourceMapCredentials as hasBuildCredentials } from "../../sentry-build-config.mjs";

type Environment = Record<string, string | undefined>;

export type SentryRuntimeConfig = {
  dsn: string | undefined;
  enabled: boolean;
  environment: string | undefined;
  release: string | undefined;
  tracesSampleRate: number;
  enableLogs: true;
  sendDefaultPii: false;
};

/**
 * Public deployment metadata is the canonical source for every web runtime.
 * These values contain no secrets and are embedded in the browser bundle.
 */
export function getSentryRuntimeConfig(
  dsn: string | undefined,
  environment: Environment = process.env,
  hostname?: string,
): SentryRuntimeConfig {
  const localProductionBrowser =
    environment.NEXT_PUBLIC_SENTRY_ENVIRONMENT === "production" &&
    isLocalHostname(hostname);

  return {
    dsn,
    enabled: Boolean(dsn) && !localProductionBrowser,
    environment: environment.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
    release: environment.NEXT_PUBLIC_SENTRY_RELEASE,
    tracesSampleRate: environment.NODE_ENV === "development" ? 1 : 0.1,
    enableLogs: true,
    sendDefaultPii: false,
  };
}

function isLocalHostname(hostname: string | undefined): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "[::1]"
  );
}

type SentryLog = {
  message: unknown;
};

const FAKE_SERVER_ACTION_PATTERN = /Failed to find Server Action ["']x["']/;

export function sanitizeSentryLog<T extends SentryLog>(log: T): T | null {
  return FAKE_SERVER_ACTION_PATTERN.test(String(log.message)) ? null : log;
}

type SentryEvent = {
  request?: {
    cookies?: unknown;
    data?: unknown;
    headers?: Record<string, unknown>;
  };
};

const SENSITIVE_HEADERS = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
  "set-cookie",
  "x-api-key",
]);

export function sanitizeSentryEvent<T extends SentryEvent>(event: T): T {
  if (!event.request) return event;

  delete event.request.cookies;
  delete event.request.data;

  if (event.request.headers) {
    for (const header of Object.keys(event.request.headers)) {
      if (SENSITIVE_HEADERS.has(header.toLowerCase())) {
        delete event.request.headers[header];
      }
    }
  }

  return event;
}

export function hasSourceMapCredentials(
  environment: Environment = process.env,
): boolean {
  return hasBuildCredentials(environment as NodeJS.ProcessEnv);
}
