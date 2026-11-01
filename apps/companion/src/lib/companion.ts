import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { useCallback, useEffect, useState } from "react";

// Mirrors `UiState` in src-tauri/src/state.rs.

export type EventType =
  | "ACHIEVEMENT"
  | "BESTIARY_UNLOCKED"
  | "BESTIARY_COMPLETED"
  | "BOSS_DEFEATED"
  | "LEVEL_UP"
  | "SKILL_UP"
  | "DEATH_PVE"
  | "DEATH_PVP"
  | "TREASURE_FOUND";

export type RecentEvent = {
  character: string;
  type: EventType;
  name: string | null;
  occurredAt: string;
  status: "queued" | "sent" | "rejected";
  reason: string | null;
};

export type Character = {
  name: string;
  world: string;
  vocation: string | null;
  level: number;
};

export type Party = { id: string; name: string; memberCount: number };

/** Mirrors `Pet` in core/src/api.rs. Absent on servers without Riselings. */
export type Pet = {
  species: string;
  name: string | null;
  level: number;
  stage: string;
  aura: boolean;
  mood: string;
  sprite: string;
};

export type CharacterCount = {
  name: string;
  verified: boolean;
  total: number;
  achievements: number;
  bestiary: number;
  bosses: number;
};

export type Hint = "noFolder" | "noScreenshots" | "offline";

export type UiState = {
  phase: "starting" | "pairing" | "ready";
  pairingCode: string | null;
  pairingExpiresAt: string | null;
  account: {
    characters: Character[];
    parties: Party[];
    pet?: Pet | null;
  } | null;
  folder: string | null;
  folderExists: boolean;
  watching: boolean;
  paused: boolean;
  clipboardEnabled: boolean;
  queueLen: number;
  lastScreenshotAt: string | null;
  recent: RecentEvent[];
  ocrEngines: string[];
  backfill: CharacterCount[] | null;
  backfillProgress: [number, number] | null;
  unverified: string[];
  hint: Hint | null;
  version: string;
  serverUrl: string;
};

export type HuntOffer = {
  raw: string | null;
  kind: "party" | "solo" | null;
  parties: Party[];
  characters: string[];
  /** Picked by the app: the last party or character used, if still there. */
  defaultPartyId: string | null;
  defaultCharacter: string | null;
  /** Filled in the name field first, until the player changes it. */
  preferredPartyHuntName: string | null;
  preferredSoloHuntName: string | null;
};

export type ProfitInput = {
  character: string;
  huntName: string | null;
  preyWildcards: number;
  boostTibiaCoins: number;
  /** Keep the name as the one filled in next time. */
  preferred: boolean;
};

export const commands = {
  getState: () => invoke<UiState>("get_state"),
  chooseFolder: () => invoke<UiState>("choose_folder"),
  setClipboard: (enabled: boolean) =>
    invoke<UiState>("set_clipboard", { enabled }),
  setPaused: (paused: boolean) => invoke<UiState>("set_paused", { paused }),
  getAutostart: () => invoke<boolean>("get_autostart"),
  setAutostart: (enabled: boolean) =>
    invoke<boolean>("set_autostart", { enabled }),
  answerBackfill: (doImport: boolean) =>
    invoke<UiState>("answer_backfill", { import: doImport }),
  getHunt: () => invoke<HuntOffer>("get_hunt"),
  saveHunt: (partyId: string, huntName: string | null, preferred: boolean) =>
    invoke<string>("save_hunt", { partyId, huntName, preferred }),
  saveProfit: (input: ProfitInput) => invoke<string>("save_profit", input),
  dismissHunt: () => invoke<void>("dismiss_hunt"),
  openSite: (path: string) => invoke<void>("open_site", { path }),
  openFolder: () => invoke<void>("open_folder"),
  disconnect: () => invoke<UiState>("disconnect"),
};

/** The app state, re-read every time the Rust side says it changed. */
export function useCompanionState() {
  const [state, setState] = useState<UiState | null>(null);

  const refresh = useCallback(() => {
    commands.getState().then(setState);
  }, []);

  useEffect(() => {
    refresh();
    const unlisten = listen("state-changed", refresh);
    return () => {
      unlisten.then((stop) => stop());
    };
  }, [refresh]);

  return [state, setState] as const;
}

export const eventLabels: Record<EventType, string> = {
  ACHIEVEMENT: "Achievement",
  BESTIARY_UNLOCKED: "Bestiary desbloqueado",
  BESTIARY_COMPLETED: "Bestiary completo",
  BOSS_DEFEATED: "Boss derrotado",
  LEVEL_UP: "Level up",
  SKILL_UP: "Skill up",
  DEATH_PVE: "Morte (PvE)",
  DEATH_PVP: "Morte (PvP)",
  TREASURE_FOUND: "Tesouro encontrado",
};

export function isToday(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatGold(value: number) {
  return value.toLocaleString("pt-BR");
}
