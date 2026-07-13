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
): SentryRuntimeConfig {
  return {
    dsn,
    enabled: Boolean(dsn),
    environment: environment.NEXT_PUBLIC_SENTRY_ENVIRONMENT,
    release: environment.NEXT_PUBLIC_SENTRY_RELEASE,
    tracesSampleRate: environment.NODE_ENV === "development" ? 1 : 0.1,
    enableLogs: true,
    sendDefaultPii: false,
  };
}

type SentryEvent = {
  request?: {
    cookies?: unknown;
    data?: unknown;
    headers?: Record<string, unknown>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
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
  return Boolean(
    environment.SENTRY_ORG &&
      environment.SENTRY_PROJECT &&
      environment.SENTRY_AUTH_TOKEN &&
      environment.NEXT_PUBLIC_SENTRY_RELEASE,
  );
}
