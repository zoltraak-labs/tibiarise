"use client";

import { UnifiedProfitTimeline } from "@/components/profit-timeline/unified-profit-timeline";
import { useGetCharacterData } from "@/queries/character-data.queries";
import { usePublicCharacterProfit } from "@/queries/profit-manager.queries";
import type { UnifiedProfitResult } from "@/services/profit/get-unified-profit";

export function CharacterProfitSection() {
  const { data: charData } = useGetCharacterData();
  const characterName = charData?.character?.name;

  const { data, isLoading } = usePublicCharacterProfit(characterName || "");

  if (isLoading) return null;
  if (!data || ("hidden" in data && data.hidden)) return null;

  const profitResult = data as UnifiedProfitResult;
  if (!profitResult.entries || profitResult.entries.length === 0) {
    return null;
  }

  return (
    <div data-reveal="" className="w-full">
      <UnifiedProfitTimeline data={profitResult} isPublicProfile={true} />
    </div>
  );
}
