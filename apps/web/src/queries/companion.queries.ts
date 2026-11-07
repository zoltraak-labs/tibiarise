"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { track } from "@/lib/analytics";

export interface CompanionDevice {
  id: string;
  appVersion: string | null;
  lastSeenAt: string | null;
  createdAt: string;
}

/** Server error codes that have their own message under Dashboard.Companion.errors. */
const KNOWN_ERRORS = [
  "invalidCode",
  "expired",
  "alreadyUsed",
  "rateLimited",
] as const;
export type CompanionErrorKey = (typeof KNOWN_ERRORS)[number] | "failed";

export function companionErrorKey(error: unknown): CompanionErrorKey {
  const code = error instanceof Error ? error.message : "";
  return (KNOWN_ERRORS as readonly string[]).includes(code)
    ? (code as CompanionErrorKey)
    : "failed";
}

async function failWith(response: Response): Promise<never> {
  const body = (await response.json().catch(() => null)) as {
    error?: unknown;
  } | null;
  throw new Error(typeof body?.error === "string" ? body.error : "failed");
}

const DEVICES_KEY = ["companion-devices"];

export function useCompanionDevices() {
  return useQuery({
    queryKey: DEVICES_KEY,
    queryFn: async (): Promise<CompanionDevice[]> => {
      const response = await fetch("/api/companion/devices");
      if (!response.ok) return failWith(response);
      return ((await response.json()) as { devices: CompanionDevice[] })
        .devices;
    },
  });
}

export function useConfirmCompanionCode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const response = await fetch("/api/companion/pair/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!response.ok) return failWith(response);
    },
    onSuccess: () => {
      track("companion_paired");
      return queryClient.invalidateQueries({ queryKey: DEVICES_KEY });
    },
  });
}

export function useRevokeCompanionDevice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(
        `/api/companion/devices/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) return failWith(response);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: DEVICES_KEY }),
  });
}
