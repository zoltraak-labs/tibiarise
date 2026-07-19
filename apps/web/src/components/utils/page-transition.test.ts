import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

test("route transition keeps a stable router-owned host", () => {
  const transition = source("./page-transition.tsx");

  assert.match(transition, /<motion\.div/);
  assert.doesNotMatch(transition, /AnimatePresence|usePathname|\bexit=|\bkey=/);
});

test("analytics consent components do not remove React-owned DOM nodes", () => {
  const googleAnalytics = source(
    "./cookie-consent/conditional-google-analytics.tsx",
  );
  const posthog = source("./posthog.tsx");

  for (const component of [googleAnalytics, posthog]) {
    assert.doesNotMatch(component, /removeChild|\.remove\s*\(/);
  }
});
