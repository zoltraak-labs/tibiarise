import * as Sentry from "@sentry/nextjs";
import {
  getSentryRuntimeConfig,
  sanitizeSentryEvent,
  sanitizeSentryLog,
} from "./src/lib/sentry-config";

const config = getSentryRuntimeConfig(process.env.SENTRY_DSN);

if (config.enabled) {
  Sentry.init({
    ...config,
    integrations: [
      Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
    ],
    beforeSend: sanitizeSentryEvent,
    beforeSendLog: sanitizeSentryLog,
  });
}
