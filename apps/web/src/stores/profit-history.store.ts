import { atom } from "jotai";
import type { ProfitEntry } from "@/queries/profit-manager.queries";

export const profitHistoryStore = atom<{
  history: ProfitEntry[];
}>({
  history: [],
});
