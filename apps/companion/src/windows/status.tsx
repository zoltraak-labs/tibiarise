import { useEffect, useState } from "react";
import {
  commands,
  eventLabels,
  formatTime,
  isToday,
  type UiState,
} from "../lib/companion";
import {
  petReaction,
  petStrip,
  Sprite,
  usePetNow,
  useShowPet,
} from "../lib/riselings";
import { Backfill } from "./backfill";
import { LiveCard } from "./live-card";
import { Mark } from "./mark";
import { Mirrors } from "./mirrors";
import { Snap } from "./snap";
import { TimersCard } from "./timers-card";

type Props = { state: UiState; onState: (state: UiState) => void };

function StatusPill({ state }: { state: UiState }) {
  if (state.paused) return <span className="pill">Pausado</span>;
  if (state.hint === "offline")
    return <span className="pill warn">Offline</span>;
  if (!state.watching) return <span className="pill warn">Sem pasta</span>;
  return (
    <span className="pill live">
      <span className="dot" aria-hidden="true" />
      Observando
    </span>
  );
}

function Hint({ state }: { state: UiState }) {
  if (state.hint === "noFolder") {
    return (
      <div className="notice warn">
        <strong>Pasta de screenshots não encontrada.</strong> Escolha a pasta{" "}
        <code>screenshots</code> do Tibia abaixo. Ela só existe depois que o
        cliente salva o primeiro screenshot.
      </div>
    );
  }
  if (state.hint === "noScreenshots") {
    return (
      <div className="notice">
        <strong>Nenhum screenshot nos últimos 30 minutos.</strong> Nas opções do
        cliente, ative <em>Auto Screenshots</em> e marque level up, achievement,
        boss, bestiary e morte.
      </div>
    );
  }
  if (state.hint === "offline") {
    return (
      <div className="notice warn">
        Sem conexão com o TibiaRise. Os eventos ficam na fila e são enviados
        quando a conexão voltar.
      </div>
    );
  }
  return null;
}

function Toggle({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="row toggle-row">
      <span>
        <span className="row-label">{label}</span>
        <span className="row-detail">{detail}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-checked={checked}
        className="switch"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

const statusText = {
  queued: "na fila",
  sent: "enviado",
  rejected: "recusado",
};

export function Status({ state, onState }: Props) {
  const [autostart, setAutostart] = useState(false);
  useEffect(() => {
    commands.getAutostart().then(setAutostart);
  }, []);

  const [showPet, setShowPet] = useShowPet();
  const now = usePetNow();
  const pet = state.account?.pet ?? null;
  const today = state.recent.filter((event) => isToday(event.occurredAt));
  const characters = state.account?.characters ?? [];

  return (
    <main className="status">
      <header className="brand">
        <Mark />
        <span>TibiaRise Companion</span>
        <StatusPill state={state} />
      </header>

      {pet && showPet && (
        <section className="pet-card" aria-label="Seu pet">
          <Sprite
            strip={petStrip(
              pet,
              petReaction(
                pet,
                state.recent,
                state.hint === "noScreenshots",
                now,
              ),
            )}
            size={64}
            label={pet.name ?? pet.species}
          />
          <div>
            <strong>{pet.name ?? pet.species}</strong>
            <small>
              Pet Lv {pet.level}
              {state.hint === "noScreenshots" ? " · cochilando" : ""}
            </small>
          </div>
        </section>
      )}

      <Hint state={state} />

      {state.unverified.map((name) => (
        <div className="notice warn" key={name}>
          <strong>{name}</strong> não é um personagem verificado na sua conta,
          então os eventos dele não aparecem no perfil.{" "}
          <button
            className="link"
            onClick={() => commands.openSite("/dashboard/characters")}
          >
            Verificar personagem
          </button>
        </div>
      ))}

      <Backfill state={state} onState={onState} />

      <section className="card">
        <h2 className="card-title">
          Hoje
          {state.queueLen > 0 && (
            <span className="count">{state.queueLen} na fila</span>
          )}
        </h2>
        {today.length === 0 ? (
          <p className="empty">
            Nenhum evento ainda. Quando o Tibia salvar um screenshot de level
            up, achievement ou boss, ele aparece aqui.
          </p>
        ) : (
          <ul className="events">
            {today.map((event) => (
              <li
                key={`${event.character}-${event.type}-${event.occurredAt}`}
                className={`event ${event.status}`}
              >
                <time className="mono">{formatTime(event.occurredAt)}</time>
                <span className="event-main">
                  <span className="event-title">
                    {eventLabels[event.type]}
                    {event.name && (
                      <span className="muted"> · {event.name}</span>
                    )}
                  </span>
                  <span className="event-character">{event.character}</span>
                </span>
                <span
                  className="event-status"
                  title={event.reason ?? undefined}
                >
                  {statusText[event.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2 className="card-title">Configurações</h2>
        <div className="row">
          <span>
            <span className="row-label">Pasta de screenshots</span>
            <span className="row-detail mono path" title={state.folder ?? ""}>
              {state.folder ?? "Nenhuma pasta escolhida"}
            </span>
          </span>
          <span className="row-actions">
            {state.folderExists && (
              <button className="button ghost" onClick={commands.openFolder}>
                Abrir
              </button>
            )}
            <button
              className="button ghost"
              onClick={() => commands.chooseFolder().then(onState)}
            >
              Trocar
            </button>
          </span>
        </div>
        <Toggle
          label="Salvar hunts copiadas"
          detail="Ao copiar o Party Hunt Analyser, pergunta se quer salvar a sessão."
          checked={state.clipboardEnabled}
          onChange={(enabled) => commands.setClipboard(enabled).then(onState)}
        />
        {pet && (
          <Toggle
            label="Mostrar o pet"
            detail="Nesta janela. Desligado, aparece só a marca do R."
            checked={showPet}
            onChange={setShowPet}
          />
        )}
        <Toggle
          label="Abrir com o computador"
          detail="Começa minimizado na bandeja."
          checked={autostart}
          onChange={(enabled) =>
            commands.setAutostart(enabled).then(setAutostart)
          }
        />
        <Toggle
          label="Pausar envio"
          detail="Novos screenshots são ignorados enquanto estiver pausado."
          checked={state.paused}
          onChange={(paused) => commands.setPaused(paused).then(onState)}
        />
      </section>

      {state.ocrEngines.length === 0 && (
        <div className="notice">
          A leitura de nomes não está disponível neste computador. Os eventos
          são enviados sem o nome do achievement ou da criatura.
        </div>
      )}

      <LiveCard state={state} />

      <Mirrors />

      <Snap state={state} onState={onState} />

      <TimersCard />

      <footer className="status-footer">
        <span>
          {characters.length > 0
            ? characters.map((character) => character.name).join(", ")
            : "Nenhum personagem verificado"}
        </span>
        <span className="footer-actions">
          <button
            className="link"
            onClick={() => commands.openSite("/dashboard/companion")}
          >
            Abrir no site
          </button>
          <button
            className="link danger"
            onClick={() => commands.disconnect().then(onState)}
          >
            Desconectar
          </button>
        </span>
        <span className="mono faint">v{state.version}</span>
      </footer>
    </main>
  );
}
