import assert from "node:assert/strict";
import test from "node:test";
import {
  INDEXABLE_RECENCY_DAYS,
  indexableCutoff,
  isCharacterIndexable,
  MIN_INDEXABLE_TRACKED_DAYS,
} from "./indexing";

const now = new Date("2026-11-07T12:00:00.000Z");

test("indexable needs enough tracked days", () => {
  const updatedAt = new Date("2026-11-06T09:00:00.000Z");
  assert.equal(
    isCharacterIndexable({
      trackedDays: MIN_INDEXABLE_TRACKED_DAYS,
      updatedAt,
      now,
    }),
    true,
  );
  assert.equal(
    isCharacterIndexable({
      trackedDays: MIN_INDEXABLE_TRACKED_DAYS - 1,
      updatedAt,
      now,
    }),
    false,
  );
});

test("indexable needs a recent update", () => {
  assert.equal(
    isCharacterIndexable({
      trackedDays: 30,
      updatedAt: new Date("2026-08-10T00:00:00.000Z"),
      now,
    }),
    true,
  );
  assert.equal(
    isCharacterIndexable({
      trackedDays: 30,
      updatedAt: new Date("2026-08-08T00:00:00.000Z"),
      now,
    }),
    false,
  );
});

test("cutoff is the recency window before now", () => {
  assert.equal(INDEXABLE_RECENCY_DAYS, 90);
  assert.equal(indexableCutoff(now).toISOString(), "2026-08-09T12:00:00.000Z");
});
