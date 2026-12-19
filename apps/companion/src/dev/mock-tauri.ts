/**
 * Dev only: a fake Rust side so the main window runs in a plain browser
 * (`npm run dev`, then open http://localhost:1420). It keeps everything in
 * memory and never ships: `main.tsx` loads it only in dev and only when no
 * Tauri runtime is present.
 */
import { emit } from "@tauri-apps/api/event";
import { mockIPC } from "@tauri-apps/api/mocks";
import type {
  AreaChange,
  Drawing,
  LiveView,
  MirrorsView,
  Rect,
  TimerChange,
  TimerRow,
  TimersView,
  UiState,
} from "../lib/companion";
import { CLIENT, draw, showBehind } from "./fake-tibia";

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
    // Off as on the site; add ?partyLive to see it.
    features: {
      partyLive: new URLSearchParams(location.search).has("partyLive"),
    },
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
  editorHotkey: "Ctrl+Shift+E",
  overlaysFollowTibia: true,
  showPet: true,
  ignoredEvents: [],
};

/** Kept for the tab, so the editor and the main window share it. */
const STORE = "mock-companion";
const kept = JSON.parse(sessionStorage.getItem(STORE) ?? "null");
const keep = () =>
  sessionStorage.setItem(
    STORE,
    JSON.stringify({ mirrors, timerList, timerSettings, nextId }),
  );

const mirrors: MirrorsView = kept?.mirrors ?? {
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
          crop: { x: 1057, y: 17, w: 36, h: 36 },
          scale: 1,
          size: [72, 72],
          position: { x: 420, y: 260 },
        },
        {
          id: "x2",
          name: "Barra de magias",
          crop: { x: 39, y: 605, w: 226, h: 36 },
          scale: 1,
          size: [339, 54],
          position: { x: 400, y: 500 },
        },
      ],
    },
  ],
  active: "b",
  locked: true,
  hidden: false,
  tibiaFound: true,
};

const history: string[] = [];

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
const timerList: Omit<TimerRow, "state" | "remainingMs">[] =
  kept?.timerList ?? [
    {
      id: "t1",
      name: "Prey bônus",
      seconds: 3600,
      sound: "bell",
      hotkey: "Ctrl+Shift+1",
      warn: 3,
      repeat: false,
      area: null,
    },
    {
      id: "t2",
      name: "Utito Tempo",
      seconds: 10,
      sound: "double",
      hotkey: "5",
      warn: 3,
      repeat: false,
      area: null,
    },
  ];
const timerSettings = kept?.timerSettings ?? {
  volume: 80,
  restart: true,
  numbersOnly: false,
  position: { x: 460, y: 600 },
};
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
let nextId: number = kept?.nextId ?? 10;

function mirrorAct({ action }: Args) {
  const a = action as { kind: string } & Record<string, never>;
  const preset = (id: string) => mirrors.presets.find((p) => p.id === id);
  if (["changeArea", "removeArea", "deletePreset"].includes(a.kind))
    history.push(JSON.stringify(mirrors.presets));
  switch (a.kind) {
    case "activate":
      mirrors.active = a.id;
      break;
    case "undo": {
      const before = history.pop();
      if (before) mirrors.presets = JSON.parse(before);
      break;
    }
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
    case "changeArea": {
      const area = preset(a.presetId)?.areas.find((x) => x.id === a.areaId);
      const change = a.change as AreaChange;
      if (area)
        Object.assign(area, change, {
          color: change.color === undefined ? area.color : change.color || null,
        });
      break;
    }
    case "removeArea": {
      const p = preset(a.presetId);
      if (p) p.areas = p.areas.filter((x) => x.id !== a.areaId);
      break;
    }
  }
  return changed();
}

function changed() {
  keep();
  void emit("mirrors-changed", structuredClone(mirrors));
  return structuredClone(mirrors);
}

function activeAreas() {
  return mirrors.presets.find((p) => p.id === mirrors.active)?.areas ?? [];
}

function placeArea({ name, captured, size, at }: Args) {
  const rect = captured as Rect;
  history.push(JSON.stringify(mirrors.presets));
  const id = `m${nextId++}`;
  activeAreas().push({
    id,
    name: name as string,
    crop: { ...rect, x: rect.x - CLIENT.x, y: rect.y - CLIENT.y },
    scale: 1,
    size: size as [number, number],
    position: at as { x: number; y: number },
  });
  changed();
  return id;
}

function recapture({ areaId, captured, size }: Args) {
  const rect = captured as Rect;
  const area = activeAreas().find((x) => x.id === areaId);
  history.push(JSON.stringify(mirrors.presets));
  if (area)
    Object.assign(area, {
      crop: { ...rect, x: rect.x - CLIENT.x, y: rect.y - CLIENT.y },
      size,
    });
  changed();
  return null;
}

function openEditor({ guide, area }: Args) {
  const query = new URLSearchParams({ view: "editor" });
  if (guide) query.set("guide", String(guide));
  if (area) query.set("area", String(area));
  location.search = query.toString();
  return null;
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
        hotkey: a.hotkey ?? null,
        warn: a.seconds > 5 ? 3 : 0,
        repeat: false,
        area: a.area ?? null,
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
      if (timer) {
        const change = a.change as TimerChange;
        if (change.area)
          for (const other of timerList)
            if (other.area === change.area) other.area = null;
        Object.assign(timer, change);
        timer.area = timer.area || null;
      }
      break;
    case "settings":
      for (const key of ["volume", "restart", "numbersOnly", "position"])
        if (a[key] !== undefined) timerSettings[key] = a[key];
      break;
  }
  keep();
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
  set_show_pet: ({ show }) =>
    Object.assign(state, { showPet: show }) && structuredClone(state),
  set_ignored_events: ({ events }) =>
    Object.assign(state, { ignoredEvents: events }) && structuredClone(state),
  hunts: () => [
    {
      id: "h1",
      kind: "party",
      name: "Soul War",
      where: "Os Bravos",
      huntDate: minutesAgo(180),
      savedAt: minutesAgo(60),
      durationMinutes: 102,
      balance: 2316190,
      path: "/dashboard/party/p1",
    },
    {
      id: "e1",
      kind: "solo",
      name: "Cobras",
      where: "Eldra",
      huntDate: minutesAgo(2000),
      savedAt: minutesAgo(1900),
      durationMinutes: null,
      balance: -5000,
      path: "/dashboard/profit-manager",
    },
  ],
  set_hotkeys: ({ snap, snapRegion, mirrors: m, editor }) =>
    Object.assign(state, {
      snapHotkey: snap,
      snapRegionHotkey: snapRegion,
      mirrorsHotkey: m,
      editorHotkey: editor,
    }) && structuredClone(state),
  choose_folder: () => structuredClone(state),
  open_site: () => null,
  open_folder: () => null,
  disconnect: () => structuredClone(state),
  mirror_state: () => structuredClone(mirrors),
  mirror_act: mirrorAct,
  mirror_open_editor: openEditor,
  mirror_close_editor: () => {
    location.search = "";
    return null;
  },
  mirror_editor_info: () => ({
    screen: {
      origin: { x: 0, y: 0 },
      size: [
        innerWidth * (devicePixelRatio || 1),
        innerHeight * (devicePixelRatio || 1),
      ],
    },
    tibia: CLIENT,
    presetId: mirrors.active,
    areas: structuredClone(activeAreas()),
  }),
  mirror_place_area: placeArea,
  mirror_recapture: recapture,
  mirror_draw: ({ drawings }) => {
    draw(drawings as Drawing[]);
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

if (new URLSearchParams(location.search).get("view") === "editor") showBehind();
