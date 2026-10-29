import assert from "node:assert/strict";
import test from "node:test";
import {
  extractSessionData,
  extractXpGain,
  parseGroupedInteger,
} from "./hunt-analyser.js";

const solo = `Session data: From 2026-07-16, 01:30:00 to 2026-07-16, 02:30:00
Session: 01:00h
Raw XP Gain: 1,000,000
XP Gain: 1,500,000
Loot: 500,000
Supplies: 200,000
Balance: 300,000`;

const party = `Session data: From 2026-07-16, 10:00:00 to 2026-07-16, 11:30:00
Session: 01:30h
Loot Type: Leader
Loot: 1,000,000
Supplies: 400,001
Balance: 599,999
D'Artagnan-Knight (Leader)
	Loot: 600,000
	Supplies: 200,000
	Balance: 400,000
	Damage: 1
	Healing: 1
Ãlvaro Sá
	Loot: 400,000
	Supplies: 200,001
	Balance: 199,999
	Damage: 1
	Healing: 1`;

test("keeps the log date as a calendar day", () => {
  assert.equal(extractSessionData(solo)?.date, "2026-07-16");
});

test("treats names with apostrophes, hyphens and accents as a party log", () => {
  const result = extractSessionData(party);
  assert.equal(result?.duration, 90);
  // 599,999 split between two players, rounded to whole gold.
  assert.equal(result?.grossProfit, "300000");
  assert.equal(result?.party, true);
});

test("reads a solo log without dividing the balance", () => {
  const result = extractSessionData(solo);
  assert.equal(result?.grossProfit, "300000");
  assert.equal(result?.duration, 60);
  assert.equal(result?.party, false);
});

test("reads both comma and dot thousand separators", () => {
  assert.equal(parseGroupedInteger("1,234,567"), 1234567);
  assert.equal(parseGroupedInteger("1.234.567"), 1234567);
  assert.equal(parseGroupedInteger("-1.234"), -1234);
  assert.equal(parseGroupedInteger("1234"), 1234);
  assert.equal(parseGroupedInteger("1.2"), null);
  assert.equal(parseGroupedInteger("1,234.567"), null);
  assert.equal(
    extractSessionData(solo.replace("Balance: 300,000", "Balance: 1.234"))
      ?.grossProfit,
    "1234",
  );
});

test("reads XP Gain, never Raw XP Gain", () => {
  assert.equal(extractXpGain(solo), 1_500_000);
  assert.equal(extractSessionData(solo)?.xpGained, 1_500_000);
  assert.equal(extractXpGain("Raw XP Gain: 9,999"), null);
});

test("a log without XP Gain has null XP", () => {
  const log = solo.replace(/Raw XP Gain: .*\nXP Gain: .*\n/, "");
  assert.equal(extractSessionData(log)?.xpGained, null);
});
