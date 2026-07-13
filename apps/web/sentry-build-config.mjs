export function hasSourceMapCredentials(environment = process.env) {
  return Boolean(
    environment.SENTRY_ORG &&
      environment.SENTRY_PROJECT &&
      environment.SENTRY_AUTH_TOKEN &&
      environment.NEXT_PUBLIC_SENTRY_RELEASE,
  );
}
