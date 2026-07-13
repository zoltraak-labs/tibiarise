import * as Sentry from "@sentry/nextjs";
import {
  getSentryRuntimeConfig,
  sanitizeSentryEvent,
} from "./src/lib/sentry-config";

const config = getSentryRuntimeConfig(process.env.NEXT_PUBLIC_SENTRY_DSN);

if (config.enabled) {
  Sentry.init({ ...config, beforeSend: sanitizeSentryEvent });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
