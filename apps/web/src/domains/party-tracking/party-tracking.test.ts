import assert from "node:assert/strict";
import test from "node:test";
import { calculatePartyBalance } from "./index";

test("calculatePartyBalance separates gold and Tibia Coin drops", () => {
  assert.deepEqual(
    calculatePartyBalance(
      [{ loot: BigInt(1000), supplies: BigInt(400), balance: BigInt(600) }],
      [
        { value: BigInt(50), quantity: 2, currency: "GOLD" },
        { value: BigInt(3), quantity: 4, currency: "TIBIA_COIN" },
      ],
    ),
    {
      totalLoot: BigInt(1000),
      totalSupplies: BigInt(400),
      netBalance: BigInt(600),
      totalDropsValue: BigInt(100),
      totalDropsValueTc: BigInt(12),
      sessionCount: 1,
      dropCount: 2,
    },
  );
});
