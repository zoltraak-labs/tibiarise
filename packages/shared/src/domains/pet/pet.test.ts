import assert from "node:assert/strict";
import test from "node:test";
import { addDays } from "../server-save";
import {
  accessoryMaterial,
  characterCycleInput,
  crackLevel,
  levelFromSparks,
  levelProgress,
  moodFor,
  petSprite,
  sanitizeAccessories,
  shouldWelcomeBack,
  sparksForCycle,
  sparksForLevel,
  sparksToNextLevel,
  stageFor,
} from "./index";

const char = (
  over: Partial<
    Parameters<typeof sparksForCycle>[0]["characters"][number]
  > = {},
) => ({
  gain: 1_000_000,
  span: 1,
  average30: 1_000_000,
  snapshots: 30,
  streak: 3,
  ...over,
});
const noCompanion = { levelUps: 0, bosses: 0 };

test("a normal day is presence 10, performance 5", () => {
  const result = sparksForCycle({
    characters: [char()],
    companion: noCompanion,
  });
  assert.deepEqual(result.breakdown, {
    presence: 10,
    performance: 5,
    companion: 0,
    streak: 0,
  });
  assert.equal(result.total, 15);
  assert.equal(result.characterIndex, 0);
});

test("a monster day with a boss reaches 25", () => {
  const result = sparksForCycle({
    characters: [char({ gain: 5_000_000, streak: 14 })],
    companion: { levelUps: 1, bosses: 1 },
  });
  assert.equal(result.total, 10 + 10 + 3 + 2);
});

test("a level 8 and a level 1000 earn the same on their own normal day", () => {
  const small = sparksForCycle({
    characters: [char({ gain: 30_000, average30: 30_000 })],
    companion: noCompanion,
  });
  const big = sparksForCycle({
    characters: [char({ gain: 40_000_000, average30: 40_000_000 })],
    companion: noCompanion,
  });
  assert.equal(small.total, big.total);
});

test("no gain, or a loss, gives zero and never negative", () => {
  for (const gain of [0, -5_000_000]) {
    const result = sparksForCycle({
      characters: [char({ gain })],
      companion: noCompanion,
    });
    assert.equal(result.total, 0);
    assert.equal(result.characterIndex, null);
  }
});

test("a character without enough snapshots gets a fixed performance of 5", () => {
  for (const override of [
    { snapshots: 2 },
    { average30: null },
    { average30: 0 },
  ]) {
    const result = sparksForCycle({
      characters: [char({ gain: 9_000_000, ...override })],
      companion: noCompanion,
    });
    assert.equal(result.breakdown.performance, 5);
  }
});

test("a span above one divides the gain before comparing", () => {
  const result = sparksForCycle({
    characters: [char({ gain: 3_000_000, span: 3 })],
    companion: noCompanion,
  });
  assert.equal(result.breakdown.performance, 5);
});

test("alts and boosting: best character, ratio capped at 2x", () => {
  const result = sparksForCycle({
    characters: [
      char({ gain: 1_000_000 }),
      char({ gain: 100_000_000, average30: 1_000_000, streak: 21 }),
    ],
    companion: noCompanion,
  });
  assert.equal(result.characterIndex, 1);
  assert.equal(result.breakdown.performance, 10);
  assert.equal(result.breakdown.streak, 3);
  assert.equal(result.total, 23);
});

test("companion caps at 5 and the whole cycle at 30", () => {
  const result = sparksForCycle({
    characters: [char({ gain: 9e9, streak: 400 })],
    companion: { levelUps: 9, bosses: 9 },
  });
  assert.equal(result.breakdown.companion, 5);
  assert.equal(result.breakdown.streak, 5);
  assert.equal(result.total, 30);
});

test("an account with no characters earns presence nothing", () => {
  const result = sparksForCycle({ characters: [], companion: noCompanion });
  assert.equal(result.total, 0);
});

test("companion sparks need no gain: they still count", () => {
  const result = sparksForCycle({
    characters: [char({ gain: 0 })],
    companion: { levelUps: 2, bosses: 0 },
  });
  assert.equal(result.total, 2);
});

test("level curve matches the handoff milestones", () => {
  assert.equal(sparksForLevel(2), 24);
  assert.equal(sparksForLevel(5), 75);
  assert.equal(sparksForLevel(10), 200);
  assert.equal(sparksForLevel(30), 1200);
  assert.equal(sparksForLevel(60), 4200);
  assert.equal(levelFromSparks(0), 1);
  assert.equal(levelFromSparks(23), 1);
  assert.equal(levelFromSparks(24), 2);
  assert.equal(levelFromSparks(199), 9);
  assert.equal(levelFromSparks(200), 10);
  assert.equal(levelFromSparks(4200), 60);
});

test("sparksToNextLevel and progress", () => {
  assert.equal(sparksToNextLevel(0), 24);
  assert.equal(sparksToNextLevel(24), sparksForLevel(3) - 24);
  const progress = levelProgress(30);
  assert.equal(progress.level, 2);
  assert.equal(progress.into, 6);
  assert.ok(progress.ratio > 0 && progress.ratio < 1);
});

