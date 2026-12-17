import { type MirrorsView, type TimersView, timerLook } from "../lib/companion";
import { countdownText } from "../lib/timer-text";

/** The mirrors on screen now: a timer joined to one counts under it. */
function shownAreas(mirrors: MirrorsView | null): Set<string> {
  if (!mirrors || mirrors.hidden) return new Set();
  const preset = mirrors.presets.find((item) => item.id === mirrors.active);
  return new Set(
    preset?.areas.filter((area) => !area.hidden).map((area) => area.id),
  );
}

/**
 * The running timers, the next to end first. `sample` shows two example rows
 * when nothing runs, so the list can be seen and dragged in the editor.
 */
export function TimerRows({
  view,
  mirrors,
  sample = false,
}: {
  view: TimersView;
  mirrors: MirrorsView | null;
  sample?: boolean;
}) {
  const shown = shownAreas(mirrors);
  const rows = view.timers
    .filter((timer) => timer.state !== "stopped")
    .filter((timer) => !timer.area || !shown.has(timer.area))
    .map((timer) => ({ id: timer.id, name: timer.name, ...timerLook(timer) }))
    .sort((a, b) => a.left - b.left);
  if (rows.length === 0 && sample) {
    rows.push(
      { id: "1", name: "Seus timers", left: 8000, share: 0.7, tone: "running" },
      {
        id: "2",
        name: "aparecem aqui",
        left: 2400,
        share: 0.25,
        tone: "ending",
      },
    );
  }
  return (
    <ul className={`timer-rows${view.numbersOnly ? " numbers" : ""}`}>
      {rows.slice(0, 8).map((row) => (
        <li key={row.id} className={row.tone}>
          <i style={{ width: `${row.share * 100}%` }} />
          <span>{row.name}</span>
          <span className="mono">
            {row.tone === "done" ? "acabou" : countdownText(row.left)}
          </span>
        </li>
      ))}
    </ul>
  );
}
