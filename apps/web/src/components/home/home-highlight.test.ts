import assert from "node:assert/strict";
import test from "node:test";
import { homeHighlight } from "./home-highlight";

test("the retrospective is the highlight from December to the end of January", () => {
  for (const day of ["2026-11-30", "2026-12-23", "2027-01-31"])
    assert.equal(
      homeHighlight(new Date(`${day}T12:00:00Z`), true),
      "retrospectibia",
    );
});

test("outside the season the pets come first, else the Companion", () => {
  for (const day of ["2026-11-29", "2027-02-01"]) {
    const now = new Date(`${day}T12:00:00Z`);
    assert.equal(homeHighlight(now, true), "eggs");
    assert.equal(homeHighlight(now, false), "companion");
  }
});
