import assert from "node:assert/strict";
import test from "node:test";
import {
  INDEXABLE_RECENCY_DAYS,
  isCharacterIndexable,
  MIN_INDEXABLE_SNAPSHOTS,
} from "./indexing";

const now = new Date("2026-11-07T00:00:00.000Z");
const daysAgo = (days: number) =>
  new Date(now.getTime() - days * 86_400_000).toISOString();

test("indexable needs enough snapshots and a recent one", () => {
  assert.equal(
    isCharacterIndexable({
      snapshotCount: MIN_INDEXABLE_SNAPSHOTS,
      latestSnapshotAt: daysAgo(1),
      now,
    }),
    true,
  );
  assert.equal(
    isCharacterIndexable({
      snapshotCount: MIN_INDEXABLE_SNAPSHOTS - 1,
      latestSnapshotAt: daysAgo(1),
      now,
    }),
    false,
  );
  assert.equal(
    isCharacterIndexable({
      snapshotCount: 50,
      latestSnapshotAt: daysAgo(INDEXABLE_RECENCY_DAYS + 1),
      now,
    }),
    false,
  );
  assert.equal(
    isCharacterIndexable({ snapshotCount: 50, latestSnapshotAt: null, now }),
    false,
  );
});
