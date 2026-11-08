import assert from "node:assert/strict";
import test from "node:test";
import { isProtectedPath } from "./protected-routes";

const locales = ["en", "pt", "es", "pl"];

test("protected sections match with and without a locale prefix", () => {
  assert.equal(isProtectedPath("/dashboard", locales), true);
  assert.equal(isProtectedPath("/en/dashboard", locales), true);
  assert.equal(isProtectedPath("/pt/dashboard/settings", locales), true);
  assert.equal(isProtectedPath("/es/settings", locales), true);
  assert.equal(isProtectedPath("/pl/dashboard", locales), true);
  assert.equal(isProtectedPath("/dashboard/", locales), true);
  assert.equal(isProtectedPath("/pt/streamers/studio", locales), true);
});

test("paths that only contain a protected word are public", () => {
  assert.equal(isProtectedPath("/character/settingsX", locales), false);
  assert.equal(isProtectedPath("/en/character/settings", locales), false);
  assert.equal(isProtectedPath("/en/dashboards", locales), false);
  assert.equal(isProtectedPath("/en/tools/dashboard", locales), false);
  assert.equal(isProtectedPath("/", locales), false);
  assert.equal(isProtectedPath("/pt/streamers", locales), false);
  assert.equal(isProtectedPath("/en", locales), false);
});
