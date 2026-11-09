import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import { type TimerFinished, useTimers } from "../lib/companion";
import { playSound } from "../lib/sound";

/**
 * The running timers over the game. A timer here was started by the player;
 * nothing on the screen starts one.
 */
export function TimersOverlay() {
  const [view] = useTimers();
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    const unlisten = listen<TimerFinished>("timer-finished", (event) => {
      audio.current ??= new AudioContext();
      void audio.current.resume();
      playSound(audio.current, event.payload.sound);
    });
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);

  if (!view) return null;
  const shown = view.timers.filter((timer) => timer.state !== "stopped");

  return (
    <div className="timers-overlay" data-tauri-drag-region>
      <div className="live-head">
        <strong>Timers</strong>
      </div>
      <ul className="timers-list">
        {shown.map((timer) => (
          <li key={timer.id} className={`timer-${timer.state}`}>
            <span className="timer-name">{timer.name}</span>
            <span className="timer-bar" aria-hidden="true">
              <span
                style={{
                  width: `${
                    timer.remainingMs === null
                      ? 0
                      : Math.min(
                          100,
                          (timer.remainingMs / (timer.seconds * 1000)) * 100,
                        )
                  }%`,
                }}
              />
            </span>
            <span className="mono timer-left">
              {timer.state === "done"
                ? "fim"
                : timer.state === "paused"
                  ? `⏸ ${formatLeft(timer.remainingMs)}`
                  : formatLeft(timer.remainingMs)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function formatLeft(ms: number | null) {
  if (ms === null) return "—";
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return total >= 3600
    ? `${Math.floor(total / 3600)}:${String(m % 60).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}
