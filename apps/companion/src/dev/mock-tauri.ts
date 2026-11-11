/**
 * Dev only: a fake Rust side so the main window runs in a plain browser
 * (`npm run dev`, then open http://localhost:1420). It keeps everything in
 * memory and never ships: `main.tsx` loads it only in dev and only when no
 * Tauri runtime is present.
 */
import { emit } from "@tauri-apps/api/event";
import { mockIPC } from "@tauri-apps/api/mocks";
import type {
  LiveView,
  MirrorsView,
  TimerRow,
  TimersView,
  UiState,
} from "../lib/companion";

const minutesAgo = (n: number) =>
  new Date(Date.now() - n * 60_000).toISOString();

const state: UiState = {
  phase: "ready",
  pairingCode: null,
  pairingExpiresAt: null,
  account: {
    characters: [
      { name: "Eldra", world: "Antica", vocation: "Elite Knight", level: 512 },
    ],
    parties: [
      { id: "p1", name: "Gui, Olifans, Cast e Bidu", memberCount: 4 },
      { id: "p2", name: "Roshamuul de terça", memberCount: 5 },
    ],
    pet: null,
  },
  folder: "C:\\Users\\gui\\AppData\\Local\\Tibia\\packages\\Tibia\\screenshots",
  folderExists: true,
  watching: true,
  paused: false,
  clipboardEnabled: true,
  queueLen: 0,
  lastScreenshotAt: minutesAgo(3),
  recent: [
    {
      character: "Eldra",
      type: "LEVEL_UP",
      name: null,
      occurredAt: minutesAgo(12),
      status: "sent",
      reason: null,
    },
    {
      character: "Eldra",
      type: "BOSS_DEFEATED",
      name: "Scarlett Etzel",
      occurredAt: minutesAgo(48),
      status: "sent",
      reason: null,
    },
    {
      character: "Eldra",
      type: "ACHIEVEMENT",
      name: "Bounty Hunter",
      occurredAt: minutesAgo(95),
      status: "queued",
      reason: null,
    },
  ],
  ocrEngines: ["Windows.Media.Ocr"],
  backfill: null,
  backfillProgress: null,
  unverified: [],
  hint: null,
  version: "0.4.0-dev",
  serverUrl: "http://localhost:3000",
  snapHotkey: "Ctrl+Shift+S",
  snapRegionHotkey: "Ctrl+Shift+D",
  mirrorsHotkey: "Ctrl+Shift+H",
  overlaysFollowTibia: true,
};

const mirrors: MirrorsView = {
  presets: [
    { id: "a", name: "Padrão", hotkey: null, areas: [] },
    {
      id: "b",
      name: "Hunt EK",
      hotkey: "Ctrl+Alt+1",
      areas: [
        {
          id: "x1",
          name: "Colar",
          crop: { x: 1180, y: 210, w: 36, h: 36 },
          scale: 2,
          position: null,
        },
        {
          id: "x2",
          name: "Anel",
          crop: { x: 1180, y: 300, w: 36, h: 36 },
          scale: 2,
          position: null,
        },
        {
          id: "x3",
          name: "Utito Tempo",
          crop: { x: 120, y: 650, w: 32, h: 32 },
          scale: 3,
          position: null,
        },
      ],
    },
  ],
  active: "b",
  locked: false,
  hidden: false,
  tibiaFound: true,
};

const live: LiveView = {
  partyId: null,
  members: [],
  error: null,
  share: true,
  alert: true,
  volume: 70,
  graceSecs: 3,
  opacity: 92,
  locked: false,
  overlay: true,
};

const MEMBERS: LiveView["members"] = [
  { name: "Eldra", status: "online", self: true },
  { name: "Olifans Knight", status: "online", self: false },
  { name: "Cast Druid", status: "offline", self: false },
  { name: "Bidu", status: "noCompanion", self: false },
];

type Run = { endsAt: number } | { left: number } | "done";
const runs = new Map<string, Run>();
const timerList: Omit<TimerRow, "state" | "remainingMs">[] = [
  {
    id: "t1",
    name: "Prey bônus",
    seconds: 3600,
    sound: "bell",
    hotkey: "Ctrl+Shift+1",
  },
  { id: "t2", name: "Utito Tempo", seconds: 10, sound: "double", hotkey: "F9" },
];
const timerSettings = { volume: 80, restart: true };
runs.set("t1", { endsAt: Date.now() + 2_530_000 });

function timers(): TimersView {
  const now = Date.now();
  return {
    ...timerSettings,
    timers: timerList.map((timer) => {
      const run = runs.get(timer.id);
      if (!run) return { ...timer, state: "stopped", remainingMs: null };
      if (run === "done") return { ...timer, state: "done", remainingMs: null };
      if ("left" in run)
        return { ...timer, state: "paused", remainingMs: run.left };
      return {
        ...timer,
        state: "running",
        remainingMs: Math.max(0, run.endsAt - now),
      };
    }),
  };
}

