import assert from "node:assert/strict";
import test from "node:test";
import { publicAuthUrl } from "./auth-origin";

const headers = (entries: Record<string, string>) => new Headers(entries);

test("rebuilds the standalone 0.0.0.0 URL from the proxy headers", () => {
  assert.equal(
    publicAuthUrl(
      "https://0.0.0.0:3000/api/auth/callback/google?code=abc&state=xyz",
      headers({
        host: "0.0.0.0:3000",
        "x-forwarded-host": "tibiarise.app",
        "x-forwarded-proto": "https",
      }),
      {},
    ),
    "https://tibiarise.app/api/auth/callback/google?code=abc&state=xyz",
  );
});

test("falls back to the host header", () => {
  assert.equal(
    publicAuthUrl(
      "http://0.0.0.0:3000/api/auth/providers",
      headers({ host: "tibiarise.app", "x-forwarded-proto": "https" }),
      {},
    ),
    "https://tibiarise.app/api/auth/providers",
  );
});

test("takes the first value of chained proxy headers", () => {
  assert.equal(
    publicAuthUrl(
      "http://0.0.0.0:3000/api/auth/session",
      headers({
        "x-forwarded-host": "tibiarise.app, internal:3000",
        "x-forwarded-proto": "https,http",
      }),
      {},
    ),
    "https://tibiarise.app/api/auth/session",
  );
});

test("leaves the request alone when AUTH_URL or NEXTAUTH_URL is set", () => {
  const h = headers({ "x-forwarded-host": "tibiarise.app" });
  const url = "https://0.0.0.0:3000/api/auth/session";
  assert.equal(
    publicAuthUrl(url, h, { AUTH_URL: "https://tibiarise.app" }),
    null,
  );
  assert.equal(
    publicAuthUrl(url, h, { NEXTAUTH_URL: "https://tibiarise.app" }),
    null,
  );
});

test("leaves the request alone when it already has the public origin", () => {
  assert.equal(
    publicAuthUrl(
      "https://tibiarise.app/api/auth/session",
      headers({ host: "tibiarise.app", "x-forwarded-proto": "https" }),
      {},
    ),
    null,
  );
});

test("ignores an unknown forwarded protocol and a missing host", () => {
  assert.equal(
    publicAuthUrl(
      "https://0.0.0.0:3000/api/auth/session",
      headers({
        "x-forwarded-host": "tibiarise.app",
        "x-forwarded-proto": "javascript",
      }),
      {},
    ),
    "https://tibiarise.app/api/auth/session",
  );
  assert.equal(
    publicAuthUrl("https://0.0.0.0:3000/api/auth/session", headers({}), {}),
    null,
  );
});

test("returns null for a host that is not a valid URL host", () => {
  assert.equal(
    publicAuthUrl(
      "https://0.0.0.0:3000/api/auth/session",
      headers({ "x-forwarded-host": "bad host/with spaces" }),
      {},
    ),
    null,
  );
});
