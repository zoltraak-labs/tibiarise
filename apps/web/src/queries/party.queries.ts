import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { StoredPlayerMappings } from "@/domains/party-tracking/player-mapping";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface PartyMember {
  id: string;
  partyId: string;
  characterId: string;
  isLeader: boolean;
  joinedAt: string;
  character: {
    id: string;
    name: string;
    world: string;
    level: number;
    vocation: string | null;
    /** Names the character had before; old hunt logs may still use them. */
    formerNames: string[];
    /** Owner-uploaded profile photo, when visible. */
    photoUrl?: string | null;
  };
  /** Highest achievement tier of the character (party detail only). */
  frameTier?:
    | "none"
    | "novato"
    | "cacador"
    | "veterano"
    | "mestre"
    | "lendario";
}

export interface Party {
  id: string;
  name: string;
  description: string | null;
  slug: string | null;
  isPublic: boolean;
  publicView: "XP" | "PROFIT";
  isActive: boolean;
  maxMembers: number;
  playerMappings?: StoredPlayerMappings | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  members: PartyMember[];
  /** Whether the signed-in user created this party (resolved server-side). */
  viewerIsOwner: boolean;
  /** Number of hunt sessions (party list only). */
  sessionCount?: number;
  /** Sum of every hunt session balance, in gold (party list only). */
  netBalance?: string;
}

export interface HuntSession {
  id: string;
  partyId: string;
  huntName: string;
  huntDate: string;
  duration: number | null;
  loot: string;
  supplies: string;
  balance: string;
  rawSessionData: string | null;
  playerMappings: StoredPlayerMappings | null;
  createdAt: string;
  updatedAt: string;
}

export interface PartyDrop {
  id: string;
  partyId: string;
  itemName: string;
  itemId: number | null;
  quantity: number;
  value: string;
  sold: boolean;
  source: string | null;
  currency: "GOLD" | "TIBIA_COIN";
  droppedAt: string;
  createdAt: string;
  characterName: string | null;
}

export interface PartyBalance {
  totalLoot: string;
  totalSupplies: string;
  netBalance: string;
  totalDropsValue: string;
  totalDropsValueTc: string;
  sessionCount: number;
  dropCount: number;
}

export type CreatePartyDropInput = {
  itemName: string;
  itemId?: number;
  quantity: number;
  value: string;
  sold?: boolean;
  source?: string;
  currency: "GOLD" | "TIBIA_COIN";
  droppedAt?: string;
  characterName?: string;
};

export class PartyDropCreateError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
  ) {
    super(`Party drop creation failed (${status}: ${code})`);
    this.name = "PartyDropCreateError";
  }
}

// ─── Fetchers ───────────────────────────────────────────────────────────────

const fetchUserParties = async (): Promise<Party[]> => {
  const res = await fetch("/api/party-manager");
  if (!res.ok) throw new Error("Failed to fetch parties");
  return res.json();
};

const fetchPartyDetails = async (id: string): Promise<Party> => {
  const res = await fetch(`/api/party-manager/${id}`);
  if (!res.ok) throw new Error("Failed to fetch party");
  return res.json();
};

const fetchPartyHuntSessions = async (
  id: string,
  period?: string,
): Promise<HuntSession[]> => {
  const params = period ? `?period=${period}` : "";
  const res = await fetch(`/api/party-manager/${id}/sessions${params}`);
  if (!res.ok) throw new Error("Failed to fetch hunt sessions");
  return res.json();
};

const fetchPartyDrops = async (
  id: string,
  period?: string,
): Promise<PartyDrop[]> => {
  const params = period ? `?period=${period}` : "";
  const res = await fetch(`/api/party-manager/${id}/drops${params}`);
  if (!res.ok) throw new Error("Failed to fetch drops");
  return res.json();
};

const fetchPartyBalance = async (
  id: string,
  period?: string,
): Promise<PartyBalance> => {
  const params = period ? `?period=${period}` : "";
  const res = await fetch(`/api/party-manager/${id}/balance${params}`);
  if (!res.ok) throw new Error("Failed to fetch balance");
  return res.json();
};