setInterval(() => {
  const now = Date.now();
  for (const [id, run] of runs)
    if (run !== "done" && "endsAt" in run && run.endsAt <= now)
      runs.set(id, "done");
  void emit("timers-changed", timers());
}, 500);

type Args = Record<string, unknown>;
let nextId = 10;

function mirrorAct({ action }: Args) {
  const a = action as { kind: string } & Record<string, never>;
  const preset = (id: string) => mirrors.presets.find((p) => p.id === id);
  switch (a.kind) {
    case "activate":
      mirrors.active = a.id;
      break;
    case "setLocked":
      mirrors.locked = a.locked;
      break;
    case "setHidden":
      mirrors.hidden = a.hidden;
      break;
    case "createPreset":
      mirrors.presets.push({
        id: String(nextId++),
        name: a.name,
        hotkey: null,
        areas: [],
      });
      break;
    case "renamePreset": {
      const p = preset(a.id);
      if (p) p.name = a.name;
      break;
    }
    case "duplicatePreset": {
      const p = preset(a.id);
      if (p)
        mirrors.presets.push({
          ...structuredClone(p),
          id: String(nextId++),
          name: `${p.name} (cópia)`,
        });
      break;
    }
    case "deletePreset":
      mirrors.presets = mirrors.presets.filter((p) => p.id !== a.id);
      mirrors.active = mirrors.presets[0]?.id ?? null;
      break;
    case "setHotkey": {
      const p = preset(a.id);
      if (p) p.hotkey = a.hotkey;
      break;
    }
    case "editArea": {
      const area = preset(a.presetId)?.areas.find((x) => x.id === a.areaId);
      if (area && a.scale) {
        area.scale = a.scale as 1 | 2 | 3;
        area.size = null;
      }
      break;
    }
    case "removeArea": {
      const p = preset(a.presetId);
      if (p) p.areas = p.areas.filter((x) => x.id !== a.areaId);
      break;
    }
  }
  return structuredClone(mirrors);
}

function timerAct({ action }: Args) {
  const a = action as { kind: string } & Record<string, never>;
  const timer = timerList.find((t) => t.id === a.id);
  switch (a.kind) {
    case "add":
      timerList.push({
        id: String(nextId++),
        name: a.name,
        seconds: a.seconds,
        sound: a.sound,
        hotkey: null,
      });
      break;
    case "toggle": {
      if (!timer) break;
      const run = runs.get(a.id);
      if (!run || run === "done")
        runs.set(a.id, { endsAt: Date.now() + timer.seconds * 1000 });
      else if ("endsAt" in run)
        runs.set(a.id, { left: run.endsAt - Date.now() });
      else runs.set(a.id, { endsAt: Date.now() + run.left });
      break;
    }
    case "reset":
      runs.delete(a.id);
      break;
    case "remove":
      timerList.splice(
        timerList.findIndex((t) => t.id === a.id),
        1,
      );
      break;
    case "setHotkey":
      if (timer) timer.hotkey = a.hotkey;
      break;
    case "edit":
      if (timer && a.sound) timer.sound = a.sound;
      break;
    case "settings":
      if (a.volume !== undefined) timerSettings.volume = a.volume;
      if (a.restart !== undefined) timerSettings.restart = a.restart;
      break;
  }
  return timers();
}

const handlers: Record<string, (args: Args) => unknown> = {
  get_state: () => structuredClone(state),
  get_autostart: () => true,
  set_autostart: ({ enabled }) => enabled,
  set_paused: ({ paused }) =>
    Object.assign(state, { paused }) && structuredClone(state),
  set_clipboard: ({ enabled }) =>
    Object.assign(state, { clipboardEnabled: enabled }) &&
    structuredClone(state),
  set_overlays_follow: ({ follow }) =>
    Object.assign(state, { overlaysFollowTibia: follow }) &&
    structuredClone(state),
  set_hotkeys: ({ snap, snapRegion, mirrors: m }) =>
    Object.assign(state, {
      snapHotkey: snap,
      snapRegionHotkey: snapRegion,
      mirrorsHotkey: m,
    }) && structuredClone(state),
  choose_folder: () => structuredClone(state),
  open_site: () => null,
  open_folder: () => null,
  disconnect: () => structuredClone(state),
  mirror_state: () => structuredClone(mirrors),
  mirror_act: mirrorAct,
  mirror_open_picker: () => {
    console.info("[mock] the area picker would open over Tibia");
    return null;
  },
  live_state: () => structuredClone(live),
  live_set: ({ patch }) => {
    Object.assign(live, patch);
    live.members = live.partyId ? MEMBERS : [];
    return structuredClone(live);
  },
  timers_state: () => timers(),
  timers_act: timerAct,
};

mockIPC(
  (cmd, args) => {
    const handler = handlers[cmd];
    if (!handler) {
      console.warn(`[mock] no handler for ${cmd}`);
      return null;
    }
    return handler((args ?? {}) as Args);
  },
  { shouldMockEvents: true },
);
