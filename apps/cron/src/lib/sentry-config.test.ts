import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getCronSentryConfig,
  missingCronSentryVariables,
} from "./sentry-config";

describe("cron Sentry runtime config", () => {
  it("maps complete production metadata without exposing extra environment values", () => {
    const config = getCronSentryConfig({
      NODE_ENV: "production",
      SENTRY_DSN: "https://public@example.invalid/1",
      SENTRY_ENVIRONMENT: "production",
      SENTRY_RELEASE: "deploy-123",
      DATABASE_URL: "postgresql://secret",
    });

    assert.deepEqual(config, {
      dsn: "https://public@example.invalid/1",
      enabled: true,
      environment: "production",
      release: "deploy-123",
      tracesSampleRate: 0.1,
      enableLogs: true,
      sendDefaultPii: false,
    });
  });

  it("uses NODE_ENV as the non-production environment fallback", () => {
    assert.equal(
      getCronSentryConfig({ NODE_ENV: "development" }).environment,
      "development",
    );
    assert.equal(
      getCronSentryConfig({ NODE_ENV: "development" }).enabled,
      false,
    );
  });

  it("reports only missing production variable names", () => {
    assert.deepEqual(
      missingCronSentryVariables({
        NODE_ENV: "production",
        DATABASE_URL: "postgresql://must-not-appear",
      }),
      ["SENTRY_DSN", "SENTRY_ENVIRONMENT", "SENTRY_RELEASE"],
    );
  });

  it("does not require Sentry metadata outside production", () => {
    assert.deepEqual(missingCronSentryVariables({ NODE_ENV: "test" }), []);
  });
});
