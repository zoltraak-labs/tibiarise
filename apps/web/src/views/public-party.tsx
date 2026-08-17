"use client";

import { useQuery } from "@tanstack/react-query";
import { PublicPartyBossView } from "@/components/public-party/boss-view";
import { PublicPartyXpView } from "@/components/public-party/xp-view";
import type { PublicPartyData } from "@/services/party/get-public-party";
import type { WorldPartyRankEntry } from "@/services/party/get-world-party-ranking";

export const PublicPartyView = ({
  slug,
  initialData,
  worldRanking,
}: {
  slug: string;
  initialData: PublicPartyData;
  worldRanking: WorldPartyRankEntry[];
}) => {
  const { data = initialData } = useQuery<PublicPartyData>({
    queryKey: ["publicParty", slug],
    queryFn: async () => {
      const res = await fetch(`/api/party/${encodeURIComponent(slug)}`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
    enabled: !!slug,
    initialData,
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  if (data.kind === "PROFIT") {
    return <PublicPartyBossView data={data} />;
  }
  return <PublicPartyXpView data={data} worldRanking={worldRanking} />;
};
