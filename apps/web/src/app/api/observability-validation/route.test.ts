import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { POST as triggerEdgeError } from "./edge-error/route";
import { POST as triggerNodeError } from "./node-error/route";
import { POST as createSession } from "./session/route";

const originalEnabled = process.env.OBSERVABILITY_VALIDATION_ENABLED;
const originalToken = process.env.OBSERVABILITY_VALIDATION_TOKEN;

afterEach(() => {
  if (originalEnabled === undefined) {
    delete process.env.OBSERVABILITY_VALIDATION_ENABLED;
  } else {
    process.env.OBSERVABILITY_VALIDATION_ENABLED = originalEnabled;
  }
  if (originalToken === undefined) {
    delete process.env.OBSERVABILITY_VALIDATION_TOKEN;
  } else {
    process.env.OBSERVABILITY_VALIDATION_TOKEN = originalToken;
  }
});

describe("observability validation HTTP harness", () => {
  it("returns 404 from every endpoint while disabled", async () => {
    process.env.OBSERVABILITY_VALIDATION_ENABLED = "false";
    process.env.OBSERVABILITY_VALIDATION_TOKEN = "secret-token";

    const request = () =>
      new Request("https://example.com", { method: "POST" });
    assert.equal((await createSession(request())).status, 404);
    assert.equal((await triggerNodeError(request())).status, 404);
    assert.equal((await triggerEdgeError(request())).status, 404);
  });

  it("exchanges the header secret for a hardened temporary cookie", async () => {
    const token = "secret-token-that-must-not-leak";
    process.env.OBSERVABILITY_VALIDATION_ENABLED = "true";
    process.env.OBSERVABILITY_VALIDATION_TOKEN = token;
    const response = await createSession(
      new Request("https://example.com/api/observability-validation/session", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    const cookie = response.headers.get("set-cookie") ?? "";

    assert.equal(response.status, 204);
    assert.match(cookie, /HttpOnly/iu);
    assert.match(cookie, /Secure/iu);
    assert.match(cookie, /SameSite=strict/iu);
    assert.match(cookie, /Path=\//u);
    assert.doesNotMatch(cookie, new RegExp(token, "u"));
    assert.equal(response.headers.get("cache-control"), "no-store");
  });

  it("allows the signed cookie to trigger distinct Node.js and edge errors", async () => {
    const token = "secret-token-that-must-not-leak";
    process.env.OBSERVABILITY_VALIDATION_ENABLED = "true";
    process.env.OBSERVABILITY_VALIDATION_TOKEN = token;
    const sessionResponse = await createSession(
      new Request("https://example.com/api/observability-validation/session", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    const cookie = sessionResponse.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    const authenticatedRequest = () =>
      new Request("https://example.com", {
        method: "POST",
        headers: { cookie },
      });

    await assert.rejects(
      triggerNodeError(authenticatedRequest()),
      /Node\.js route failure/u,
    );
    await assert.rejects(
      triggerEdgeError(authenticatedRequest()),
      /edge route failure/u,
    );
  });
});
