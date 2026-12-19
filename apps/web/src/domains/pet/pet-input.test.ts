import assert from "node:assert/strict";
import test from "node:test";
import {
  hasUnseenEvolution,
  normalizePetName,
  parsePreferences,
  stageKeyOf,
} from "./pet-input";

test("pet names are trimmed, single spaced and capped", () => {
  assert.equal(normalizePetName("  Sir   Brie "), "Sir Brie");
  assert.equal(normalizePetName("   "), null);
  assert.equal(normalizePetName(undefined), undefined);
  assert.equal(normalizePetName(7), null);
  assert.equal(normalizePetName("x".repeat(40))?.length, 24);
});

test("evolution shows only when the stage moved past the one seen", () => {
  assert.equal(stageKeyOf("egg", false), null);
  assert.equal(stageKeyOf("adult", true), "adult_aura");
  assert.equal(hasUnseenEvolution("young", "baby"), true);
  assert.equal(hasUnseenEvolution("young", "young"), false);
  assert.equal(hasUnseenEvolution("baby", "young"), false);
  assert.equal(hasUnseenEvolution("adult_aura", "adult"), true);
  assert.equal(hasUnseenEvolution("young", null), false);
});

test("preferences keep only known fields with the right types", () => {
  assert.deepEqual(
    parsePreferences({
      hidden: true,
      showInParty: "no",
      motion: "static",
      other: 1,
      name: " Mo ",
    }),
    { hidden: true, motion: "static", name: "Mo" },
  );
  assert.deepEqual(parsePreferences(null), {});
  assert.equal(parsePreferences({ motion: "fast" }).motion, undefined);
});

test("the weekly recap preference is a boolean with a known locale", () => {
  assert.deepEqual(
    parsePreferences({ weeklyRecap: true, weeklyRecapLocale: "pt" }),
    { weeklyRecap: true, weeklyRecapLocale: "pt" },
  );
  assert.deepEqual(parsePreferences({ weeklyRecap: "yes" }), {});
  assert.equal(
    parsePreferences({ weeklyRecapLocale: "fr" }).weeklyRecapLocale,
    "en",
  );
});
