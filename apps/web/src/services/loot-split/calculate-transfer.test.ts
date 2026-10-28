import assert from "node:assert/strict";
import test from "node:test";
import { calculateTransfers } from "./calculate-transfer";
import type { PlayerData } from "./parse-players-data";

const player = (name: string, balance: number): PlayerData =>
  ({ name, balance, enabled: true }) as PlayerData;

test("shares add up to the party balance without inventing gold", () => {
  const players = [player("A", 14_000_000), player("B", 0), player("C", 0)];
  const { profitEach, transfers } = calculateTransfers(players);
  const paid = transfers.reduce((sum, t) => sum + t.amount, 0);

  assert.equal(profitEach, 4_666_666);
  // Every gold moved out of the creditor is received by someone else.
  assert.equal(paid, 14_000_000 - 4_666_666 - 1);
});

test("an even split produces no transfers", () => {
  const { transfers, profitEach } = calculateTransfers([
    player("A", 300),
    player("B", 300),
  ]);
  assert.equal(profitEach, 300);
  assert.deepEqual(transfers, []);
});