test("stages change at 10, 30 and 60, and a legendary gives aura", () => {
  assert.deepEqual(stageFor(9, false), { stage: "baby", aura: false });
  assert.deepEqual(stageFor(10, false), { stage: "young", aura: false });
  assert.deepEqual(stageFor(30, false), { stage: "adult", aura: false });
  assert.deepEqual(stageFor(60, false), { stage: "adult", aura: true });
  assert.deepEqual(stageFor(2, true), { stage: "baby", aura: true });
  assert.deepEqual(stageFor(1, false, false), { stage: "egg", aura: false });
});

test("mood precedence", () => {
  const base = {
    gain: 1,
    ratio: 1.5,
    bossDefeated: true,
    streak: 9,
    died: true,
    showDeathMood: true,
  };
  assert.equal(moodFor(base), "trofeu");
  assert.equal(moodFor({ ...base, bossDefeated: false }), "radiante");
  assert.equal(moodFor({ ...base, bossDefeated: false, ratio: 1 }), "chamas");
  assert.equal(
    moodFor({ ...base, bossDefeated: false, ratio: 1, streak: 2 }),
    "curativo",
  );
  assert.equal(
    moodFor({ ...base, bossDefeated: false, ratio: 1, streak: 2, died: false }),
    "normal",
  );
  assert.equal(
    moodFor({ ...base, bossDefeated: false, gain: 0, died: false }),
    "cochilando",
  );
});

test("death mood stays hidden unless the owner allows it", () => {
  assert.equal(
    moodFor({
      gain: 1,
      ratio: 1,
      bossDefeated: false,
      streak: 0,
      died: true,
      showDeathMood: false,
    }),
    "normal",
  );
});

test("crack level follows the verification flow", () => {
  assert.equal(crackLevel({ hasPendingVerification: false }), 0);
  assert.equal(crackLevel({ hasPendingVerification: true }), 1);
  assert.equal(
    crackLevel({ hasPendingVerification: true, codeCopied: true }),
    2,
  );
  assert.equal(
    crackLevel({
      hasPendingVerification: true,
      codeCopied: true,
      pasted: true,
    }),
    3,
  );
});

test("accessory material by tier", () => {
  assert.equal(accessoryMaterial("none"), null);
  assert.equal(accessoryMaterial("novato"), "wood");
  assert.equal(accessoryMaterial("lendario"), "crystal");
});

test("accessories: unlocked only, unique, at most two", () => {
  assert.deepEqual(
    sanitizeAccessories(["a", "b", "b", "c", "x"], ["a", "b", "c"]),
    ["a", "b"],
  );
});

test("petSprite picks strips and falls back to the idle of the same body", () => {
  assert.equal(
    petSprite({ species: "brie", stage: "egg", crack: 2 }).key,
    "egg_brie_2",
  );
  const hatch = petSprite({ species: "pipo", stage: "egg", action: "hatch" });
  assert.deepEqual([hatch.key, hatch.once], ["hatch_pipo", true]);
  assert.equal(
    petSprite({ species: "bo", stage: "adult", aura: true }).key,
    "idle_bo_3",
  );
  assert.equal(
    petSprite({ species: "brasa", stage: "young", mood: "trofeu" }).key,
    "mood_trofeu_brasa_1",
  );
  const missing = petSprite(
    { species: "brasa", stage: "young", mood: "trofeu" },
    (key) => key.startsWith("idle_"),
  );
  assert.deepEqual([missing.key, missing.once], ["idle_brasa_1", false]);
});

test("welcome back needs three closed cycles with zero sparks", () => {
  const zero = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ cycleDate: `d${i}`, sparks: 0 }));
  assert.equal(shouldWelcomeBack(zero(2)), false);
  assert.equal(shouldWelcomeBack(zero(3)), true);
  assert.equal(
    shouldWelcomeBack([...zero(3), { cycleDate: "x", sparks: 4 }]),
    false,
  );
});

test("characterCycleInput averages the 30 snapshots before the cycle", () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({
    dateKey: addDays("2026-01-01", i),
    xpGained: 1000,
    spanDays: 1,
    streak: i + 1,
  }));
  const cycle = rows[39];
  const input = characterCycleInput(rows, cycle.dateKey);
  assert.equal(input.snapshots, 30);
  assert.equal(input.average30, 1000);
  assert.equal(input.gain, 1000);
  assert.equal(input.streak, 40);
});

test("characterCycleInput normalises a span and handles a missing row", () => {
  const rows = [
    { dateKey: "2026-03-01", xpGained: 2000, spanDays: 2, streak: 1 },
    { dateKey: "2026-03-02", xpGained: 1000, spanDays: 1, streak: 2 },
  ];
  assert.equal(characterCycleInput(rows, "2026-03-03").average30, 1000);
  assert.equal(characterCycleInput(rows, "2026-03-03").gain, 0);
  assert.equal(characterCycleInput([], "2026-03-03").average30, null);
});

test("petSprite picks the strips for meals, walks and tray icons", () => {
  assert.equal(
    petSprite({ species: "pipo", stage: "young", action: "feed" }).key,
    "feed_pipo_1",
  );
  assert.equal(
    petSprite({ species: "bo", stage: "adult", aura: true, action: "walk" })
      .key,
    "walk_bo_3",
  );
  assert.equal(
    petSprite({ species: "brasa", stage: "baby", action: "tray" }).key,
    "tray_brasa_0_32",
  );
});
