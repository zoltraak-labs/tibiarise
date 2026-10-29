import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractSessionData, extractXpGain } from "./hunt-analyser";

const BASE = `Session data: From 2026-10-20, 20:00:00 to 2026-10-20, 22:30:00
Session: 02:30h
Raw XP Gain: 1,000,000
XP Gain: 1,250,500
Loot: 500,000
Supplies: 200,000
Balance: 300,000`;

describe("hunt analyser parser", () => {
  it("reads XP Gain and ignores Raw XP Gain", () => {
    assert.equal(extractXpGain(BASE), 1_250_500);
    assert.equal(extractSessionData(BASE)?.xpGained, 1_250_500);
    assert.equal(extractSessionData(BASE)?.duration, 150);
  });

  it("returns null XP when the log has no XP Gain", () => {
    const log = BASE.replace(/Raw XP Gain: .*\nXP Gain: .*\n/, "");
    assert.equal(extractXpGain(log), null);
    assert.equal(extractSessionData(log)?.xpGained, null);
  });

  it("does not take a Raw XP Gain line as XP Gain", () => {
    assert.equal(extractXpGain("Raw XP Gain: 9,999"), null);
  });
});
