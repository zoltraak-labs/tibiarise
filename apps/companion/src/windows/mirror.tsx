import { getCurrentWindow } from "@tauri-apps/api/window";
import { timerLook, useMirrors, useTimers } from "../lib/companion";
import { countdownText } from "../lib/timer-text";

type ResizeDirection = Parameters<
  ReturnType<typeof getCurrentWindow>["startResizeDragging"]
>[0];

/** The edges and corners that resize an unlocked mirror. */
const EDGES: { direction: ResizeDirection; className: string }[] = [
  { direction: "North", className: "n" },
  { direction: "South", className: "s" },
  { direction: "East", className: "e" },
  { direction: "West", className: "w" },
  { direction: "NorthEast", className: "ne" },
  { direction: "NorthWest", className: "nw" },
  { direction: "SouthEast", className: "se" },
  { direction: "SouthWest", className: "sw" },
];

/**
 * One mirror. Windows draws the live crop of Tibia over this window; this
 * page paints what shows around it: the border, the countdown of a joined
 * timer below the crop, and the drag handle while unlocked. No pixels of the
 * game pass through it.
 *
 * Mirrors are locked unless the editor is open, and the editor draws the ones
 * on its own screen itself, so only a mirror on another screen is ever
 * unlocked here.
 */
export function MirrorWindow() {
  const [view] = useMirrors();
  const [timers] = useTimers();
  const id = new URLSearchParams(window.location.search).get("id");
  const area = view?.presets
    .find((preset) => preset.id === view.active)
    ?.areas.find((item) => item.id === id);
  const unlocked = view !== null && !view.locked;
  const timer = timers?.timers.find(
    (item) => item.area === id && item.state !== "stopped",
  );
  const look = timer && timerLook(timer);

  return (
    <div
      className={`mirror${unlocked ? " unlocked" : ""}`}
      {...(unlocked ? { "data-tauri-drag-region": true } : {})}
      title={area?.name}
      style={area?.color && !unlocked ? { background: area.color } : undefined}
    >
      {view && !view.tibiaFound && (
        <span className="mirror-wait">Aguardando o Tibia</span>
      )}
      {look && (
        <div className={`mirror-strip ${look.tone}`}>
          <i style={{ width: `${look.share * 100}%` }} />
          <span className="mono">
            {look.tone === "done" ? "ok" : countdownText(look.left)}
          </span>
        </div>
      )}
      {unlocked &&
        EDGES.map(({ direction, className }) => (
          <div
            key={direction}
            className={`mirror-edge ${className}`}
            aria-hidden="true"
            onMouseDown={(event) => {
              if (event.button !== 0) return;
              event.preventDefault();
              void getCurrentWindow().startResizeDragging(direction);
            }}
          />
        ))}
    </div>
  );
}
