import { atom } from "jotai";
import type { UnifiedProfitEntry } from "@/domains/profit/unified-profit";
import type { ProfitEntry } from "@/queries/profit-manager.queries";

export type ProfitItem = (UnifiedProfitEntry | ProfitEntry) & {
  netProfit: number | string;
  huntDuration?: number | null;
  huntName?: string;
};

export const profitHistoryStore = atom<{
  history: ProfitItem[];
}>({
  history: [],
});
