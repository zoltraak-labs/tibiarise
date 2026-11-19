import assert from "node:assert/strict";
import test from "node:test";
import { createLimiter } from "./limit";

test("a key gets its limit per window, then starts over", () => {
  let now = 0;
  const limiter = createLimiter(2, 60_000, () => now);
  assert.equal(limiter.allow("d1").allowed, true);
  assert.equal(limiter.allow("d1").allowed, true);
  assert.equal(limiter.allow("d1").allowed, false);
  assert.equal(limiter.allow("d2").allowed, true);
  now = 60_000;
  assert.equal(limiter.allow("d1").allowed, true);
});

test("the sweep drops finished windows only", () => {
  let now = 0;
  const limiter = createLimiter(5, 60_000, () => now);
  limiter.allow("old");
  now = 30_000;
  limiter.allow("new");
  now = 60_000;
  limiter.sweep();
  assert.equal(limiter.size(), 1);
});
