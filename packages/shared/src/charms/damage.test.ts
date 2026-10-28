import assert from "node:assert";
import { test } from "node:test";
import { elementMod, perProcDamage } from "./damage.js";
import { CHARM_MECHANICS } from "./mechanics.js";
import type { CharacterStats, NormalizedCreature } from "./types.js";

const dummyCreature = (
  overrides?: Partial<NormalizedCreature>,
): NormalizedCreature => ({
  name: "Test Monster",
  kills: 100,
  maxHp: 10000,
  mods: {
    physical: 1.0,
    fire: 1.0,
    earth: 1.0,
    ice: 1.0,
    energy: 1.0,
    death: 1.0,
    holy: 1.0,
  },
  ...overrides,
});

const dummyStats = (overrides?: Partial<CharacterStats>): CharacterStats => ({
  level: 300,
  hp: 4000,
  mana: 2000,
  ...overrides,
});

test("elementMod handles missing and valid mods correctly", () => {
  const creature = dummyCreature({
    mods: {
      physical: 1.0,
      fire: 1.5,
      earth: 0.5,
      ice: 0.0,
      energy: 1.0,
      death: 1.0,
      holy: 1.0,
    },
  });

  // Valid mods
  assert.strictEqual(elementMod(creature, "fire"), 1.5);
  assert.strictEqual(elementMod(creature, "earth"), 0.5);
  assert.strictEqual(elementMod(creature, "ice"), 0.0);

  // Missing mod
  const incompleteCreature = {
    name: "Incomplete",
    kills: 10,
    maxHp: 1000,
    mods: {} as any,
  };
  assert.strictEqual(elementMod(incompleteCreature, "fire"), 1.0);
});

test("elementMod defaults to 1.0 when mod is NaN", () => {
  const NaNMonster = dummyCreature({
    mods: {
      physical: 1.0,
      fire: NaN,
      earth: 1.0,
      ice: 1.0,
      energy: 1.0,
      death: 1.0,
      holy: 1.0,
    },
  });
  assert.strictEqual(elementMod(NaNMonster, "fire"), 1.0);
});

test("elemental charms apply HP-based formula and level cap correctly", () => {
  const freezeCharm = CHARM_MECHANICS.freeze;
  const stats = dummyStats({ level: 300 }); // Cap = 2 * 300 = 600

  // Case 1: 5% of HP is below cap (5% of 10,000 = 500 < 600)
  const lowHpCreature = dummyCreature({ maxHp: 10000 });
  assert.strictEqual(perProcDamage(freezeCharm, lowHpCreature, stats), 500);

  // Case 2: 5% of HP is above cap (5% of 20,000 = 1000 > 600)
  const highHpCreature = dummyCreature({ maxHp: 20000 });
  assert.strictEqual(perProcDamage(freezeCharm, highHpCreature, stats), 600);
});

test("elemental charms apply weakness, resistance, and immunity correctly", () => {
  const freezeCharm = CHARM_MECHANICS.freeze;
  const stats = dummyStats({ level: 300 }); // Cap = 600

  // Case 1: Weakness 1.5x (500 * 1.5 = 750)
  const weakCreature = dummyCreature({
    maxHp: 10000,
    mods: { ...dummyCreature().mods, ice: 1.5 },
  });
  assert.strictEqual(perProcDamage(freezeCharm, weakCreature, stats), 750);

  // Case 2: Resist 0.5x (500 * 0.5 = 250)
  const resistantCreature = dummyCreature({
    maxHp: 10000,
    mods: { ...dummyCreature().mods, ice: 0.5 },
  });
  assert.strictEqual(perProcDamage(freezeCharm, resistantCreature, stats), 250);

  // Case 3: Immune 0.0x (returns 0)
  const immuneCreature = dummyCreature({
    maxHp: 10000,
    mods: { ...dummyCreature().mods, ice: 0 },
  });
  assert.strictEqual(perProcDamage(freezeCharm, immuneCreature, stats), 0);
});

test("elemental charms with 0% mod return exactly 0", () => {
  const fireCharm = CHARM_MECHANICS.enflame;
  const stats = dummyStats({ level: 300 });
  const immuneCreature = dummyCreature({
    mods: { ...dummyCreature().mods, fire: 0.0 },
  });
  assert.strictEqual(perProcDamage(fireCharm, immuneCreature, stats), 0);
});

