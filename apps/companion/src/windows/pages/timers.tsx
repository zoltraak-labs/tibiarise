import { useState } from "react";
import {
  formatClock,
  type MirrorsView,
  mirrorCommands,
  type TimerAction,
  type TimerRow,
  type TimerSound,
  type TimersView,
  timerCommands,
  timerLook,
} from "../../lib/companion";
import { countdownText, durationText, parseTimer } from "../../lib/timer-text";
import { HotkeyInput } from "../hotkey-input";
import { Icon, PageHeader, Segmented } from "../ui";

const SOUNDS: { value: TimerSound; label: string }[] = [
  { value: "bell", label: "Sino" },
  { value: "double", label: "Duplo" },
  { value: "low", label: "Grave" },
  { value: "voice", label: "Voz" },
];

/** Durations from TibiaWiki, 2026-12. */
const READY: [string, number][] = [
  ["Utito Tempo", 10],
  ["Utani Gran Hur", 21],
  ["Utamo Vita", 180],
  ["Ring of Healing", 450],
  ["Stealth Ring", 600],
  ["Life Ring", 1200],
  ["Boss", 72_000],
];

type Props = {
  view: TimersView | null;
  setView: (view: TimersView) => void;
  mirrors: MirrorsView | null;
  owners: Map<string, string>;
};

export function TimersPage({ view, setView, mirrors, owners }: Props) {
  const [text, setText] = useState("");
  const [hotkey, setHotkey] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!view) return null;
  const parsed = parseTimer(text);

  async function act(action: TimerAction) {
    setError(null);
    try {
      setView(await timerCommands.act(action));
    } catch (reason) {
      setError(String(reason));
      throw reason;
    }
  }

  const ready = READY.filter(
    ([name]) => !view.timers.some((timer) => timer.name === name),
  );

  return (
    <>
      <PageHeader title="Timers">
        <button
          type="button"
          className="button ghost"
          disabled={!mirrors?.tibiaFound}
          title={mirrors?.tibiaFound ? undefined : "Abra o Tibia primeiro"}
          onClick={() =>
            mirrorCommands
              .openEditor()
              .catch((reason) => setError(String(reason)))
          }
        >
          Mover na tela
        </button>
      </PageHeader>
      {error && <p className="notice warn">{error}</p>}

      <form
        className="card quick"
        onSubmit={(event) => {
          event.preventDefault();
          if (!parsed) return;
          void act({
            kind: "add",
            name: parsed.name || `Timer ${view.timers.length + 1}`,
            seconds: parsed.seconds,
            sound: "bell",
            hotkey,
          }).then(() => {
            setText("");
            setHotkey(null);
          });
        }}
      >
        <div className="quick-line">
          <input
            aria-label="Nome e tempo do novo timer"
            placeholder="Nome e tempo: Utito Tempo 10s"
            autoComplete="off"
            maxLength={60}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <HotkeyInput
            label="Tecla do novo timer"
            value={hotkey}
            taken={owners}
            onChange={setHotkey}
          />
          <button type="submit" className="button primary" disabled={!parsed}>
            Criar
          </button>
        </div>
        <p className="muted">
          {parsed
            ? `${parsed.name || "Timer"}, ${durationText(parsed.seconds)}. `
            : text.trim()
              ? "Falta o tempo no final: 10s, 1:30, 20min, 2h. "
              : ""}
          {(parsed || !text.trim()) &&
            !hotkey &&
            "A tecla pode ser a mesma da magia: o Tibia também recebe."}
        </p>
        {ready.length > 0 && (
          <div className="chips">
            {ready.map(([name, seconds]) => (
              <button
                key={name}
                type="button"
                className="chip"
                onClick={() => setText(`${name} ${durationText(seconds)}`)}
              >
                {name}
                <span className="mono">{durationText(seconds)}</span>
              </button>
            ))}
          </div>
        )}
      </form>

      {view.timers.length === 0 ? (
        <p className="empty">
          Nenhum timer ainda. Escreva um acima ou escolha um pronto.
        </p>
      ) : (
        <ul className="timer-list">
          {view.timers.map((timer) => (
            <Timer
              key={timer.id}
              timer={timer}
              mirrors={mirrors}
              owners={owners}
              act={act}
              open={open === timer.id}
              onOpen={() => setOpen(open === timer.id ? null : timer.id)}
            />
          ))}
        </ul>
      )}

      <dl className="options">
        <dt>Na tela do jogo</dt>
        <dd>
          <Segmented
            label="Como os timers aparecem na tela"
            value={view.numbersOnly ? "numbers" : "bars"}
            options={[
              { value: "bars", label: "Barras" },
              { value: "numbers", label: "Só números" },
            ]}
            onChange={(choice) =>
              act({ kind: "settings", numbersOnly: choice === "numbers" })
            }
          />
        </dd>
        <dt>Tecla de um timer rodando</dt>
        <dd>
          <Segmented
            label="Tecla de um timer rodando"
            value={view.restart ? "restart" : "pause"}
            options={[
              { value: "restart", label: "Reinicia" },
              { value: "pause", label: "Pausa" },
            ]}
            onChange={(choice) =>
              act({ kind: "settings", restart: choice === "restart" })
            }
          />
        </dd>
        <dt>Volume</dt>
        <dd>
          <input
            type="range"
            aria-label="Volume dos timers"
            min={0}
            max={100}
            value={view.volume}
            onChange={(event) =>
              act({ kind: "settings", volume: Number(event.target.value) })
            }
          />
        </dd>
      </dl>
      <p className="footnote">
        Teclas sem Ctrl ou Alt só valem com o Tibia na frente. O timer começa
        pela tecla, mesmo que a magia falhe: o companion não lê o jogo.
      </p>
    </>
  );
}

