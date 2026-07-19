import "dotenv/config";
import * as Sentry from "@sentry/node";
import {
  getCronSentryConfig,
  missingCronSentryVariables,
} from "./lib/sentry-config";

const missingVariables = missingCronSentryVariables();
if (missingVariables.length > 0) {
  process.stderr.write(
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "warn",
      service: "cron",
      event: "cron.sentry.config_incomplete",
      missingVariables,
    })}\n`,
  );
}

Sentry.init({
  ...getCronSentryConfig(),
  integrations: [
    Sentry.nodeRuntimeMetricsIntegration(),
    Sentry.consoleLoggingIntegration({ levels: ["warn", "error"] }),
  ],
});
