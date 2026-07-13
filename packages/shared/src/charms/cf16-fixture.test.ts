import assert from "node:assert";
import { test } from "node:test";
import { CHARM_MECHANICS } from "./mechanics.js";
import { buildSetups } from "./scoring.js";
import type { CharacterStats, NormalizedCreature } from "./types.js";

test("CF-16 regression fixture: darklight hunt at level 300 matches reference charm allocations", () => {
  const stats: CharacterStats = {
    level: 300,
    hp: 4000,
    mana: 2000,
  };

  // Creatures from the placeholder hunt log with their verified stats
  const striker: NormalizedCreature = {
    name: "darklight striker",
    kills: 251,
    maxHp: 29700,
    mods: {
      physical: 0.9,
      fire: 1.25,
      earth: 1.15,
      ice: 0.7,
      energy: 1.0,
      death: 1.0,
      holy: 1.0,
    },
  };

  const emissary: NormalizedCreature = {
    name: "darklight emissary",
    kills: 120,
    maxHp: 28000,
    mods: {
      physical: 0.9,
      fire: 1.1,
      earth: 1.0,
      ice: 1.0,
      energy: 1.0,
      death: 1.2,
      holy: 1.0,
    },
  };

  const construct: NormalizedCreature = {
    name: "darklight construct",
    kills: 95,
    maxHp: 32200,
    mods: {
      physical: 1.15,
      fire: 0.45,
      earth: 0.9,
      ice: 1.05,
      energy: 1.05,
      death: 1.2,
      holy: 0.6,
    },
  };

  const charms = Object.values(CHARM_MECHANICS);
  const creatures = [striker, emissary, construct];

  // We run buildSetups under max-damage strategy (which ignores the slot budget constraint)
  const setups = buildSetups(charms, creatures, stats, "unlimited");
  const maxDmgSetup = setups.find((s) => s.strategy === "max-damage")!;

  assert.ok(maxDmgSetup);

  // Check darklight striker assignments
  const strikerAssign = maxDmgSetup.assignments.find(
    (a) => a.creatureName === "darklight striker",
  )!;
  assert.ok(strikerAssign);
  assert.strictEqual(strikerAssign.charmId, "enflame"); // Capped elemental fire damage (750 per proc) is better than Carnage on high HP
  assert.strictEqual(strikerAssign.perProcDamage, 750); // min(0.05 * 29700, 600) * 1.25 = 750

  // Check darklight emissary assignments
  const emissaryAssign = maxDmgSetup.assignments.find(
    (a) => a.creatureName === "darklight emissary",
  )!;
  assert.ok(emissaryAssign);
  assert.strictEqual(emissaryAssign.charmId, "curse"); // Emissary has higher score for Curse than Construct
  assert.strictEqual(emissaryAssign.perProcDamage, 720); // min(0.05 * 28000, 600) * 1.20 = 720

  // Check darklight construct assignments
  const constructAssign = maxDmgSetup.assignments.find(
    (a) => a.creatureName === "darklight construct",
  )!;
  assert.ok(constructAssign);
  assert.strictEqual(constructAssign.charmId, "wound"); // Gets second best because Curse is taken
  assert.strictEqual(constructAssign.perProcDamage, 690); // min(0.05 * 32200, 600) * 1.15 = 690
});
