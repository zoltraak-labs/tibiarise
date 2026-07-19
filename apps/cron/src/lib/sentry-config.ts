type Environment = Record<string, string | undefined>;

export type CronSentryConfig = {
  dsn: string | undefined;
  enabled: boolean;
  environment: string | undefined;
  release: string | undefined;
  tracesSampleRate: number;
  enableLogs: true;
  sendDefaultPii: false;
};

const REQUIRED_PRODUCTION_VARIABLES = [
  "SENTRY_DSN",
  "SENTRY_ENVIRONMENT",
  "SENTRY_RELEASE",
] as const;

export function getCronSentryConfig(
  environment: Environment = process.env,
): CronSentryConfig {
  return {
    dsn: environment.SENTRY_DSN,
    enabled: Boolean(environment.SENTRY_DSN),
    environment: environment.SENTRY_ENVIRONMENT ?? environment.NODE_ENV,
    release: environment.SENTRY_RELEASE,
    tracesSampleRate: environment.NODE_ENV === "development" ? 1 : 0.1,
    enableLogs: true,
    sendDefaultPii: false,
  };
}

export function missingCronSentryVariables(
  environment: Environment = process.env,
): string[] {
  if (environment.NODE_ENV !== "production") return [];

  return REQUIRED_PRODUCTION_VARIABLES.filter(
    (variable) => !environment[variable],
  );
}
