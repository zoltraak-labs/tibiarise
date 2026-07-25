import assert from "node:assert/strict";
import test from "node:test";
import { privateRouteMetadata } from "./private-route-metadata";

test("private routes define absolute noindex metadata", () => {
  assert.deepEqual(privateRouteMetadata, {
    title: { absolute: "Tibia Rise" },
    robots: { index: false, follow: false },
  });
});
