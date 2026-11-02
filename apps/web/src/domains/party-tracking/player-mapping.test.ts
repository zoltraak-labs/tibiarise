import assert from "node:assert/strict";
import test from "node:test";
import { calculateTransfers } from "@/services/loot-split/calculate-transfer";
import type { PlayerData } from "@/services/loot-split/parse-players-data";
import {
  applyPartyPlayerMappings,
  calculateSessionSplitState,
  findUnrecognizedPlayerNames,
  getPlayerMappingOptions,
  prepareMappedHuntSessions,
  UNASSIGNED_PLAYER_MAPPING,
  validatePartyPlayerMappings,
} from "./player-mapping";

const player = (name: string, balance: number): PlayerData => ({
  name,
  loot: balance + 100,
  supplies: 100,
  balance,
  damage: balance * 2,
  healing: balance * 3,
  enabled: true,
});

const members = ["Gui", "Olifans", "Cast Quarentena", "Teus"];

const rawSession = `Session data: From 2026-07-16, 10:00:00 to 2026-07-16, 11:00:00
Session: 01:00h
Loot Type: Leader
Loot: 1,000
Supplies: 300
Balance: 700
Gui
Loot: 400
Supplies: 100
Balance: 300
Damage: 600
Healing: 100
Boleight
Loot: 600
Supplies: 200
Balance: 400
Damage: 800
Healing: 200`;

test("finds only split characters that are not party members", () => {
  assert.deepEqual(
    findUnrecognizedPlayerNames(
      [player("gui", 10), player("Olifans", 20), player("Boleight", 30)],
      members,
    ),
    ["Boleight"],
  );
});

test("offers Guest and every current party member as mapping choices", () => {
  assert.deepEqual(getPlayerMappingOptions(members, "Guest (no assignment)"), [
    { value: UNASSIGNED_PLAYER_MAPPING, label: "Guest (no assignment)" },
    { value: "Gui", label: "Gui" },
    { value: "Olifans", label: "Olifans" },
    { value: "Cast Quarentena", label: "Cast Quarentena" },
    { value: "Teus", label: "Teus" },
  ]);
});

test("merges every tracked value when a guest maps to a member already in the split", () => {
  const mapped = applyPartyPlayerMappings(
    [
      player("Gui", 100),
      player("Olifans", 200),
      player("Cast Quarentena", 300),
      player("Teus", 400),
      player("Boleight", 500),
    ],
    { Boleight: "Cast Quarentena" },
  );

  assert.equal(mapped.length, 4);
  assert.deepEqual(
    mapped.find((entry) => entry.name === "Cast Quarentena"),
    {
      name: "Cast Quarentena",
      loot: 1000,
      supplies: 200,
      balance: 800,
      damage: 1600,
      healing: 2400,
      enabled: true,
    },
  );
});

test("replaces a guest with a mapped member that was absent from the split", () => {
  const mapped = applyPartyPlayerMappings(
    [
      player("Gui", 100),
      player("Olifans", 200),
      player("Teus", 300),
      player("Boleight", 400),
    ],
    { Boleight: "Cast Quarentena" },
  );

  assert.deepEqual(
    mapped.map((entry) => entry.name),
    ["Gui", "Olifans", "Teus", "Cast Quarentena"],
  );
  assert.equal(mapped.at(-1)?.balance, 400);
});

test("keeps an unmapped guest as a separate split participant", () => {
  const players = [
    player("Gui", 100),
    player("Olifans", 200),
    player("Cast Quarentena", 300),
    player("Teus", 400),
    player("Boleight", 500),
  ];
  const mapped = applyPartyPlayerMappings(players, undefined);

  assert.equal(mapped.length, 5);
  assert.equal(calculateTransfers(mapped).profitEach, 300);
});

test("validates mapping sources and destinations against split and party", () => {
  const players = [player("Gui", 100), player("Boleight", 200)];

  assert.deepEqual(
    validatePartyPlayerMappings(players, members, {
      boleight: "cast quarentena",
    }),
    { Boleight: "Cast Quarentena" },
  );
  assert.throws(
    () => validatePartyPlayerMappings(players, members, { Gui: "Teus" }),
    /Invalid player mapping source/,
  );
  assert.throws(
    () =>
      validatePartyPlayerMappings(players, members, { Boleight: "Outsider" }),
    /Invalid player mapping destination/,
  );
});

test("accumulates multiple guests mapped to the same party member", () => {
  const mapped = applyPartyPlayerMappings(
    [player("Boleight", 200), player("Guest Two", 300)],
    { Boleight: "Teus", "Guest Two": "Teus" },
  );

  assert.deepEqual(mapped, [
    {
      name: "Teus",
      loot: 700,
      supplies: 200,
      balance: 500,
      damage: 1000,
      healing: 1500,
      enabled: true,
    },
  ]);
});

