export function serializeProfitEntry(entry: {
  id: string;
  profit: bigint;
  tibiaCoinValue: bigint;
  netProfit: bigint;
  xpGained?: bigint | null;
  [key: string]: unknown;
}) {
  return {
    ...entry,
    profit: entry.profit.toString(),
    tibiaCoinValue: entry.tibiaCoinValue.toString(),
    netProfit: entry.netProfit.toString(),
    xpGained: entry.xpGained?.toString() ?? null,
  };
}