test("Carnage applies 15% HP formula and 6x level cap correctly", () => {
  const carnageCharm = CHARM_MECHANICS.carnage;
  const stats = dummyStats({ level: 300 }); // Cap = 6 * 300 = 1800

  // Case 1: 15% of HP is below cap (15% of 10,000 = 1500 < 1800)
  const lowHpCreature = dummyCreature({ maxHp: 10000 });
  assert.strictEqual(perProcDamage(carnageCharm, lowHpCreature, stats), 1500);

  // Case 2: 15% of HP is above cap (15% of 20,000 = 3000 > 1800)
  const highHpCreature = dummyCreature({ maxHp: 20000 });
  assert.strictEqual(perProcDamage(carnageCharm, highHpCreature, stats), 1800);

  // Case 3: Physical resistance (1500 * 0.8 = 1200)
  const resistCreature = dummyCreature({
    maxHp: 10000,
    mods: { ...dummyCreature().mods, physical: 0.8 },
  });
  assert.strictEqual(perProcDamage(carnageCharm, resistCreature, stats), 1200);
});

test("Overpower and Overflux apply self HP/Mana formulas without level cap", () => {
  const overpower = CHARM_MECHANICS.overpower;
  const overflux = CHARM_MECHANICS.overflux;

  // Overpower: min(5% of charHp, 8% of target maxHp)
  // Case 1: charHp = 4000 (5% = 200), targetHp = 10000 (8% = 800) -> 200
  assert.strictEqual(
    perProcDamage(
      overpower,
      dummyCreature({ maxHp: 10000 }),
      dummyStats({ hp: 4000 }),
    ),
    200,
  );
  // Case 2: charHp = 20000 (5% = 1000), targetHp = 10000 (8% = 800) -> 800
  assert.strictEqual(
    perProcDamage(
      overpower,
      dummyCreature({ maxHp: 10000 }),
      dummyStats({ hp: 20000 }),
    ),
    800,
  );

  // Overflux: min(2.5% of charMana, 8% of target maxHp)
  // Case 1: charMana = 10000 (2.5% = 250), targetHp = 10000 (8% = 800) -> 250
  assert.strictEqual(
    perProcDamage(
      overflux,
      dummyCreature({ maxHp: 10000 }),
      dummyStats({ mana: 10000 }),
    ),
    250,
  );
  // Case 2: charMana = 40000 (2.5% = 1000), targetHp = 10000 (8% = 800) -> 800
  assert.strictEqual(
    perProcDamage(
      overflux,
      dummyCreature({ maxHp: 10000 }),
      dummyStats({ mana: 40000 }),
    ),
    800,
  );
});

test("Overpower and Overflux with 0 HP/Mana return exactly 0", () => {
  const overpower = CHARM_MECHANICS.overpower;
  const overflux = CHARM_MECHANICS.overflux;

  assert.strictEqual(
    perProcDamage(
      overpower,
      dummyCreature({ maxHp: 10000 }),
      dummyStats({ hp: 0 }),
    ),
    0,
  );
  assert.strictEqual(
    perProcDamage(
      overflux,
      dummyCreature({ maxHp: 10000 }),
      dummyStats({ mana: 0 }),
    ),
    0,
  );
});

test("non-offensive charms yield 0 damage", () => {
  const dodge = CHARM_MECHANICS.dodge;
  const parry = CHARM_MECHANICS.parry;
  const lowBlow = CHARM_MECHANICS.lowBlow;
  const savageBlow = CHARM_MECHANICS.savageBlow;

  const creature = dummyCreature();
  const stats = dummyStats();

  assert.strictEqual(perProcDamage(dodge, creature, stats), 0);
  assert.strictEqual(perProcDamage(parry, creature, stats), 0);
  assert.strictEqual(perProcDamage(lowBlow, creature, stats), 0);
  assert.strictEqual(perProcDamage(savageBlow, creature, stats), 0);
});

test("absorbed elements never produce negative damage", () => {
  const creature = dummyCreature({
    mods: { ...dummyCreature().mods, fire: -0.5 },
  });
  const fire = Object.values(CHARM_MECHANICS).find(
    (c) => c.element === "fire" && c.offensive,
  );
  assert.ok(fire);
  assert.equal(perProcDamage(fire, creature, dummyStats()), 0);
});
