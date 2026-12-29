import assert from "node:assert/strict";
import test from "node:test";
import {
  bossChips,
  parseBossPresets,
  SUGGESTED_BOSSES,
  withBossPreset,
} from "./presets";

const preset = (bossName: string, intervalSeconds = 30) => ({
  bossName,
  mechanics: [{ name: "Wave", intervalSeconds, voiceAlert: "Wave!" }],
});

test("saving a boss again replaces its timings and moves it to the front", () => {
  const saved = withBossPreset(
    [preset("Drume"), preset("ferumbras", 30)],
    preset("Ferumbras", 45),
  );
  assert.deepEqual(
    saved.map((item) => [item.bossName, item.mechanics[0].intervalSeconds]),
    [
      ["Ferumbras", 45],
      ["Drume", 30],
    ],
  );
});

test("saved bosses lead the chips and are not suggested twice", () => {
  const chips = bossChips([preset("ferumbras")]);
  assert.equal(chips.length, SUGGESTED_BOSSES.length);
  assert.equal(chips[0].name, "ferumbras");
  assert.ok(chips[0].preset);
  assert.ok(chips.slice(1).every((chip) => chip.preset === null));
});

test("unreadable storage never breaks the form", () => {
  assert.deepEqual(parseBossPresets(null), []);
  assert.deepEqual(parseBossPresets("{nope"), []);
  assert.deepEqual(
    parseBossPresets(JSON.stringify([{ bossName: "" }, preset("Drume")])),
    [preset("Drume")],
  );
});
