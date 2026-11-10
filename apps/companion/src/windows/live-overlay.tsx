import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import { type LiveAlert, type LiveMember, useLive } from "../lib/companion";

const LABEL: Record<LiveMember["status"], string> = {
  online: "online",
  offline: "caiu",
  noCompanion: "sem companion",
};

/** Two short tones: down for a drop, up for a return. */
function beep(context: AudioContext, kind: LiveAlert["kind"], volume: number) {
  const tones = kind === "dropped" ? [660, 440] : [440, 660];
  const gain = context.createGain();
  gain.gain.value = Math.max(0, Math.min(1, volume / 100)) * 0.4;
  gain.connect(context.destination);
  tones.forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    const start = context.currentTime + index * 0.22;
    oscillator.start(start);
    oscillator.stop(start + 0.18);
  });
}

/**
 * The party status over the game. It shows what the site reports and plays
 * a sound when someone drops. It reads nothing from the screen.
 */
export function LiveOverlay() {
  const [view] = useLive();
  const settings = useRef(view);
  settings.current = view;
  const audio = useRef<AudioContext | null>(null);

  useEffect(() => {
    const unlisten = listen<LiveAlert>("live-alert", (event) => {
      const current = settings.current;
      if (!current?.alert) return;
      audio.current ??= new AudioContext();
      void audio.current.resume();
      beep(audio.current, event.payload.kind, current.volume);
    });
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);

  if (!view) return null;
  const online = view.members.filter((m) => m.status === "online").length;

  return (
    <div
      className="live-overlay"
      style={{ opacity: view.opacity / 100 }}
      {...(view.locked ? {} : { "data-tauri-drag-region": true })}
    >
      <div className="live-head">
        <strong>Party Live</strong>
        <span className="mono">
          {online} de {view.members.length}
        </span>
      </div>
      <ul className="live-list">
        {view.members.map((member) => (
          <li key={member.name} className={`live-${member.status}`}>
            <span className="live-dot" aria-hidden="true" />
            <span className="live-name">{member.name}</span>
            <span className="live-state">{LABEL[member.status]}</span>
          </li>
        ))}
      </ul>
      {view.error === "offline" && (
        <p className="live-note">Sem conexão. Mostrando o último estado.</p>
      )}
    </div>
  );
}
