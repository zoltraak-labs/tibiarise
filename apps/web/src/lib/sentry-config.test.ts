import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getSentryRuntimeConfig,
  hasSourceMapCredentials,
  sanitizeSentryEvent,
  sanitizeSentryLog,
} from "./sentry-config";

describe("Sentry web configuration", () => {
  it("only enables telemetry when the runtime has a DSN", () => {
    assert.equal(getSentryRuntimeConfig(undefined, {}).enabled, false);
    assert.equal(
      getSentryRuntimeConfig("https://dsn.invalid/1", {}).enabled,
      true,
    );
  });

  it("uses one public release and environment in every web runtime", () => {
    const environment = {
      NODE_ENV: "production",
      NEXT_PUBLIC_SENTRY_ENVIRONMENT: "staging",
      NEXT_PUBLIC_SENTRY_RELEASE: "deploy-123",
      SENTRY_ENVIRONMENT: "must-not-be-used",
      SENTRY_RELEASE: "must-not-be-used",
    };

    const browser = getSentryRuntimeConfig("browser-dsn", environment);
    const server = getSentryRuntimeConfig("server-dsn", environment);
    const edge = getSentryRuntimeConfig("edge-dsn", environment);

    assert.equal(browser.release, "deploy-123");
    assert.equal(server.release, browser.release);
    assert.equal(edge.release, browser.release);
    assert.equal(server.environment, "staging");
    assert.equal(edge.environment, browser.environment);
  });

  it("does not send localhost browser telemetry as production", () => {
    const environment = { NEXT_PUBLIC_SENTRY_ENVIRONMENT: "production" };

    assert.equal(
      getSentryRuntimeConfig("browser-dsn", environment, "localhost").enabled,
      false,
    );
    assert.equal(
      getSentryRuntimeConfig("browser-dsn", environment, "tibiarise.app")
        .enabled,
      true,
    );
  });

  it("drops only the confirmed fake Server Action x log signature", () => {
    assert.equal(
      sanitizeSentryLog({
        message:
          'Failed to find Server Action "x". This request might be from an older deployment.',
      }),
      null,
    );

    const realFailure = {
      message: 'Failed to find Server Action "real-action-id"',
    };
    assert.equal(sanitizeSentryLog(realFailure), realFailure);
  });

  it("removes cookies, request bodies, and sensitive headers", () => {
    const event = {
      request: {
        cookies: { session: "secret" },
        data: { password: "secret" },
        headers: {
          Authorization: "Bearer secret",
          cookie: "session=secret",
          "content-type": "application/json",
          "X-Api-Key": "secret",
        },
      },
    };

    sanitizeSentryEvent(event);

    assert.equal(event.request.cookies, undefined);
    assert.equal(event.request.data, undefined);
    assert.deepEqual(event.request.headers, {
      "content-type": "application/json",
    });
  });

  it("uploads source maps only with the complete secret build configuration", () => {
    const complete = {
      SENTRY_ORG: "org",
      SENTRY_PROJECT: "project",
      SENTRY_AUTH_TOKEN: "secret",
      NEXT_PUBLIC_SENTRY_RELEASE: "deploy-123",
    };

    assert.equal(hasSourceMapCredentials(complete), true);
    assert.equal(
      hasSourceMapCredentials({ ...complete, SENTRY_AUTH_TOKEN: undefined }),
      false,
    );
  });
});
