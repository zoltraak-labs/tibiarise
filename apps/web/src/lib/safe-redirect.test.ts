import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeCallbackUrl, stripLoginRequiredParam } from "./safe-redirect";

test("accepts internal relative paths and preserves query strings", () => {
  assert.equal(sanitizeCallbackUrl("/dashboard"), "/dashboard");
  assert.equal(
    sanitizeCallbackUrl("/pt/dashboard/characters?tab=verified"),
    "/pt/dashboard/characters?tab=verified",
  );
  assert.equal(
    sanitizeCallbackUrl("/en/tools/loot-split"),
    "/en/tools/loot-split",
  );
  assert.equal(
    sanitizeCallbackUrl("/character/My%20Char"),
    "/character/My%20Char",
  );
});

test("trims surrounding whitespace and keeps the encoded form", () => {
  assert.equal(sanitizeCallbackUrl("  /dashboard  "), "/dashboard");
});

test("rejects absolute and protocol-relative URLs", () => {
  assert.equal(sanitizeCallbackUrl("https://evil.com"), null);
  assert.equal(sanitizeCallbackUrl("http://evil.com/path"), null);
  assert.equal(sanitizeCallbackUrl("//evil.com"), null);
  assert.equal(sanitizeCallbackUrl("/\\evil.com"), null);
  assert.equal(sanitizeCallbackUrl("javascript:alert(1)"), null);
});

test("rejects encoded and embedded URL tricks", () => {
  assert.equal(sanitizeCallbackUrl("/%2F%2Fevil.com"), null);
  assert.equal(sanitizeCallbackUrl("/x?url=https%3A%2F%2Fevil.com"), null);
  assert.equal(sanitizeCallbackUrl("/x?next=//evil.com"), null);
});

test("rejects backslashes, control characters and malformed encoding", () => {
  assert.equal(sanitizeCallbackUrl("/dash\nboard"), null);
  assert.equal(sanitizeCallbackUrl("/back\\slash"), null);
  assert.equal(sanitizeCallbackUrl("/bad%zzencoding"), null);
});

test("rejects missing, empty and non-string values", () => {
  assert.equal(sanitizeCallbackUrl(null), null);
  assert.equal(sanitizeCallbackUrl(undefined), null);
  assert.equal(sanitizeCallbackUrl(""), null);
  assert.equal(sanitizeCallbackUrl("   "), null);
  assert.equal(sanitizeCallbackUrl(42), null);
  assert.equal(sanitizeCallbackUrl({}), null);
});

test("rejects oversized payloads", () => {
  assert.equal(sanitizeCallbackUrl(`/${"a".repeat(512)}`), null);
  assert.equal(
    sanitizeCallbackUrl(`/${"a".repeat(511)}`),
    `/${"a".repeat(511)}`,
  );
});

test("strips only the loginRequired flag and preserves callbackUrl", () => {
  assert.equal(
    stripLoginRequiredParam("loginRequired=true&callbackUrl=%2Fpt%2Fdashboard"),
    "?callbackUrl=%2Fpt%2Fdashboard",
  );
  assert.equal(stripLoginRequiredParam("loginRequired=true"), "");
  assert.equal(stripLoginRequiredParam(""), "");
  assert.equal(
    stripLoginRequiredParam("foo=1&loginRequired=true&bar=2"),
    "?foo=1&bar=2",
  );
});
