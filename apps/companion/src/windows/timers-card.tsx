import { useState } from "react";
import {
  formatClock,
  parseDuration,
  type TimerAction,
  type TimerSound,
  timerCommands,
  useTimers,
} from "../lib/companion";

const SOUNDS: { value: TimerSound; label: string }[] = [
  { value: "bell", label: "Sino" },
  { value: "double", label: "Duplo" },
  { value: "low", label: "Grave" },
];

/** The Timers card in the main window. */
export function TimersCard() {
  const [view, setView] = useTimers();
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("10");
  const [sound, setSound] = useState<TimerSound>("bell");
  const [error, setError] = useState<string | null>(null);

  if (!view) return null;

  async function act(action: TimerAction) {
    setError(null);
    try {
      setView(await timerCommands.act(action));
    } catch (reason) {
      setError(String(reason));
    }
  }

  const seconds = parseDuration(duration);

  return (
    <section className="card">
      <h2 className="card-title">
        Timers
        <span className="count">{view.timers.length} de 20</span>
      </h2>
      <p className="muted">
        Você cria e você dispara, pelo botão ou pelo atalho. O timer nunca
        começa sozinho a partir do que aparece no jogo.
      </p>

      {view.timers.length === 0 && (
        <p className="empty">Nenhum timer ainda. Crie o primeiro abaixo.</p>
      )}
      <ul className="players">
        {view.timers.map((timer) => (
          <li key={timer.id}>
            <span className="transfer-who">
              <span>{timer.name}</span>
              <code>
                {formatClock(timer.seconds * 1000)}
                {timer.state === "running" || timer.state === "paused"
                  ? ` · resta ${formatClock(timer.remainingMs ?? 0)}`
                  : ""}
              </code>
            </span>
            <span className="row-actions">
              <input
                aria-label={`Atalho de ${timer.name}`}
                className="hotkey-input"
                placeholder="Ctrl+1"
                defaultValue={timer.hotkey ?? ""}
                key={`${timer.id}-${timer.hotkey}`}
                onBlur={(event) => {
                  const hotkey = event.target.value.trim() || null;
                  if (hotkey !== timer.hotkey)
                    void act({ kind: "setHotkey", id: timer.id, hotkey });
                }}
              />
              <button
                className="button ghost"
                onClick={() => act({ kind: "toggle", id: timer.id })}
              >
                {timer.state === "running"
                  ? "Pausar"
                  : timer.state === "paused"
                    ? "Continuar"
                    : "Iniciar"}
              </button>
              <button
                className="link"
                onClick={() => act({ kind: "reset", id: timer.id })}
              >
                Zerar
              </button>
              <button
                className="link danger"
                onClick={() => act({ kind: "remove", id: timer.id })}
              >
                Remover
              </button>
            </span>
          </li>
        ))}
      </ul>

      <form
        className="name-field"
        onSubmit={(event) => {
          event.preventDefault();
          if (seconds === null) return;
          void act({ kind: "add", name, seconds, sound }).then(() =>
            setName(""),
          );
        }}
      >
        <div className="field-row">
          <label className="field">
            Nome
            <input
              value={name}
              placeholder="Utito Tempo"
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="field">
            Duração (s, 1:30 ou 1:00:00)
            <input
              value={duration}
              aria-invalid={seconds === null}
              onChange={(event) => setDuration(event.target.value)}
            />
          </label>
        </div>
        <div className="field-row">
          <label className="field">
            Som
            <select
              value={sound}
              onChange={(event) => setSound(event.target.value as TimerSound)}
            >
              {SOUNDS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button primary"
            type="submit"
            disabled={!name.trim() || seconds === null}
          >
            Criar timer
          </button>
        </div>
      </form>
      {error && <p className="negative">{error}</p>}
      <p className="footnote">
        O atalho é registrado no Windows. Ele não lê nem repete teclas no Tibia.
      </p>
    </section>
  );
}