test("uses the same persisted mapping for aggregate and session history", () => {
  const prepared = prepareMappedHuntSessions([
    {
      id: "session-1",
      rawSessionData: rawSession,
      playerMappings: { Boleight: "Gui" },
    },
  ]);

  assert.equal(prepared.sessions[0].players.length, 1);
  assert.equal(prepared.sessions[0].players[0].name, "Gui");
  assert.equal(prepared.sessions[0].players[0].balance, 700);
  assert.deepEqual(prepared.aggregatePlayers, prepared.sessions[0].players);

  const removed = calculateSessionSplitState(
    prepared.sessions[0].players,
    ["Gui"],
    {},
  );
  const restored = calculateSessionSplitState(
    prepared.sessions[0].players,
    [],
    {},
  );
  assert.equal(removed.activePlayers.length, 0);
  assert.equal(removed.removedPlayers[0].name, "Gui");
  assert.equal(restored.activePlayers[0].balance, 700);
  assert.deepEqual(restored.removedPlayers, []);
});

test("folds a log written under a former name into the renamed member", () => {
  const roster = [
    { characterId: "char-gui", name: "Gui Renamed", formerNames: ["Gui"] },
    { characterId: "char-teus", name: "Teus", formerNames: [] },
  ];
  const prepared = prepareMappedHuntSessions(
    [
      { rawSessionData: rawSession, playerMappings: null },
      {
        rawSessionData: rawSession.replace(/^Gui$/m, "Gui Renamed"),
        playerMappings: null,
      },
    ],
    roster,
  );

  assert.equal(prepared.sessions[0].players[0].name, "Gui Renamed");
  const gui = prepared.aggregatePlayers.find(
    (entry) => entry.name === "Gui Renamed",
  );
  assert.equal(gui?.balance, 600);
  assert.equal(
    findUnrecognizedPlayerNames([player("Gui", 1)], roster).length,
    0,
  );
});

test("resolves id-based and legacy name mappings to the current name", () => {
  const roster = [
    { characterId: "char-teus", name: "Teus Novo", formerNames: ["Teus"] },
  ];
  const byId = prepareMappedHuntSessions(
    [
      {
        rawSessionData: rawSession,
        playerMappings: {
          Boleight: { characterId: "char-teus", name: "Teus" },
        },
      },
    ],
    roster,
  );
  const byLegacyName = prepareMappedHuntSessions(
    [{ rawSessionData: rawSession, playerMappings: { Boleight: "Teus" } }],
    roster,
  );
  const withoutRoster = prepareMappedHuntSessions([
    {
      rawSessionData: rawSession,
      playerMappings: { Boleight: { characterId: "char-teus", name: "Teus" } },
    },
  ]);

  for (const prepared of [byId, byLegacyName]) {
    assert.deepEqual(
      prepared.sessions[0].players.map((entry) => entry.name),
      ["Gui", "Teus Novo"],
    );
  }
  assert.deepEqual(
    withoutRoster.sessions[0].players.map((entry) => entry.name),
    ["Gui", "Teus"],
  );
});

test("validates destinations by character id and offers ids as options", () => {
  const roster = [{ characterId: "char-teus", name: "Teus" }];
  assert.deepEqual(
    validatePartyPlayerMappings([player("Boleight", 1)], roster, {
      Boleight: "char-teus",
    }),
    { Boleight: { characterId: "char-teus", name: "Teus" } },
  );
  assert.deepEqual(getPlayerMappingOptions(roster, "Guest"), [
    { value: UNASSIGNED_PLAYER_MAPPING, label: "Guest" },
    { value: "char-teus", label: "Teus" },
  ]);
});

test("inherits player mappings across sessions within the same party", () => {
  const prepared = prepareMappedHuntSessions([
    {
      id: "session-1",
      rawSessionData: rawSession,
      playerMappings: { Boleight: "Gui" },
    },
    {
      id: "session-2",
      rawSessionData: rawSession,
      playerMappings: null,
    },
  ]);

  assert.equal(prepared.sessions[0].players[0].name, "Gui");
  assert.equal(prepared.sessions[1].players[0].name, "Gui");
  assert.equal(prepared.aggregatePlayers.length, 1);
  assert.equal(prepared.aggregatePlayers[0].name, "Gui");
  assert.equal(prepared.aggregatePlayers[0].balance, 1400);
});

test("applies partyPlayerMappings across all sessions and ignores unrecognized", () => {
  const prepared = prepareMappedHuntSessions(
    [
      {
        id: "session-1",
        rawSessionData: rawSession,
        playerMappings: null,
      },
    ],
    members,
    { Boleight: "Olifans" },
  );

  assert.equal(
    prepared.sessions[0].players.find((p) => p.name === "Olifans")?.balance,
    400,
  );
  assert.deepEqual(
    findUnrecognizedPlayerNames([player("Boleight", 1)], members, {
      Boleight: "Olifans",
    }),
    [],
  );
});
