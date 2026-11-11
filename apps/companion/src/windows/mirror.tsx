import { getCurrentWindow } from "@tauri-apps/api/window";
import { useMirrors } from "../lib/companion";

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
 * One mirror. Windows draws the live crop of Tibia over this whole window;
 * what this page paints is only what shows through when Tibia is closed, and
 * the drag handle while the mirrors are unlocked. No pixels pass through it.
 * Unlocked, its edges resize it to any size; the crop stretches to fill it.
 */
export function MirrorWindow() {
  const [view] = useMirrors();
  const id = new URLSearchParams(window.location.search).get("id");
  const area = view?.presets
    .find((preset) => preset.id === view.active)
    ?.areas.find((item) => item.id === id);
  const unlocked = view !== null && !view.locked;

  return (
    <div
      className={`mirror${unlocked ? " unlocked" : ""}`}
      {...(unlocked ? { "data-tauri-drag-region": true } : {})}
      title={area?.name}
    >
      {view && !view.tibiaFound && (
        <span className="mirror-wait">Aguardando o Tibia</span>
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
