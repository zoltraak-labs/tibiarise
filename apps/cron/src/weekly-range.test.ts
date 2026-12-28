import assert from "node:assert/strict";
import test from "node:test";
import { closingKey, completeClosingSeed } from "./weekly-range";

test("only a complete global closing seed can replace the week", () => {
  const now = new Date("2026-12-28T10:05:00Z");
  const at = new Date("2026-12-28T09:45:00Z");
  const key = closingKey([at, at]);
  assert.equal(key, "2026-12-28");
  assert.equal(closingKey([]), undefined);
  assert.equal(closingKey([at, now]), undefined);
  const stats = {
    closingKeys: [key, key] as (string | undefined)[],
    worldsProcessed: 2,
    rangeWriteFailed: false,
  };
  const check = (patch: Partial<typeof stats>, source = "tibiadata") =>
    completeClosingSeed(source, ["A", "B"], { ...stats, ...patch }, now);
  assert.equal(check({}), true);
  assert.equal(check({ worldsProcessed: 1 }), false);
  assert.equal(check({ rangeWriteFailed: true }), false);
  assert.equal(check({ closingKeys: [key, undefined] }), false);
  assert.equal(check({ closingKeys: [key, "2026-12-27"] }), false);
  assert.equal(check({}, "env"), false);
  assert.equal(check({}, "database"), false);
});
