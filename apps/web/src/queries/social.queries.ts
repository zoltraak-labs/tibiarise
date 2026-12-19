"use client";

import { useQuery } from "@tanstack/react-query";
import type { SocialProfile } from "@/services/social/types";

async function fetchSocial(name: string): Promise<SocialProfile> {
  const response = await fetch(
    `/api/character/${encodeURIComponent(name)}/social`,
  );
  if (!response.ok)
    throw new Error(`Social request failed: ${response.status}`);
  return response.json();
}

/**
 * Social block of a character. Fetched after mount: it depends on who is
 * looking, so it cannot live in the cached, statically rendered profile.
 */
export function useSocialProfile(name: string) {
  return useQuery({
    queryKey: ["social", name],
    queryFn: () => fetchSocial(name),
    staleTime: 30_000,
    enabled: name.length > 0,
  });
}
