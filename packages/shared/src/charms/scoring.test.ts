import assert from "node:assert";
import { test } from "node:test";
import { CHARM_MECHANICS } from "./mechanics.js";
import {
  AVG_ATTACK_DAMAGE,
  assign,
  buildSetups,
  estimateAvgAttackDamage,
  pairScore,
} from "./scoring.js";
import type { CharacterStats, NormalizedCreature } from "./types.js";

const dummyCreature = (
  name: string,
  hp: number,
  kills: number,
  elementMods?: Partial<Record<any, number>>,
): NormalizedCreature => ({
  name,
  kills,
  maxHp: hp,
  mods: {
    physical: 1.0,
    fire: 1.0,
    earth: 1.0,
    ice: 1.0,
    energy: 1.0,
    death: 1.0,
    holy: 1.0,
    ...elementMods,
  },
});

const dummyStats = (): CharacterStats => ({
  level: 300,
  hp: 4000,
  mana: 2000,
});

test("pairScore computes score correctly and handles 0 damage", () => {
  const creature = dummyCreature("Test Monster", 10000, 100); // 5% hp = 500
  const freeze = CHARM_MECHANICS.freeze; // 0.11 proc, ice element
  const stats = dummyStats();

  // score = kills (100) * maxHp (10000) * procChance (0.11) * dmg (500) = 55,000,000
  const expected = 100 * 10000 * 0.11 * 500;
  assert.strictEqual(pairScore(freeze, creature, stats), expected);

  // Immune creature mods.ice = 0 => dmg = 0 => score = 0
  const immuneCreature = dummyCreature("Immune", 10000, 100, { ice: 0 });
  assert.strictEqual(pairScore(freeze, immuneCreature, stats), 0);
});

test("Carnage's higher proc beats equal perProc elemental charm", () => {
  const stats = dummyStats();
  const _creature = dummyCreature("Monster", 10000, 100);

  // Wound (elemental physical): proc = 0.11, perProcDamage = 166.65 (5% of 3333, under the 600 cap)
  // Carnage (aoe physical): proc = 0.22, perProcDamage = 500 (15% of 3333, under the 1800 cap)
  const monsterHp = 3333; // Wound base = 166.65; Carnage base = 500
  const smallMonster = dummyCreature("Small", monsterHp, 100);

  const woundScore = pairScore(CHARM_MECHANICS.wound, smallMonster, stats);
  const carnageScore = pairScore(CHARM_MECHANICS.carnage, smallMonster, stats);

  // Carnage proc is 0.22, damage is 500 (15% of 3333). Wound proc is 0.11, damage is 166.65.
  // Carnage score should be higher.
  assert.ok(carnageScore > woundScore);
});

test("assign respects uniqueness and budget limits", () => {
  const stats = dummyStats();
  // Two monsters, both very weak to fire.
  const monsterA = dummyCreature("Monster A", 10000, 100, { fire: 2.0 });
  const monsterB = dummyCreature("Monster B", 10000, 90, { fire: 2.0 });

  const charms = [CHARM_MECHANICS.enflame, CHARM_MECHANICS.freeze];
  const creatures = [monsterA, monsterB];

  // Under budget of 1: only Monster A gets Enflame.
  const resBudget1 = assign(charms, creatures, stats, { budget: 1 });
  assert.strictEqual(resBudget1.length, 1);
  assert.strictEqual(resBudget1[0].creatureName, "Monster A");
  assert.strictEqual(resBudget1[0].charmId, "enflame");

  // Under budget of 2: Monster A gets Enflame, Monster B gets Freeze (as Enflame is already used by A).
  const resBudget2 = assign(charms, creatures, stats, { budget: 2 });
  assert.strictEqual(resBudget2.length, 2);
  // Monster A has enflame
  const aAssign = resBudget2.find((r) => r.creatureName === "Monster A");
  assert.ok(aAssign);
  assert.strictEqual(aAssign.charmId, "enflame");
  // Monster B has freeze
  const bAssign = resBudget2.find((r) => r.creatureName === "Monster B");
  assert.ok(bAssign);
  assert.strictEqual(bAssign.charmId, "freeze");
});

test("deterministic tie-breaker resolves ties consistently", () => {
  const stats = dummyStats();
  // Same stats, same everything
  const monsterA = dummyCreature("Monster A", 10000, 100);
  const monsterB = dummyCreature("Monster B", 10000, 100);

  const charms = [CHARM_MECHANICS.freeze, CHARM_MECHANICS.enflame];
  // Sort order of pair: score, then kills, then creatureName alphabetically, then charmId
  // Freeze and Enflame have identical scores on A and B.
  // In alphabetical creatureName, Monster A comes before Monster B.
  // In alphabetical charmId, enflame comes before freeze.
  // Best pair is (Monster A, enflame)
  const assignments = assign(charms, [monsterB, monsterA], stats, {
    budget: 2,
  });
  assert.strictEqual(assignments[0].creatureName, "Monster A");
  assert.strictEqual(assignments[0].charmId, "enflame");
  assert.strictEqual(assignments[1].creatureName, "Monster B");
  assert.strictEqual(assignments[1].charmId, "freeze");
});

