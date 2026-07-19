import * as Sentry from "@sentry/nextjs";
import {
  getSentryRuntimeConfig,
  sanitizeSentryEvent,
  sanitizeSentryLog,
} from "./src/lib/sentry-config";

const config = getSentryRuntimeConfig(
  process.env.NEXT_PUBLIC_SENTRY_DSN,
  process.env,
  globalThis.location?.hostname,
);

if (config.enabled) {
  Sentry.init({
    ...config,
    beforeSend: sanitizeSentryEvent,
    beforeSendLog: sanitizeSentryLog,
  });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
