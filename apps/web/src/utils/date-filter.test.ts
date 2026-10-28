import assert from "node:assert/strict";
import test from "node:test";
import { getDateFilterRange, serverSaveAt } from "./date-filter";

test("server save is 10:00 Berlin in summer and winter", () => {
  assert.equal(
    serverSaveAt(2026, 6, 1).toISOString(),
    "2026-07-01T08:00:00.000Z",
  );
  assert.equal(
    serverSaveAt(2026, 0, 1).toISOString(),
    "2026-01-01T09:00:00.000Z",
  );
  // DST starts on 2026-03-29: the save that day is already CEST.
  assert.equal(
    serverSaveAt(2026, 2, 29).toISOString(),
    "2026-03-29T08:00:00.000Z",
  );
});

test("a month runs from server save on the 1st to the next month's", () => {
  const range = getDateFilterRange("2026-12");
  assert.equal(range?.gte?.toISOString(), "2026-12-01T09:00:00.000Z");
  assert.equal(range?.lt?.toISOString(), "2027-01-01T09:00:00.000Z");
  assert.equal(getDateFilterRange("2026-13"), undefined);
});