test("buildSetups generates three distinct setups with correct efficiency", () => {
  const stats = dummyStats();
  // Monster A has a fire weakness
  const monsterA = dummyCreature("Monster A", 10000, 100, { fire: 1.5 });
  // Monster B has ice resistance but normal fire
  const monsterB = dummyCreature("Monster B", 8000, 80, { ice: 0.5 });

  const charms = [CHARM_MECHANICS.enflame, CHARM_MECHANICS.freeze];
  const creatures = [monsterA, monsterB];

  const setups = buildSetups(charms, creatures, stats, 1);

  assert.strictEqual(setups.length, 3);

  const maxDmg = setups.find((s) => s.strategy === "max-damage");
  const budget = setups.find((s) => s.strategy === "slot-budget");
  const weakness = setups.find((s) => s.strategy === "weakness-exploit");

  assert.ok(maxDmg);
  assert.ok(budget);
  assert.ok(weakness);

  // Max damage ignores budget -> should assign charms to both creatures (length = 2)
  assert.strictEqual(maxDmg.assignments.length, 2);

  // Budget honors budget = 1 -> assignments length = 1
  assert.strictEqual(budget.assignments.length, 1);

  // Weakness exploit only assigns when elementMod > 1.0 (Monster A has fire 1.5, Monster B has no weakness mods)
  // weakness budget is 1, only Monster A fire weakness is assigned.
  assert.strictEqual(weakness.assignments.length, 1);
  assert.strictEqual(weakness.assignments[0].creatureName, "Monster A");
  assert.strictEqual(weakness.assignments[0].charmId, "enflame");

  // Efficiency of max-damage is 100
  assert.strictEqual(maxDmg.efficiency, 100);
  assert.ok(budget.efficiency <= 100);
  assert.ok(weakness.efficiency <= 100);
});

test("empty inputs return empty assignments and setups", () => {
  const stats = dummyStats();
  const setups = buildSetups([], [], stats, 2);
  assert.strictEqual(setups.length, 3);
  assert.strictEqual(setups[0].assignments.length, 0);
  assert.strictEqual(setups[0].totalScore, 0);
  assert.strictEqual(setups[0].efficiency, 100);
});

test("max-damage is optimal where greedy assignment is not", () => {
  const stats = dummyStats();
  // Greedy takes A:carnage first (highest single pair) and leaves B with
  // wound. Giving B carnage and A zap is better, and weakness-exploit used to
  // find it and report more than 100% efficiency.
  const creatureA = dummyCreature("Creature A", 3000, 1000, { energy: 1.5 });
  const creatureB = dummyCreature("Creature B", 3000, 900, { physical: 1.05 });
  const charms = [
    CHARM_MECHANICS.carnage,
    CHARM_MECHANICS.wound,
    CHARM_MECHANICS.zap,
  ];

  const setups = buildSetups(charms, [creatureA, creatureB], stats, 2);
  const maxDmg = setups.find((s) => s.strategy === "max-damage")!;
  const weakness = setups.find((s) => s.strategy === "weakness-exploit")!;

  const byCreature = Object.fromEntries(
    maxDmg.assignments.map((a) => [a.creatureName, a.charmId]),
  );
  assert.deepStrictEqual(byCreature, {
    "Creature A": "zap",
    "Creature B": "carnage",
  });
  assert.ok(maxDmg.totalScore >= weakness.totalScore);
  assert.ok(weakness.efficiency <= 100);
});

test("assign matches a brute-force optimum on random inputs", () => {
  const stats = dummyStats();
  const elements = [
    "physical",
    "fire",
    "earth",
    "ice",
    "energy",
    "death",
    "holy",
  ];
  const charms = Object.values(CHARM_MECHANICS);
  // Deterministic LCG so failures are reproducible.
  let seed = 42;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 2 ** 32;
    return seed / 2 ** 32;
  };

  for (let round = 0; round < 40; round++) {
    const creatures = Array.from(
      { length: 1 + Math.floor(random() * 4) },
      (_, i) =>
        dummyCreature(
          `Creature ${i}`,
          500 + Math.floor(random() * 40000),
          1 + Math.floor(random() * 1000),
          Object.fromEntries(
            elements.map((e) => [e, Math.round(random() * 20) / 10]),
          ),
        ),
    );
    const budget = 1 + Math.floor(random() * 4);

    const scores = creatures.map((creature) =>
      charms.map((charm) =>
        charm.offensive ? pairScore(charm, creature, stats) : 0,
      ),
    );
    const bruteForce = (index: number, used: Set<number>): number => {
      if (index === creatures.length || used.size >= budget) return 0;
      let best = bruteForce(index + 1, used);
      for (let c = 0; c < charms.length; c++) {
        if (used.has(c) || scores[index][c] <= 0) continue;
        used.add(c);
        best = Math.max(best, scores[index][c] + bruteForce(index + 1, used));
        used.delete(c);
      }
      return best;
    };

    const result = assign(charms, creatures, stats, { budget });
    const total = result.reduce((sum, a) => sum + a.score, 0);
    const optimum = bruteForce(0, new Set());
    assert.ok(Math.abs(total - optimum) <= 1e-6 * Math.max(1, optimum));
    assert.ok(result.length <= budget);
    assert.strictEqual(
      new Set(result.map((a) => a.charmId)).size,
      result.length,
    );
  }
});

test("estimateAvgAttackDamage scales with level around the level 300 reference", () => {
  assert.strictEqual(estimateAvgAttackDamage(300), AVG_ATTACK_DAMAGE);
  assert.ok(estimateAvgAttackDamage(1000) > estimateAvgAttackDamage(300));
  assert.strictEqual(estimateAvgAttackDamage(8), 50);
  assert.strictEqual(estimateAvgAttackDamage(0), AVG_ATTACK_DAMAGE);

  // A higher average hit means fewer elemental procs per kill, so Carnage's
  // relative score grows with level.
  const creature = dummyCreature("Monster", 3000, 100);
  const ratio = (level: number) => {
    const s = { ...stats(level) };
    return (
      pairScore(CHARM_MECHANICS.carnage, creature, s) /
      pairScore(CHARM_MECHANICS.wound, creature, s)
    );
  };
  assert.ok(ratio(1000) > ratio(300));
});

const stats = (level: number): CharacterStats => ({
  level,
  hp: 4000,
  mana: 2000,
});
