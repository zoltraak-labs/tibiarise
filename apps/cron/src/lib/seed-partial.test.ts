import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isSmallPartialSeedFailure,
  SMALL_PARTIAL_MAX_PAGES,
  SMALL_PARTIAL_MAX_WORLDS,
} from "./seed-partial";

describe("isSmallPartialSeedFailure", () => {
  it("accepts the inclusive limit of 6 partial worlds and 9 failed pages", () => {
    assert.equal(
      isSmallPartialSeedFailure({
        worldsPartial: SMALL_PARTIAL_MAX_WORLDS,
        worldsFailed: 0,
        failedPagesCount: SMALL_PARTIAL_MAX_PAGES,
      }),
      true,
    );
  });

  it("accepts a single missing page in a single world", () => {
    assert.equal(
      isSmallPartialSeedFailure({
        worldsPartial: 1,
        worldsFailed: 0,
        failedPagesCount: 1,
      }),
      true,
    );
  });

  it("rejects 7 partial worlds even when only 9 pages failed", () => {
    assert.equal(
      isSmallPartialSeedFailure({
        worldsPartial: SMALL_PARTIAL_MAX_WORLDS + 1,
        worldsFailed: 0,
        failedPagesCount: SMALL_PARTIAL_MAX_PAGES,
      }),
      false,
    );
  });

  it("rejects 10 failed pages even when only 6 worlds were partial", () => {
    assert.equal(
      isSmallPartialSeedFailure({
        worldsPartial: SMALL_PARTIAL_MAX_WORLDS,
        worldsFailed: 0,
        failedPagesCount: SMALL_PARTIAL_MAX_PAGES + 1,
      }),
      false,
    );
  });

  it("rejects any world that failed as a whole", () => {
    assert.equal(
      isSmallPartialSeedFailure({
        worldsPartial: 1,
        worldsFailed: 1,
        failedPagesCount: 1,
      }),
      false,
    );
  });

  it("rejects a run with no partial worlds", () => {
    assert.equal(
      isSmallPartialSeedFailure({
        worldsPartial: 0,
        worldsFailed: 0,
        failedPagesCount: 0,
      }),
      false,
    );
  });
});
