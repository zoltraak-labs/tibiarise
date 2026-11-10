import { useState } from "react";
import {
  formatClock,
  parseDuration,
  type TimerAction,
  type TimerRow,
  type TimerSound,
  type TimersView,
  timerCommands,
} from "../../lib/companion";
import { HotkeyInput } from "../hotkey-input";
import { Icon, PageHeader, Segmented } from "../ui";

const SOUNDS: { value: TimerSound; label: string }[] = [
  { value: "bell", label: "Sino" },
  { value: "double", label: "Duplo" },
  { value: "low", label: "Grave" },
];

type Props = {
  view: TimersView | null;
  setView: (view: TimersView) => void;
  owners: Map<string, string>;
};

function Progress({ timer }: { timer: TimerRow }) {
  if (timer.state === "stopped") return <span className="muted">parado</span>;
  if (timer.state === "done") return <span className="gold">terminou</span>;
  const left = timer.remainingMs ?? 0;
  const share = Math.max(0, Math.min(1, left / (timer.seconds * 1000)));
  return (
    <span className={`timer-now ${timer.state}`}>
      <span className="timer-bar">
        <span style={{ width: `${share * 100}%` }} />
      </span>
      <span className="mono">{formatClock(left)}</span>
    </span>
  );
}

export function TimersPage({ view, setView, owners }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("10");
  const [sound, setSound] = useState<TimerSound>("bell");
  const [error, setError] = useState<string | null>(null);

  if (!view) return null;
  const seconds = parseDuration(duration);

  async function act(action: TimerAction) {
    setError(null);
    try {
      setView(await timerCommands.act(action));
    } catch (reason) {
      setError(String(reason));
      throw reason;
    }
  }

  return (
    <>
      <PageHeader
        title="Timers"
        lead="Você dispara pelo atalho ou pelo botão. No zero, toca o som. Nenhuma janela abre por cima do jogo."
      >
        <button
          type="button"
          className="button primary"
          onClick={() => setAdding(true)}
        >
          <Icon name="plus" size={16} />
          Novo timer
        </button>
      </PageHeader>
      {error && <p className="notice warn">{error}</p>}

      {adding && (
        <form
          className="card new-timer"
          onSubmit={(event) => {
            event.preventDefault();
            if (seconds === null || !name.trim()) return;
            void act({ kind: "add", name, seconds, sound }).then(() => {
              setName("");
              setAdding(false);
            });
          }}
        >
          <label className="field">
            Nome
            <input
              // biome-ignore lint/a11y/noAutofocus: the form opens on request
              autoFocus
              value={name}
              placeholder="Utito Tempo"
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="field">
            Duração
            <input
              value={duration}
              aria-invalid={seconds === null}
              placeholder="10, 1:30 ou 1:00:00"
              onChange={(event) => setDuration(event.target.value)}
            />
          </label>
          <div className="field">
            Som
            <Segmented
              label="Som do novo timer"
              value={sound}
              options={SOUNDS}
              onChange={(next) => {
                setSound(next);
                void act({ kind: "preview", sound: next });
              }}
            />
          </div>
          <div className="row-actions end">
            <button
              type="button"
              className="button ghost"
              onClick={() => setAdding(false)}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="button primary"
              disabled={!name.trim() || seconds === null}
            >
              Criar timer
            </button>
          </div>
        </form>
      )}

      <section className="card table-card" aria-label="Timers">
        {view.timers.length === 0 ? (
          <p className="empty">
            Nenhum timer ainda. Crie um para um cooldown, o prey ou o que quiser
            acompanhar.
          </p>
        ) : (
          <table className="timers">
            <thead>
              <tr>
                <th>Nome</th>
                <th>Duração</th>
                <th>Som</th>
                <th>Atalho</th>
                <th>Agora</th>
                <th>
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {view.timers.map((timer) => (
                <tr key={timer.id}>
                  <td>
                    <strong>{timer.name}</strong>
                  </td>
                  <td className="mono">{formatClock(timer.seconds * 1000)}</td>
                  <td>
                    <span className="sound-cell">
                      <select
                        aria-label={`Som de ${timer.name}`}
                        value={timer.sound}
                        onChange={(event) =>
                          act({
                            kind: "edit",
                            id: timer.id,
                            sound: event.target.value as TimerSound,
                          })
                        }
                      >
                        {SOUNDS.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Ouvir o som de ${timer.name}`}
                        onClick={() =>
                          act({ kind: "preview", sound: timer.sound })
                        }
                      >
                        <Icon name="volume" size={14} />
                      </button>
                    </span>
                  </td>
                  <td>
                    <HotkeyInput
                      label={`Atalho de ${timer.name}`}
                      value={timer.hotkey}
                      taken={owners}
                      onChange={(hotkey) =>
                        act({ kind: "setHotkey", id: timer.id, hotkey })
                      }
                    />
                  </td>
                  <td>
                    <Progress timer={timer} />
                  </td>
                  <td>
                    <span className="row-actions end">
                      <button
                        type="button"
                        className={`icon-button${timer.state === "running" ? " primary" : ""}`}
                        aria-label={`${timer.state === "running" ? "Pausar" : "Iniciar"} ${timer.name}`}
                        onClick={() => act({ kind: "toggle", id: timer.id })}
                      >
                        <Icon
                          name={timer.state === "running" ? "pause" : "play"}
                          size={14}
                        />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Zerar ${timer.name}`}
                        onClick={() => act({ kind: "reset", id: timer.id })}
                      >
                        <Icon name="reset" size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Remover ${timer.name}`}
                        onClick={() => act({ kind: "remove", id: timer.id })}
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <div className="two-up">
        <section className="card">
          <label className="field">
            Volume dos timers
            <input
              type="range"
              min={0}
              max={100}
              value={view.volume}
              onChange={(event) =>
                act({ kind: "settings", volume: Number(event.target.value) })
              }
            />
          </label>
          <p className="footnote">
            O som toca mesmo com o companion fechado na bandeja.
          </p>
        </section>
        <section className="card">
          <div className="field">
            Apertar o atalho de um timer que está rodando
            <Segmented
              label="Atalho de um timer rodando"
              value={view.restart ? "restart" : "pause"}
              options={[
                { value: "restart", label: "Reinicia" },
                { value: "pause", label: "Pausa" },
              ]}
              onChange={(choice) =>
                act({ kind: "settings", restart: choice === "restart" })
              }
            />
          </div>
          <p className="footnote">
            O atalho é registrado no Windows. Ele não lê nem repete teclas no
            Tibia, e o timer nunca começa sozinho.
          </p>
        </section>
      </div>
    </>
  );
}
