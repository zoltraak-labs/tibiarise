export interface HuntSessionBalance {
  loot: bigint;
  supplies: bigint;
  balance: bigint;
}

export interface PartyDropValue {
  value: bigint;
  quantity: number;
  currency: "GOLD" | "TIBIA_COIN";
}

export function calculatePartyBalance(
  sessions: HuntSessionBalance[],
  drops: PartyDropValue[],
) {
  const sessionTotals = sessions.reduce(
    (total, session) => ({
      loot: total.loot + session.loot,
      supplies: total.supplies + session.supplies,
      balance: total.balance + session.balance,
    }),
    { loot: BigInt(0), supplies: BigInt(0), balance: BigInt(0) },
  );

  const dropTotals = drops.reduce(
    (total, drop) => {
      const amount = drop.value * BigInt(drop.quantity);
      if (drop.currency === "TIBIA_COIN") total.tibiaCoins += amount;
      else total.gold += amount;
      return total;
    },
    { gold: BigInt(0), tibiaCoins: BigInt(0) },
  );

  return {
    totalLoot: sessionTotals.loot,
    totalSupplies: sessionTotals.supplies,
    netBalance: sessionTotals.balance,
    totalDropsValue: dropTotals.gold,
    totalDropsValueTc: dropTotals.tibiaCoins,
    sessionCount: sessions.length,
    dropCount: drops.length,
  };
}
