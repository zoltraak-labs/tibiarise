import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

export interface ProfitEntry {
  id: string;
  characterId: string;
  huntName: string;
  huntDate: string;
  huntDuration: number;
  xpGained: string | null;
  profit: string;
  preyCardsUsed: string;
  boostsValue: string;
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

interface AddProfitEntryParams {
  huntName: string;
  huntDate: string;
  huntDuration: number;
  xpGained?: number;
  profit: string;
  preyCardsUsed: string;
  boostsValue: string;
  world: string;
  characterId: string;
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
    throw new Error("Failed to add new profit entry");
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

export const useAddProfitEntry = () => {
  const t = useTranslations("Dashboard.ProfitManagerPage.errors");
  return useMutation({
    mutationKey: ["addProfitEntry"],
    mutationFn: (profitEntry: AddProfitEntryParams) =>
      addNewProfitEntry(profitEntry),
    retry: false,
    onError: () => {
      toast.error(t("addFailed"));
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
