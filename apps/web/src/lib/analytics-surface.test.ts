import assert from "node:assert/strict";
import test from "node:test";
import { surfaceOf } from "./analytics-surface";

test("dashboard pages are the dashboard, with or without a locale", () => {
  assert.equal(surfaceOf("/pt/dashboard"), "dashboard");
  assert.equal(surfaceOf("/en/dashboard/party/abc"), "dashboard");
  assert.equal(surfaceOf("/dashboard/settings"), "dashboard");
});

test("the stream studio is its own surface", () => {
  assert.equal(surfaceOf("/es/streamers/studio"), "studio");
});

test("everything else is the public site", () => {
  for (const path of [
    "/",
    "/en",
    "/pt/streamers",
    "/en/tools/loot-split",
    null,
    undefined,
  ]) {
    assert.equal(surfaceOf(path), "site");
  }
});
