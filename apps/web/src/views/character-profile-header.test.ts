import assert from "node:assert/strict";
import test from "node:test";
import { getCharacterHeaderTitle } from "./character-profile-header";

test("character header renders its translation fallback without profile data", () => {
  assert.equal(getCharacterHeaderTitle(undefined, "Character"), "Character");
  assert.equal(getCharacterHeaderTitle(null, "Character"), "Character");
  assert.equal(
    getCharacterHeaderTitle({ character: null }, "Character"),
    "Character",
  );
});

test("character header prefers a valid profile name", () => {
  assert.equal(
    getCharacterHeaderTitle(
      { character: { name: "Contract Knight" } },
      "Character",
    ),
    "Contract Knight",
  );
});
