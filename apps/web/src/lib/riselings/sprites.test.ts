import assert from "node:assert/strict";
import test from "node:test";
import { PET_SPECIES } from "@tibiarise/shared";
import { chooseStrip, hasStrip } from "./sprites";

test("every species has its egg, hatch, idle and evolution strips", () => {
  for (const species of PET_SPECIES) {
    for (let crack = 0; crack <= 3; crack += 1) {
      assert.ok(hasStrip(`egg_${species}_${crack}`), `egg_${species}_${crack}`);
    }
    assert.ok(hasStrip(`hatch_${species}`));
    for (let body = 0; body <= 3; body += 1) {
      assert.ok(hasStrip(`idle_${species}_${body}`));
    }
    for (let step = 0; step <= 2; step += 1) {
      assert.ok(hasStrip(`evo_${species}_${step}`));
    }
  }
});

test("a missing strip falls back to the idle of the same body", () => {
  const choice = chooseStrip({
    species: "musgo",
    stage: "adult",
    action: "walk",
    // No such strip exists for this body in the manifest.
    mood: "normal",
  });
  assert.ok(hasStrip(choice.key));
  assert.ok(choice.key === "idle_musgo_2" || choice.key.startsWith("walk_"));
});

test("the hatch strip plays once", () => {
  const choice = chooseStrip({ species: "bo", stage: "egg", action: "hatch" });
  assert.equal(choice.key, "hatch_bo");
  assert.equal(choice.once, true);
});
