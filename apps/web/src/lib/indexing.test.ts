import assert from "node:assert/strict";
import test from "node:test";
import {
  INDEXABLE_RECENCY_DAYS,
  indexableCutoffDateKey,
  isCharacterIndexable,
  MIN_INDEXABLE_SNAPSHOTS,
} from "./indexing";

test("indexable needs enough snapshots inside the window", () => {
  assert.equal(isCharacterIndexable(MIN_INDEXABLE_SNAPSHOTS), true);
  assert.equal(isCharacterIndexable(MIN_INDEXABLE_SNAPSHOTS - 1), false);
  assert.equal(isCharacterIndexable(0), false);
});

test("cutoff date key is the recency window before now", () => {
  const now = new Date("2026-11-07T12:00:00.000Z");
  assert.equal(INDEXABLE_RECENCY_DAYS, 90);
  assert.equal(indexableCutoffDateKey(now), "2026-08-09");
});
