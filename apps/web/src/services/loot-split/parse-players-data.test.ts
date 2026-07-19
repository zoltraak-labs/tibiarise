import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseSessionData } from "./parse-players-data";

const validSession = `Session data: From 2026-07-18, 10:00:00 to 2026-07-18, 11:00:00
Session: 01:00h
Loot Type: Leader
Loot: 1,500
Supplies: 500
Balance: 1,000
Alice (Leader)
Loot: 1,000
Supplies: 300
Balance: 700
Damage: 12,345
Healing: 6,789
Bob
Loot: 500
Supplies: 200
Balance: 300
Damage: 4,000
Healing: 2,000`;

describe("parseSessionData", () => {
  it("parses a complete session with exact header and player values", () => {
    assert.deepEqual(parseSessionData(validSession), {
      dateFrom: "2026-07-18, 10:00:00",
      dateTo: "2026-07-18, 11:00:00",
      duration: "01:00h",
      lootType: "Leader",
      totalLoot: 1500,
      totalSupplies: 500,
      totalBalance: 1000,
      players: [
        {
          name: "Alice",
          loot: 1000,
          supplies: 300,
          balance: 700,
          damage: 12345,
          healing: 6789,
          enabled: true,
        },
        {
          name: "Bob",
          loot: 500,
          supplies: 200,
          balance: 300,
          damage: 4000,
          healing: 2000,
          enabled: true,
        },
      ],
    });
  });

  it("preserves a valid session when unrelated blank lines are present", () => {
    const withBlankLines = validSession.replace(
      "Alice (Leader)",
      "\nAlice (Leader)\n",
    );

    assert.deepEqual(
      parseSessionData(withBlankLines),
      parseSessionData(validSession),
    );
  });

  it("rejects a truncated player block without throwing", () => {
    const truncated = validSession.split("\n").slice(0, -1).join("\n");
    assert.equal(parseSessionData(truncated), "Invalid session data");
  });

  it("rejects a player field with the wrong label", () => {
    assert.equal(
      parseSessionData(validSession.replace("Damage: 12,345", "Hit: 12,345")),
      "Invalid session data",
    );
  });

  it("rejects an invalid numeric player value", () => {
    assert.equal(
      parseSessionData(
        validSession.replace("Healing: 6,789", "Healing: unknown"),
      ),
      "Invalid session data",
    );
  });

  it("rejects an unexpected nonblank line inside a player block", () => {
    assert.equal(
      parseSessionData(
        validSession.replace("Supplies: 300", "note\nSupplies: 300"),
      ),
      "Invalid session data",
    );
  });
});
