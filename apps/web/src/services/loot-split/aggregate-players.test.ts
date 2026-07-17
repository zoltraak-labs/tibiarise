import assert from "node:assert/strict";
import test from "node:test";
import {
  applyPlayerMappings,
  getAvailableMappingDestinations,
  isMappingDestination,
} from "./aggregate-players";
import { calculateTransfers } from "./calculate-transfer";
import type { PlayerData } from "./parse-players-data";

const player = (name: string, balance: number): PlayerData => ({
  name,
  loot: balance + 100,
  supplies: 100,
  balance,
  damage: balance * 2,
  healing: balance * 3,
  enabled: true,
});

test("keeps every character as a separate participant without mappings", () => {
  const players = [
    player("Olifans", 100),
    player("Cast", 200),
    player("Caddett", 300),
  ];

  const aggregated = applyPlayerMappings(players, undefined);

  assert.deepEqual(aggregated, players);
  assert.equal(calculateTransfers(aggregated).profitEach, 200);
});

test("combines all analyzer values into the mapped character", () => {
  const aggregated = applyPlayerMappings(
    [player("Cast", 200), player("Caddett", 300)],
    { Caddett: "Cast" },
  );

  assert.deepEqual(aggregated, [
    {
      name: "Cast",
      loot: 700,
      supplies: 200,
      balance: 500,
      damage: 1000,
      healing: 1500,
      enabled: true,
    },
  ]);
});

test("turns six characters into four participant shares with two mappings", () => {
  const aggregated = applyPlayerMappings(
    [
      player("Olifans", 100),
      player("Olifans Alt", 200),
      player("Cast", 300),
      player("Caddett", 400),
      player("Acidd", 500),
      player("Fourth Person", 600),
    ],
    { "Olifans Alt": "Olifans", Caddett: "Cast" },
  );

  assert.deepEqual(
    aggregated.map((entry) => entry.name),
    ["Olifans", "Cast", "Acidd", "Fourth Person"],
  );
  assert.equal(aggregated.length, 4);
  assert.equal(calculateTransfers(aggregated).profitEach, 525);
});

test("keeps mapping destinations as roots and excludes chains and self-mapping", () => {
  const players = [
    player("Olifans", 100),
    player("Cast", 200),
    player("Caddett", 300),
    player("Acidd", 400),
  ];
  const mappings = { Caddett: "Cast" };

  assert.equal(isMappingDestination("cast", mappings), true);
  assert.deepEqual(
    getAvailableMappingDestinations(players, mappings, "Olifans").map(
      (entry) => entry.name,
    ),
    ["Cast", "Acidd"],
  );
});
