import assert from "node:assert/strict";
import test from "node:test";
import { RISEDEX_SIZE, risedexEntries } from "./index";

test("the Risedex has 15 numbered entries, 5 species by 3 bodies", () => {
  const entries = risedexEntries(null);
  assert.equal(entries.length, RISEDEX_SIZE);
  assert.equal(RISEDEX_SIZE, 15);
  assert.deepEqual(
    entries.map((entry) => entry.number),
    Array.from({ length: 15 }, (_, i) => i + 1),
  );
  assert.equal(entries.filter((entry) => entry.found).length, 0);
});

test("an egg finds nothing and a young pet finds baby and young of its species", () => {
  assert.equal(
    risedexEntries({ species: "brie", stage: "egg" }).some((e) => e.found),
    false,
  );
  const found = risedexEntries({ species: "pipo", stage: "young" }).filter(
    (entry) => entry.found,
  );
  assert.deepEqual(
    found.map((entry) => [entry.species, entry.stage, entry.number]),
    [
      ["pipo", "baby", 4],
      ["pipo", "young", 5],
    ],
  );
});
