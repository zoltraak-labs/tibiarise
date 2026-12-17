import { useMirrors, useTimers } from "../lib/companion";
import { TimerRows } from "./timer-rows";

/** The running timers over the game. The mouse goes through this window. */
export function TimersOverlay() {
  const [view] = useTimers();
  const [mirrors] = useMirrors();
  return (
    <div className="timers-overlay">
      {view && <TimerRows view={view} mirrors={mirrors} />}
    </div>
  );
}