function Timer({
  timer,
  mirrors,
  owners,
  act,
  open,
  onOpen,
}: {
  timer: TimerRow;
  mirrors: MirrorsView | null;
  owners: Map<string, string>;
  act: (action: TimerAction) => Promise<void>;
  open: boolean;
  onOpen: () => void;
}) {
  const look = timerLook(timer);
  const running = timer.state === "running";
  const every = mirrors?.presets.flatMap((preset) => preset.areas) ?? [];
  const joined = every.find((area) => area.id === timer.area);
  const current =
    mirrors?.presets.find((preset) => preset.id === mirrors.active)?.areas ??
    [];
  const places = [
    { value: "", label: "Na lista" },
    ...[
      ...current,
      ...(joined && !current.includes(joined) ? [joined] : []),
    ].map((area) => ({ value: area.id, label: `Em ${area.name}` })),
  ];
  const detail = [
    durationText(timer.seconds),
    joined && `no mirror ${joined.name}`,
    timer.repeat && "repete",
  ].filter(Boolean);
  const edit = (change: Extract<TimerAction, { kind: "edit" }>["change"]) =>
    act({ kind: "edit", id: timer.id, change });

  return (
    <li className={look.tone}>
      <div className="timer-line">
        <button
          type="button"
          className="timer-go"
          aria-label={`${running ? "Pausar" : "Iniciar"} ${timer.name}`}
          onClick={() => act({ kind: "toggle", id: timer.id })}
        >
          <Icon name={running ? "pause" : "play"} size={16} />
        </button>
        <span className="mirror-text">
          <strong>{timer.name}</strong>
          <span className="muted">{detail.join(", ")}</span>
        </span>
        <span className="timer-left mono">
          {look.tone === "done"
            ? "acabou"
            : timer.state === "stopped"
              ? formatClock(timer.seconds * 1000)
              : countdownText(look.left)}
        </span>
        <HotkeyInput
          label={`Tecla de ${timer.name}`}
          value={timer.hotkey}
          taken={owners}
          onChange={(hotkey) =>
            act({ kind: "setHotkey", id: timer.id, hotkey })
          }
        />
        <button
          type="button"
          className="icon-button"
          aria-expanded={open}
          aria-label={`Opções de ${timer.name}`}
          onClick={onOpen}
        >
          <Icon name="more" size={16} />
        </button>
      </div>
      <div className="timer-track">
        <i
          style={{
            width: timer.state === "stopped" ? 0 : `${look.share * 100}%`,
          }}
        />
      </div>
      {open && (
        <dl className="options">
          <dt>Som no fim</dt>
          <dd>
            <Segmented
              label={`Som de ${timer.name}`}
              value={timer.sound}
              options={SOUNDS}
              onChange={(sound) =>
                edit({ sound }).then(() => act({ kind: "preview", sound }))
              }
            />
          </dd>
          <dt>Avisar antes</dt>
          <dd>
            <Segmented
              label={`Aviso de ${timer.name}`}
              value={timer.warn}
              options={[
                { value: 0, label: "Não" },
                { value: 3, label: "3s" },
                { value: 5, label: "5s" },
                { value: 10, label: "10s" },
              ]}
              onChange={(warn) => edit({ warn })}
            />
          </dd>
          <dt>Repetir sozinho</dt>
          <dd>
            <Segmented
              label={`Repetição de ${timer.name}`}
              value={timer.repeat ? "yes" : "no"}
              options={[
                { value: "no", label: "Não" },
                { value: "yes", label: "Sim" },
              ]}
              onChange={(choice) => edit({ repeat: choice === "yes" })}
            />
          </dd>
          {places.length > 1 && (
            <>
              <dt>Mostrar</dt>
              <dd>
                <Segmented
                  label={`Onde ${timer.name} aparece`}
                  value={joined ? joined.id : ""}
                  options={places}
                  onChange={(area) => edit({ area })}
                />
              </dd>
            </>
          )}
          <dt className="sr-only">Ações</dt>
          <dd>
            <button
              type="button"
              className="button ghost small"
              onClick={() => act({ kind: "reset", id: timer.id })}
            >
              Zerar
            </button>
            <button
              type="button"
              className="button ghost small danger"
              onClick={() => act({ kind: "remove", id: timer.id })}
            >
              Excluir timer
            </button>
          </dd>
        </dl>
      )}
    </li>
  );
}
