"use client";

import { useQuery } from "@tanstack/react-query";
import type { RetrospectiveResult } from "@/services/retrospectibia/load-retrospective";

export type RetrospectiveResponse =
  | RetrospectiveResult
  | { status: "invalid_name" }
  | { status: "error" };

async function fetchRetrospective(
  name: string,
): Promise<RetrospectiveResponse> {
  const response = await fetch(
    `/api/retrospectibia?name=${encodeURIComponent(name)}`,
    { cache: "no-store" },
  );
  if (response.status >= 500) {
    throw new Error("retrospectibia");
  }
  return response.json() as Promise<RetrospectiveResponse>;
}

export function useRetrospective(name: string) {
  const trimmed = name.trim();
  return useQuery({
    queryKey: ["retrospectibia", trimmed],
    enabled: trimmed.length >= 2,
    queryFn: () => fetchRetrospective(trimmed),
  });
}
