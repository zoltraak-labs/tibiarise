import assert from "node:assert/strict";
import test from "node:test";
import { calculateTransfers } from "@/services/loot-split/calculate-transfer";
import type { PlayerData } from "@/services/loot-split/parse-players-data";
import {
  applyPartyPlayerMappings,
  findUnrecognizedPlayerNames,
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

test("finds only split characters that are not party members", () => {
  assert.deepEqual(
    findUnrecognizedPlayerNames(
      [player("gui", 10), player("Olifans", 20), player("Boleight", 30)],
      members,
    ),
    ["Boleight"],
  );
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
