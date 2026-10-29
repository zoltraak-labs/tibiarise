import assert from "node:assert";
import { test } from "node:test";
import { parseSessionData } from "./parse-session-data.js";

const partySession = `Session data: From 2026-10-28, 19:58:02 to 2026-10-28, 21:40:11
Session: 01:42h
Loot Type: Market
Loot: 4,218,300
Supplies: 1,902,110
Balance: 2,316,190
Gui (Leader)
	Loot: 2,000,000
	Supplies: 900,000
	Balance: 1,100,000
	Damage: 12,345,678
	Healing: 1,234,567
Olifans
	Loot: 2,218,300
	Supplies: 1,002,110
	Balance: -1,216,190
	Damage: 9,876,543
	Healing: 765,432`;

test("parses a party session with its totals and players", () => {
  const result = parseSessionData(partySession);
  assert.notStrictEqual(typeof result, "string");
  if (typeof result === "string") return;
  assert.strictEqual(result.dateFrom, "2026-10-28, 19:58:02");
  assert.strictEqual(result.dateTo, "2026-10-28, 21:40:11");
  assert.strictEqual(result.duration, "01:42h");
  assert.strictEqual(result.lootType, "Market");
  assert.strictEqual(result.totalLoot, 4218300);
  assert.strictEqual(result.totalSupplies, 1902110);
  assert.strictEqual(result.totalBalance, 2316190);
  assert.deepStrictEqual(
    result.players.map((p) => p.name),
    ["Gui", "Olifans"],
  );
});

test("strips the leader marker and reads negative balances", () => {
  const result = parseSessionData(partySession);
  if (typeof result === "string") return assert.fail(result);
  assert.strictEqual(result.players[0].name, "Gui");
  assert.strictEqual(result.players[1].balance, -1216190);
  assert.strictEqual(result.players[1].damage, 9876543);
});

test("rejects text with fewer than six lines", () => {
  assert.strictEqual(
    parseSessionData("Session data: From a to b\nSession: 01:00h"),
    "Invalid session data",
  );
});

test("rejects text that does not start with Session data", () => {
  const text = partySession.replace("Session data:", "Hunt data:");
  assert.strictEqual(parseSessionData(text), "Invalid session data");
});

test("ignores blank lines and surrounding whitespace", () => {
  const result = parseSessionData(
    `\n\n  ${partySession.replace(/\n/g, "\n\n")}  \n`,
  );
  if (typeof result === "string") return assert.fail(result);
  assert.strictEqual(result.players.length, 2);
});
