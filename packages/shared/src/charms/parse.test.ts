import assert from "node:assert";
import { test } from "node:test";
import { parseHp, parseHuntLog, parseModPercent } from "./parse.js";

test("parseHp parses numeric strings and handles invalid formats", () => {
  assert.strictEqual(parseHp("12,500"), 12500);
  assert.strictEqual(parseHp("500"), 500);
  assert.strictEqual(parseHp(""), 0);
  assert.strictEqual(parseHp(undefined), 0);
  assert.strictEqual(parseHp("abc"), 0);
});

test("parseModPercent parses percentages and handles invalid or empty formats", () => {
  assert.strictEqual(parseModPercent("110%"), 1.1);
  assert.strictEqual(parseModPercent("0%"), 0.0);
  assert.strictEqual(parseModPercent("100%"), 1.0);
  assert.strictEqual(parseModPercent("?"), 1.0);
  assert.strictEqual(parseModPercent(""), 1.0);
  assert.strictEqual(parseModPercent(undefined), 1.0);
  assert.strictEqual(parseModPercent("abc"), 1.0);
});

test("parseHuntLog extracts killed monsters and filters out session lines", () => {
  const logText = `
Session data:
  Killed Monsters:
    10x darklight striker
    5x darklight emissary
    10x darklight striker
    1x session boss
  Looted Items:
    5x gold coin
  `;

  const parsed = parseHuntLog(logText);

  assert.strictEqual(parsed.length, 2);

  const striker = parsed.find((p) => p.name === "darklight striker");
  assert.ok(striker);
  assert.strictEqual(striker.count, 20); // Summed duplicates: 10 + 10

  const emissary = parsed.find((p) => p.name === "darklight emissary");
  assert.ok(emissary);
  assert.strictEqual(emissary.count, 5);

  const sessionBoss = parsed.find((p) => p.name.includes("session"));
  assert.strictEqual(sessionBoss, undefined); // Excluded
});

test("parseHuntLog returns empty array on invalid log", () => {
  const parsed = parseHuntLog("Invalid hunt log text");
  assert.strictEqual(parsed.length, 0);
});
