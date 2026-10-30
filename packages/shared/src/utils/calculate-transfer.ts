import type { PlayerData } from "./parse-session-data";

export type Transfer = {
  from: string;
  to: string;
  amount: number;
};

export type CalculatorTransfer = {
  transfers: Transfer[];
  profitEach: number;
};

export function calculateTransfers(players: PlayerData[]): CalculatorTransfer {
  const playersToProcess = players.filter((p) => p.enabled);

  // Guard against empty array to prevent division by zero
  if (playersToProcess.length === 0) {
    return { transfers: [], profitEach: 0 };
  }

  const totalProfit = playersToProcess.reduce(
    (sum, player) => sum + player.balance,
    0,
  );

  // Whole gold only: the base share is rounded down and the remainder goes
  // one gold at a time to the first players, so the shares add up exactly to
  // the party balance (rounding each share up made 14,000,000 read as 14,000,001).
  const count = playersToProcess.length;
  const profitEach = Math.floor(totalProfit / count);
  const remainder = totalProfit - profitEach * count;

  const creditors: { name: string; amount: number }[] = [];
  const debtors: { name: string; amount: number }[] = [];

  playersToProcess.forEach((player, index) => {
    const share = profitEach + (index < remainder ? 1 : 0);
    const diff = player.balance - share;
    if (diff > 0) {
      creditors.push({ name: player.name, amount: diff });
    } else if (diff < 0) {
      debtors.push({ name: player.name, amount: -diff });
    }
  });

  const transfers: Transfer[] = [];

  while (creditors.length && debtors.length) {
    const creditor = creditors[0];
    const debtor = debtors[0];

    const transferAmount = Math.min(creditor.amount, debtor.amount);
    transfers.push({
      from: creditor.name,
      to: debtor.name,
      amount: transferAmount,
    });

    creditor.amount -= transferAmount;
    debtor.amount -= transferAmount;

    if (creditor.amount === 0) creditors.shift();
    if (debtor.amount === 0) debtors.shift();
  }

  return { transfers, profitEach };
}

/** The in-game chat command that pays `transfer.to` their share. */
export function transferCommand(transfer: Transfer): string {
  return `transfer ${transfer.amount} to ${transfer.to}`;
}
