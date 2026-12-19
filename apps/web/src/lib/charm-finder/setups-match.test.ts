import assert from "node:assert/strict";
import test from "node:test";
import type { CharmSetup } from "@tibiarise/shared/charms";
import { setupsShareSameResult } from "./setups-match";

function setup(
  strategy: CharmSetup["strategy"],
  pairs: [string, string][],
): CharmSetup {
  return {
    strategy,
    assignments: pairs.map(([creatureName, charmId]) => ({
      creatureName,
      charmId,
      perProcDamage: 1,
      procChance: 1,
      elementMod: 1,
      score: 1,
      rationale: "highest-damage",
    })),
    totalScore: 1,
    efficiency: 100,
  };
}

test("setupsShareSameResult is true when every strategy places the same charms", () => {
  assert.equal(
    setupsShareSameResult([
      setup("max-damage", [
        ["Dragon", "enflame"],
        ["Demon", "freeze"],
      ]),
      setup("slot-budget", [
        ["Demon", "freeze"],
        ["Dragon", "enflame"],
      ]),
      setup("weakness-exploit", [
        ["Dragon", "enflame"],
        ["Demon", "freeze"],
      ]),
    ]),
    true,
  );
});

test("setupsShareSameResult is false when one strategy differs", () => {
  assert.equal(
    setupsShareSameResult([
      setup("max-damage", [
        ["Dragon", "enflame"],
        ["Demon", "freeze"],
      ]),
      setup("slot-budget", [["Dragon", "enflame"]]),
      setup("weakness-exploit", [["Dragon", "enflame"]]),
    ]),
    false,
  );
});

test("setupsShareSameResult is false for a single setup", () => {
  assert.equal(
    setupsShareSameResult([setup("slot-budget", [["Dragon", "enflame"]])]),
    false,
  );
});
