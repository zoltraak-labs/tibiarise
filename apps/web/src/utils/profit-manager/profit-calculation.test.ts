import assert from "node:assert/strict";
import test from "node:test";
import {
  createProfitSchema,
  huntDateSchema,
  ProfitCostTooLargeError,
  profitEntryAmounts,
  updateProfitSchema,
} from "./profit-calculation";

test("stores counts and gold costs and subtracts them from the balance", () => {
  const amounts = profitEntryAmounts({
    profit: 1_000_000,
    preyWildcards: 2,
    boostTibiaCoins: 5,
    tibiaCoinPrice: BigInt(40_000),
  });
  assert.equal(amounts.preyWildcards, 2);
  assert.equal(amounts.boostTibiaCoins, 5);
  assert.equal(amounts.preyCardsUsed, 800_000);
  assert.equal(amounts.boostsValue, 200_000);
  assert.equal(amounts.netProfit, BigInt(0));
});

test("rejects costs that do not fit the Int columns", () => {
  assert.throws(
    () =>
      profitEntryAmounts({
        profit: 0,
        preyWildcards: 1_000,
        boostTibiaCoins: 0,
        tibiaCoinPrice: BigInt(1_000_000),
      }),
    ProfitCostTooLargeError,
  );
});

test("rejects fractional and non-numeric amounts", () => {
  const base = {
    huntName: "Ingol",
    huntDate: "2026-07-16",
    profit: 10,
    preyCardsUsed: 0,
    boostsValue: 0,
    characterId: "char-1",
  };
  assert.equal(createProfitSchema.safeParse(base).success, true);
  assert.equal(
    createProfitSchema.safeParse({ ...base, profit: 1.5 }).success,
    false,
  );
  assert.equal(
    createProfitSchema.safeParse({ ...base, profit: Number.NaN }).success,
    false,
  );
  assert.equal(updateProfitSchema.safeParse({ netProfit: 1 }).success, false);
  assert.equal(updateProfitSchema.safeParse({ profit: 0 }).success, true);
});

test("stores a calendar hunt date at noon UTC", () => {
  assert.equal(
    huntDateSchema.parse("2026-07-16").toISOString(),
    "2026-07-16T12:00:00.000Z",
  );
  assert.equal(huntDateSchema.safeParse("not a date").success, false);
});
