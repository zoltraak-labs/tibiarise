import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  authorizeValidationBootstrap,
  authorizeValidationSession,
  createValidationSession,
  OBSERVABILITY_VALIDATION_COOKIE,
  verifyValidationSession,
} from "./observability-validation";

const enabledEnvironment = {
  OBSERVABILITY_VALIDATION_ENABLED: "true",
  OBSERVABILITY_VALIDATION_TOKEN: "a-long-secret-validation-token",
};

describe("observability validation authorization", () => {
  it("stays unavailable when the harness is disabled", async () => {
    const request = new Request("https://example.com", {
      headers: { authorization: "Bearer a-long-secret-validation-token" },
    });

    assert.equal(await authorizeValidationBootstrap(request, {}), false);
    assert.equal(
      await verifyValidationSession("anything", {
        ...enabledEnvironment,
        OBSERVABILITY_VALIDATION_ENABLED: "false",
      }),
      false,
    );
  });

  it("accepts the secret only in the Authorization header", async () => {
    const queryRequest = new Request(
      "https://example.com?token=a-long-secret-validation-token",
    );
    const wrongRequest = new Request("https://example.com", {
      headers: { authorization: "Bearer wrong" },
    });
    const validRequest = new Request("https://example.com", {
      headers: { authorization: "Bearer a-long-secret-validation-token" },
    });

    assert.equal(
      await authorizeValidationBootstrap(queryRequest, enabledEnvironment),
      false,
    );
    assert.equal(
      await authorizeValidationBootstrap(wrongRequest, enabledEnvironment),
      false,
    );
    assert.equal(
      await authorizeValidationBootstrap(validRequest, enabledEnvironment),
      true,
    );
  });

  it("issues a signed temporary session and rejects tampering or expiry", async () => {
    const createdAt = 1_000;
    const session = await createValidationSession(
      enabledEnvironment.OBSERVABILITY_VALIDATION_TOKEN,
      () => createdAt,
      () => "nonce-1",
    );

    assert.equal(
      await verifyValidationSession(
        session,
        enabledEnvironment,
        () => createdAt + 1,
      ),
      true,
    );
    assert.equal(
      await verifyValidationSession(
        `${session.slice(0, -1)}x`,
        enabledEnvironment,
        () => createdAt + 1,
      ),
      false,
    );
    assert.equal(
      await verifyValidationSession(
        session,
        enabledEnvironment,
        () => createdAt + 15 * 60 * 1_000,
      ),
      false,
    );
  });

  it("authorizes subsequent requests from the HttpOnly cookie value", async () => {
    const session = await createValidationSession(
      enabledEnvironment.OBSERVABILITY_VALIDATION_TOKEN,
    );
    const request = new Request("https://example.com", {
      headers: {
        cookie: `${OBSERVABILITY_VALIDATION_COOKIE}=${encodeURIComponent(session)}`,
      },
    });

    assert.equal(
      await authorizeValidationSession(request, enabledEnvironment),
      true,
    );
  });
});
