import assert from "node:assert/strict";
import test from "node:test";
import {
  isRateableTool,
  parseRating,
  shouldPublishRating,
  summarize,
  voterHash,
} from "./index";

test("only known tools can be rated", () => {
  assert.equal(isRateableTool("loot-split"), true);
  assert.equal(isRateableTool("boss-companion"), false);
  assert.equal(isRateableTool(42), false);
});

test("ratings are whole stars from 1 to 5", () => {
  assert.equal(parseRating(5), 5);
  assert.equal(parseRating(1), 1);
  assert.equal(parseRating(0), null);
  assert.equal(parseRating(6), null);
  assert.equal(parseRating(4.5), null);
  assert.equal(parseRating("5"), null);
});

test("voter hash is stable per tool and hides the IP", () => {
  const a = voterHash("s", "loot-split", "1.2.3.4");
  assert.equal(a, voterHash("s", "loot-split", "1.2.3.4"));
  assert.notEqual(a, voterHash("s", "charm-finder", "1.2.3.4"));
  assert.notEqual(a, voterHash("other", "loot-split", "1.2.3.4"));
  assert.doesNotMatch(a, /1\.2\.3\.4/);
});

test("summary rounds to one decimal and publishes only with enough votes", () => {
  assert.deepEqual(summarize(4.666, 9), { average: 4.7, count: 9 });
  assert.equal(summarize(null, 0), null);
  assert.equal(shouldPublishRating(summarize(5, 4)), false);
  assert.equal(shouldPublishRating(summarize(4.2, 5)), true);
  assert.equal(shouldPublishRating(null), false);
});
