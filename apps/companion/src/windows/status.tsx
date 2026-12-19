import { useState } from "react";
import {
  formatClock,
  type UiState,
  useLive,
  useMirrors,
  useTimers,
} from "../lib/companion";
import { useHotkeyOwners } from "../lib/hotkey-owners";
import { Mark } from "./mark";
import { HomePage } from "./pages/home";
import { HuntsPage } from "./pages/hunts";
import { MirrorsPage } from "./pages/mirrors";
import { PartyPage } from "./pages/party";
import { SettingsPage } from "./pages/settings";
import { SnapPage } from "./pages/snap";
import { TimersPage } from "./pages/timers";
import { Icon, type IconName } from "./ui";

export type PageId =
  | "home"
  | "mirrors"
  | "party"
  | "timers"
  | "snap"
  | "hunts"
  | "settings";

const PAGES: { id: PageId; label: string; icon: IconName }[] = [
  { id: "home", label: "Início", icon: "home" },
  { id: "mirrors", label: "Mirrors", icon: "mirrors" },
  // Only with `features.partyLive` (a PostHog flag on the site).
  { id: "party", label: "Party Live", icon: "party" },
  { id: "timers", label: "Timers", icon: "timers" },
  { id: "snap", label: "Snap", icon: "snap" },
  { id: "hunts", label: "Hunts", icon: "hunts" },
];

const STORAGE_KEY = "companion.page";

function savedPage(): PageId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && [...PAGES.map((page) => page.id), "settings"].includes(saved))
      return saved as PageId;
  } catch {
    // Storage can be unavailable; start on the home page.
  }
  return "home";
}

type Props = { state: UiState; onState: (state: UiState) => void };

/** The main window: a sidebar with one page per feature. */
export function Status({ state, onState }: Props) {
  const [saved, setPageState] = useState<PageId>(savedPage);
  const partyLive = state.account?.features.partyLive ?? false;
  const page = saved === "party" && !partyLive ? "home" : saved;
  const [mirrors, setMirrors] = useMirrors();
  const [live, setLive] = useLive();
  const [timers, setTimers] = useTimers();
  const owners = useHotkeyOwners(state, mirrors, timers);

  const setPage = (next: PageId) => {
    setPageState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not remembered; nothing else changes.
    }
  };

  const activePreset = mirrors?.presets.find(
    (preset) => preset.id === mirrors.active,
  );
  const online = live?.members.filter((m) => m.status === "online").length ?? 0;
  const running = timers?.timers
    .filter((timer) => timer.state === "running")
    .sort((a, b) => (a.remainingMs ?? 0) - (b.remainingMs ?? 0))[0];

  const badge: Partial<Record<PageId, string>> = {
    mirrors: activePreset ? String(activePreset.areas.length) : undefined,
    party:
      live?.partyId && live.members.length > 0
        ? `${online}/${live.members.length}`
        : undefined,
    timers: running ? formatClock(running.remainingMs ?? 0) : undefined,
  };

  const pages = {
    home: (
      <HomePage
        state={state}
        onState={onState}
        mirrors={mirrors}
        live={partyLive ? live : null}
        timers={timers}
        go={setPage}
      />
    ),
    mirrors: (
      <MirrorsPage
        view={mirrors}
        setView={setMirrors}
        timers={timers}
        state={state}
        onState={onState}
        owners={owners}
      />
    ),
    party: <PartyPage state={state} view={live} setView={setLive} />,
    timers: (
      <TimersPage
        view={timers}
        setView={setTimers}
        mirrors={mirrors}
        owners={owners}
      />
    ),
    snap: <SnapPage state={state} onState={onState} owners={owners} />,
    hunts: <HuntsPage />,
    settings: <SettingsPage state={state} onState={onState} owners={owners} />,
  } satisfies Record<PageId, unknown>;

  const characters = state.account?.characters ?? [];

  return (
    <div className="app">
      <nav className="sidebar" aria-label="Seções">
        <div className="sidebar-brand">
          <Mark />
          <span>TibiaRise</span>
        </div>
        {PAGES.filter((item) => item.id !== "party" || partyLive).map(
          (item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item${page === item.id ? " on" : ""}`}
              aria-current={page === item.id ? "page" : undefined}
              aria-label={item.label}
              title={item.label}
              onClick={() => setPage(item.id)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {badge[item.id] && (
                <span
                  className={`nav-badge mono${item.id === "timers" ? " brand" : ""}`}
                >
                  {badge[item.id]}
                </span>
              )}
            </button>
          ),
        )}
        <div className="nav-divider" />
        <button
          type="button"
          className={`nav-item${page === "settings" ? " on" : ""}`}
          aria-current={page === "settings" ? "page" : undefined}
          aria-label="Configurações"
          title="Configurações"
          onClick={() => setPage("settings")}
        >
          <Icon name="settings" />
          <span>Configurações</span>
        </button>
        <div className="sidebar-foot">
          <span className={`sidebar-status${mirrors?.tibiaFound ? " on" : ""}`}>
            <span className="dot" aria-hidden="true" />
            {mirrors?.tibiaFound ? "Tibia aberto" : "Tibia fechado"}
          </span>
          <span className="faint-text">
            {characters.length > 0
              ? characters.map((character) => character.name).join(", ")
              : "Nenhum personagem verificado"}
          </span>
        </div>
      </nav>
      <main className="page">{pages[page]}</main>
    </div>
  );
}
