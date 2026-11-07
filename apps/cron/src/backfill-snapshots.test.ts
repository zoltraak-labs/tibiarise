import assert from "node:assert/strict";
import test from "node:test";
import { parseBackfillArgs } from "./backfill-snapshots";

test("backfill writes by default and covers every active character", () => {
  assert.deepEqual(parseBackfillArgs(["backfill"]), {
    dryRun: false,
    only: undefined,
  });
});

test("--dry-run and --only are parsed", () => {
  assert.deepEqual(
    parseBackfillArgs([
      "backfill",
      "--dry-run",
      "--only=Neeyz el Patron, Antrinity ,",
    ]),
    { dryRun: true, only: ["Neeyz el Patron", "Antrinity"] },
  );
});

test("an empty --only means no filter", () => {
  assert.equal(parseBackfillArgs(["--only="]).only, undefined);
});
