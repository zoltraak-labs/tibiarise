import { useMirrors } from "../lib/companion";

/**
 * One mirror. Windows draws the live crop of Tibia over this whole window;
 * what this page paints is only what shows through when Tibia is closed, and
 * the drag handle while the mirrors are unlocked. No pixels pass through it.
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
    </div>
  );
}
