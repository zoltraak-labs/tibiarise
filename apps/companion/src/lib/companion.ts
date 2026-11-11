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
  snapHotkey: string;
  snapRegionHotkey: string;
  mirrorsHotkey: string;
  overlaysFollowTibia: boolean;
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
  setHotkeys: (snap: string, snapRegion: string, mirrors: string) =>
    invoke<UiState>("set_hotkeys", { snap, snapRegion, mirrors }),
  setOverlaysFollow: (follow: boolean) =>
    invoke<UiState>("set_overlays_follow", { follow }),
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

// Mirrors. Mirror `Mirrors` in core/src/mirror/model.rs and `MirrorsView` in
// src-tauri/src/mirrors.rs.

export type Rect = { x: number; y: number; w: number; h: number };

export type MirrorArea = {
  id: string;
  name: string;
  /** Pixels of the Tibia window's client area. */
  crop: Rect;
  scale: 1 | 2 | 3;
  /** The window size dragged by hand (physical pixels); wins over scale. */
  size?: [number, number] | null;
  position: { x: number; y: number } | null;
};

export type MirrorPreset = {
  id: string;
  name: string;
  hotkey: string | null;
  areas: MirrorArea[];
};

export type MirrorsView = {
  presets: MirrorPreset[];
  active: string | null;
  locked: boolean;
  hidden: boolean;
  tibiaFound: boolean;
};

export type MirrorAction =
  | { kind: "createPreset"; name: string }
  | { kind: "renamePreset"; id: string; name: string }
  | { kind: "duplicatePreset"; id: string }
  | { kind: "deletePreset"; id: string }
  | { kind: "activate"; id: string }
  | { kind: "setHotkey"; id: string; hotkey: string | null }
  | {
      kind: "editArea";
      presetId: string;
      areaId: string;
      name?: string;
      scale?: number;
    }
  | { kind: "removeArea"; presetId: string; areaId: string }
  | { kind: "setLocked"; locked: boolean }
  | { kind: "setHidden"; hidden: boolean };

export type PickerInfo = {
  clientSize: [number, number];
  areas: MirrorArea[];
};

export const mirrorCommands = {
  state: () => invoke<MirrorsView>("mirror_state"),
  act: (action: MirrorAction) => invoke<MirrorsView>("mirror_act", { action }),
  openPicker: () => invoke<void>("mirror_open_picker"),
  closePicker: () => invoke<void>("mirror_close_picker"),
  pickerInfo: () => invoke<PickerInfo | null>("mirror_picker_info"),
  editCrop: (areaId: string, rect: Rect) =>
    invoke<PickerInfo>("mirror_edit_crop", { areaId, rect }),
  createArea: (name: string, rect: Rect, scale: number) =>
    invoke<MirrorsView>("mirror_create_area", { name, rect, scale }),
};

/** The mirrors, re-read whenever the Rust side says they changed. */
export function useMirrors() {
  const [view, setView] = useState<MirrorsView | null>(null);
  useEffect(() => {
    const refresh = () => mirrorCommands.state().then(setView);
    refresh();
    const unlisten = listen<MirrorsView>("mirrors-changed", (event) =>
      setView(event.payload),
    );
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);
  return [view, setView] as const;
}

// Party Live. Mirror `LiveView` in src-tauri/src/live.rs.

export type LiveStatus = "online" | "offline" | "noCompanion";

export type LiveMember = { name: string; status: LiveStatus; self: boolean };

export type LiveView = {
  partyId: string | null;
  members: LiveMember[];
  error: "offline" | "notInParty" | null;
  share: boolean;
  alert: boolean;
  volume: number;
  graceSecs: number;
  opacity: number;
  locked: boolean;
  /** Show the party list in a small window over the game. */
  overlay: boolean;
};

export type LivePatch = Partial<
  Omit<LiveView, "partyId" | "members" | "error">
> & { partyId?: string | null };

export type LiveAlert = { kind: "dropped" | "back"; name: string };

export const liveCommands = {
  state: () => invoke<LiveView>("live_state"),
  set: (patch: LivePatch) => invoke<LiveView>("live_set", { patch }),
};

/** The party status, re-read whenever the Rust side says it changed. */
export function useLive() {
  const [view, setView] = useState<LiveView | null>(null);
  useEffect(() => {
    liveCommands.state().then(setView);
    const unlisten = listen<LiveView>("live-changed", (event) =>
      setView(event.payload),
    );
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);
  return [view, setView] as const;
}

// Timers. Mirror `TimersView` in src-tauri/src/timers.rs.

export type TimerSound = "bell" | "double" | "low";

export type TimerRow = {
  id: string;
  name: string;
  seconds: number;
  sound: TimerSound;
  hotkey: string | null;
  state: "stopped" | "running" | "paused" | "done";
  remainingMs: number | null;
};

export type TimersView = {
  timers: TimerRow[];
  volume: number;
  /** Pressing a running timer's hotkey starts it over. */
  restart: boolean;
};

export type TimerAction =
  | { kind: "add"; name: string; seconds: number; sound: TimerSound }
  | {
      kind: "edit";
      id: string;
      name?: string;
      seconds?: number;
      sound?: TimerSound;
    }
  | { kind: "setHotkey"; id: string; hotkey: string | null }
  | { kind: "remove"; id: string }
  | { kind: "toggle"; id: string }
  | { kind: "reset"; id: string }
  | { kind: "preview"; sound: TimerSound }
  | { kind: "settings"; volume?: number; restart?: boolean };

export const timerCommands = {
  state: () => invoke<TimersView>("timers_state"),
  act: (action: TimerAction) => invoke<TimersView>("timers_act", { action }),
};

/** The timers, re-read on every tick the Rust side sends. */
export function useTimers() {
  const [view, setView] = useState<TimersView | null>(null);
  useEffect(() => {
    timerCommands.state().then(setView);
    const unlisten = listen<TimersView>("timers-changed", (event) =>
      setView(event.payload),
    );
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);
  return [view, setView] as const;
}

/** "1:05", "34:10" or "2:00:00". */
export function formatClock(totalMs: number) {
  const total = Math.ceil(totalMs / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${minutes}:${pad(seconds)}`;
}

/** "10", "90", "1:30" or "1:00:00" typed by the player, in seconds. */
export function parseDuration(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length > 3 || parts.some((part) => !/^\d+$/.test(part)))
    return null;
  const numbers = parts.map(Number);
  const seconds = numbers.reduce((total, n) => total * 60 + n, 0);
  return seconds > 0 ? seconds : null;
}

// Snap with a drawn area.

export type SnipImage = { dataUrl: string; width: number; height: number };

export const snipCommands = {
  image: () => invoke<SnipImage | null>("snip_image"),
  crop: (region: Rect) => invoke<void>("snip_crop", { region }),
  cancel: () => invoke<void>("snip_cancel"),
};