export const createPartyDrop = async (
  id: string,
  input: CreatePartyDropInput,
): Promise<PartyDrop> => {
  const response = await fetch(`/api/party-manager/${id}/drops`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const code = body?.error?.code ?? "INTERNAL_ERROR";
    throw new PartyDropCreateError(response.status, code);
  }

  return response.json();
};

export interface TibiaItem {
  name: string;
  [key: string]: unknown;
}

const searchItems = async (query: string): Promise<TibiaItem[]> => {
  if (!query || query.length < 2) return [];
  const res = await fetch(`/api/items?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error("Failed to search items");
  return res.json();
};

const searchHuntingPlaces = async (query: string): Promise<TibiaItem[]> => {
  if (!query || query.length < 2) return [];
  const res = await fetch(`/api/hunting-places?q=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error("Failed to search hunting places");
  return res.json();
};

// ─── Hooks ──────────────────────────────────────────────────────────────────

export const useUserParties = () => {
  return useQuery<Party[]>({
    queryKey: ["userParties"],
    queryFn: fetchUserParties,
    retry: 1,
    refetchOnWindowFocus: true,
  });
};

export const usePartyDetails = (id: string) => {
  return useQuery<Party>({
    queryKey: ["partyDetails", id],
    queryFn: () => fetchPartyDetails(id),
    enabled: !!id,
    retry: 1,
    refetchOnWindowFocus: true,
  });
};

export const usePartyHuntSessions = (id: string, period?: string) => {
  return useQuery<HuntSession[]>({
    queryKey: ["partyHuntSessions", id, period],
    queryFn: () => fetchPartyHuntSessions(id, period),
    enabled: !!id,
    retry: 1,
    refetchOnWindowFocus: true,
  });
};

export const usePartyDrops = (id: string, period?: string) => {
  return useQuery<PartyDrop[]>({
    queryKey: ["partyDrops", id, period],
    queryFn: () => fetchPartyDrops(id, period),
    enabled: !!id,
    retry: 1,
    refetchOnWindowFocus: true,
  });
};

export const usePartyBalance = (id: string, period?: string) => {
  return useQuery<PartyBalance>({
    queryKey: ["partyBalance", id, period],
    queryFn: () => fetchPartyBalance(id, period),
    enabled: !!id,
    retry: 1,
    refetchOnWindowFocus: true,
  });
};

export const useSearchItems = (query: string) => {
  return useQuery<TibiaItem[]>({
    queryKey: ["searchItems", query],
    queryFn: () => searchItems(query),
    enabled: query.length >= 2,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });
};

export const useSearchHuntingPlaces = (query: string) => {
  return useQuery<TibiaItem[]>({
    queryKey: ["searchHuntingPlaces", query],
    queryFn: () => searchHuntingPlaces(query),
    enabled: query.length >= 2,
    retry: 1,
    staleTime: 1000 * 60 * 60 * 24, // 24 hours
  });
};

// ─── Mutations (for API-based operations that don't use server actions) ─────

export const useInvalidatePartyData = () => {
  const queryClient = useQueryClient();

  return {
    invalidateParties: () =>
      queryClient.invalidateQueries({ queryKey: ["userParties"] }),
    invalidatePartyDetails: (id: string) =>
      queryClient.invalidateQueries({ queryKey: ["partyDetails", id] }),
    invalidateHuntSessions: (id: string) =>
      queryClient.invalidateQueries({ queryKey: ["partyHuntSessions", id] }),
    invalidateDrops: (id: string) =>
      queryClient.invalidateQueries({ queryKey: ["partyDrops", id] }),
    invalidateBalance: (id: string) =>
      queryClient.invalidateQueries({ queryKey: ["partyBalance", id] }),
    invalidateAll: (id: string) => {
      queryClient.invalidateQueries({ queryKey: ["userParties"] });
      queryClient.invalidateQueries({ queryKey: ["partyDetails", id] });
      queryClient.invalidateQueries({ queryKey: ["partyHuntSessions", id] });
      queryClient.invalidateQueries({ queryKey: ["partyDrops", id] });
      queryClient.invalidateQueries({ queryKey: ["partyBalance", id] });
    },
  };
};
