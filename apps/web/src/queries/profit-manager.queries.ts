import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { track } from "@/lib/analytics";
import type { UnifiedProfitResult } from "@/services/profit/get-unified-profit";

export interface ProfitEntry {
  id: string;
  characterId: string;
  huntName: string;
  huntDate: string;
  huntDuration: number;
  xpGained: string | null;
  profit: string;
  /** Gold spent on Prey Wildcards. */
  preyCardsUsed: string;
  /** Gold spent on boosts. */
  boostsValue: string;
  /** Wildcards used; null on entries saved before counts were stored. */
  preyWildcards: number | null;
  /** Tibia Coins spent on boosts; null on entries saved before counts were stored. */
  boostTibiaCoins: number | null;
  /** Gold per Tibia Coin when saved, "0" when no price was needed. */
  tibiaCoinValue: string;
  netProfit: string;
  createdAt: string;
  updatedAt: string;
}

export const getProfitHistoryData = async (characterId: string) => {
  const data = await fetch(`/api/profit-manager/${characterId}`);

  if (!data.ok) {
    throw new Error("Failed to fetch user characters");
  }

  const profitData: ProfitEntry[] = await data.json();
  return profitData;
};

export const getUnifiedProfitData = async (
  characterId: string,
): Promise<UnifiedProfitResult> => {
  const data = await fetch(`/api/profit-manager/${characterId}?unified=true`);

  if (!data.ok) {
    throw new Error("Failed to fetch unified profit data");
  }

  return data.json();
};

export const getPublicCharacterProfitData = async (
  name: string,
): Promise<UnifiedProfitResult | { hidden: boolean } | null> => {
  const data = await fetch(`/api/character/${encodeURIComponent(name)}/profit`);

  if (!data.ok) {
    if (data.status === 404) return null;
    throw new Error("Failed to fetch character profit data");
  }

  return data.json();
};

interface AddProfitEntryParams {
  huntName: string;
  /** Calendar day of the hunt, `YYYY-MM-DD`. */
  huntDate: string;
  huntDuration: number;
  xpGained?: number;
  profit: string;
  /** Number of Prey Wildcards used. */
  preyCardsUsed: string;
  /** Number of Tibia Coins spent on boosts. */
  boostsValue: string;
  characterId: string;
}

export class ProfitEntryError extends Error {
  constructor(public readonly code: string) {
    super(`Failed to add new profit entry (${code})`);
    this.name = "ProfitEntryError";
  }
}

const addNewProfitEntry = async (profitEntry: AddProfitEntryParams) => {
  const response = await fetch(`/api/profit-manager`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...profitEntry,
      profit: parseInt(profitEntry.profit, 10) || 0,
      preyCardsUsed: parseInt(profitEntry.preyCardsUsed, 10) || 0,
      boostsValue: parseInt(profitEntry.boostsValue, 10) || 0,
    }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new ProfitEntryError(body?.code ?? "INTERNAL_ERROR");
  }

  const newProfitEntry = await response.json();
  return newProfitEntry;
};

const deleteProfitEntry = async (profitEntryId: string) => {
  const response = await fetch(`/api/profit-manager/${profitEntryId}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error("Failed to delete profit entry");
  }

  return { success: true };
};

export const useProfitHistory = (characterId: string) => {
  return useQuery<ProfitEntry[]>({
    queryKey: ["characterProfitHistory", characterId, "profitHistory"],
    queryFn: () => getProfitHistoryData(characterId),
    enabled: !!characterId,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

export const useUnifiedProfit = (characterId: string) => {
  return useQuery<UnifiedProfitResult>({
    queryKey: ["unifiedCharacterProfit", characterId],
    queryFn: () => getUnifiedProfitData(characterId),
    enabled: !!characterId,
    retry: 1,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
};

export const usePublicCharacterProfit = (name: string) => {
  return useQuery<UnifiedProfitResult | { hidden: boolean } | null>({
    queryKey: ["publicCharacterProfit", name.toLowerCase()],
    queryFn: () => getPublicCharacterProfitData(name),
    enabled: !!name,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });
};

export const useAddProfitEntry = () => {
  const t = useTranslations("Dashboard.ProfitManagerPage.errors");
  return useMutation({
    mutationKey: ["addProfitEntry"],
    mutationFn: (profitEntry: AddProfitEntryParams) =>
      addNewProfitEntry(profitEntry),
    retry: false,
    onSuccess: (_data, entry) =>
      track("profit_entry_added", {
        source: "site",
        has_xp: Boolean(entry.xpGained),
        has_duration: entry.huntDuration > 0,
        with_prey_or_boost:
          Number(entry.preyCardsUsed) > 0 || Number(entry.boostsValue) > 0,
      }),
    onError: (error) => {
      toast.error(
        error instanceof ProfitEntryError &&
          error.code === "TIBIA_COIN_PRICE_UNAVAILABLE"
          ? t("tcPriceUnavailable")
          : t("addFailed"),
      );
    },
  });
};

export const useDeleteProfitEntry = () => {
  const t = useTranslations("Dashboard.ProfitManagerPage.errors");
  return useMutation({
    mutationKey: ["deleteProfitEntry"],
    mutationFn: (profitEntryId: string) => deleteProfitEntry(profitEntryId),
    retry: false,
    onError: () => {
      toast.error(t("deleteFailed"));
    },
  });
};
