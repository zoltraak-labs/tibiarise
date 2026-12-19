import {
  commands,
  eventLabels,
  formatClock,
  formatTime,
  isToday,
  type LiveView,
  type MirrorsView,
  type TimersView,
  type UiState,
} from "../../lib/companion";
import { keycaps } from "../../lib/hotkey";
import {
  petReaction,
  petStrip,
  Sprite,
  usePetNow,
  useShowPet,
} from "../../lib/riselings";
import { Backfill } from "../backfill";
import type { PageId } from "../status";
import { PageHeader, Toggle } from "../ui";

const statusText = {
  queued: "na fila",
  sent: "enviado",
  rejected: "recusado",
};

function Hint({ state }: { state: UiState }) {
  if (state.hint === "noFolder") {
    return (
      <div className="notice warn">
        <strong>Pasta de screenshots não encontrada.</strong> Escolha a pasta{" "}
        <code>screenshots</code> do Tibia em Configurações. Ela só existe depois
        que o cliente salva o primeiro screenshot.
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
        Sem conexão com o tibiarise. Os eventos ficam na fila e são enviados
        quando a conexão voltar.
      </div>
    );
  }
  return null;
}

type Props = {
  state: UiState;
  onState: (state: UiState) => void;
  mirrors: MirrorsView | null;
  /** Null while Party Live is off for this player. */
  live: LiveView | null;
  timers: TimersView | null;
  go: (page: PageId) => void;
};

export function HomePage({ state, onState, mirrors, live, timers, go }: Props) {
  const [showPet] = useShowPet();
  const now = usePetNow();
  const pet = state.account?.pet ?? null;
  const today = state.recent.filter((event) => isToday(event.occurredAt));
  const characters = state.account?.characters ?? [];

  const preset = mirrors?.presets.find((item) => item.id === mirrors.active);
  const party = state.account?.parties.find(
    (item) => item.id === live?.partyId,
  );
  const online = live?.members.filter((m) => m.status === "online") ?? [];
  const dropped = live?.members.filter((m) => m.status === "offline") ?? [];
  const running = timers?.timers.filter((t) => t.state === "running") ?? [];
  const next = [...running].sort(
    (a, b) => (a.remainingMs ?? 0) - (b.remainingMs ?? 0),
  )[0];

  return (
    <>
      <PageHeader title="Início" lead="Tudo que está ligado agora, num olhar.">
        <Toggle
          label="Enviando screenshots"
          checked={!state.paused}
          onChange={(on) => commands.setPaused(!on).then(onState)}
        />
      </PageHeader>

      <Hint state={state} />

      {state.unverified.map((name) => (
        <div className="notice warn" key={name}>
          <strong>{name}</strong> não é um personagem verificado na sua conta,
          então os eventos dele não aparecem no perfil.{" "}
          <button
            type="button"
            className="link"
            onClick={() => commands.openSite("/dashboard/characters")}
          >
            Verificar personagem
          </button>
        </div>
      ))}

      <Backfill state={state} onState={onState} />

      <div className="tiles">
        <button type="button" className="tile" onClick={() => go("mirrors")}>
          <span className="tile-label">Mirrors</span>
          <strong className="tile-value">{preset?.name ?? "Nenhum"}</strong>
          <span className="tile-detail">
            {mirrors?.hidden
              ? "Escondidos"
              : `${preset?.areas.length ?? 0} ${preset?.areas.length === 1 ? "mirror" : "mirrors"}`}
          </span>
        </button>
        {live && (
          <button type="button" className="tile" onClick={() => go("party")}>
            <span className="tile-label">Party Live</span>
            <strong className="tile-value">
              {party
                ? `${online.length} de ${live?.members.length ?? 0} online`
                : "Desligado"}
            </strong>
            <span
              className={`tile-detail${dropped.length ? " warn-text" : ""}`}
            >
              {party
                ? dropped.length
                  ? `${dropped.map((m) => m.name).join(", ")} caiu`
                  : party.name
                : "Escolha uma party"}
            </span>
          </button>
        )}
        <button type="button" className="tile" onClick={() => go("timers")}>
          <span className="tile-label">Timers</span>
          <strong className="tile-value mono">
            {next ? formatClock(next.remainingMs ?? 0) : "—"}
          </strong>
          <span className="tile-detail">
            {next
              ? `${next.name} · ${running.length} rodando`
              : `${timers?.timers.length ?? 0} criados`}
          </span>
        </button>
        <button type="button" className="tile" onClick={() => go("snap")}>
          <span className="tile-label">Snap</span>
          <strong className="tile-value">
            {state.snapHotkey ? (
              <span className="keycaps">
                {keycaps(state.snapHotkey).map((key) => (
                  <kbd key={key} className="keycap">
                    {key}
                  </kbd>
                ))}
              </span>
            ) : (
              "Sem atalho"
            )}
          </strong>
          <span className="tile-detail">Screenshot para o clipboard</span>
        </button>
      </div>

      <section className="characters" aria-label="Seus personagens">
        <h2 className="card-title">Seus personagens</h2>
        {characters.length === 0 ? (
          <p className="empty">
            Nenhum personagem verificado.{" "}
            <button
              type="button"
              className="link"
              onClick={() => commands.openSite("/dashboard/characters")}
            >
              Verificar no tibiarise
            </button>
          </p>
        ) : (
          <div className="character-cards">
            {characters.map((character) => (
              <button
                key={character.name}
                type="button"
                className="character-card"
                title={`Abrir ${character.name} no tibiarise`}
                onClick={() =>
                  commands.openSite(
                    `/character/${encodeURIComponent(character.name)}`,
                  )
                }
              >
                <strong>{character.name}</strong>
                <span className="tile-detail">
                  Lv {character.level}
                  {character.vocation ? ` · ${character.vocation}` : ""} ·{" "}
                  {character.world}
                </span>
                <span className="character-open">Abrir no site ↗</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="home-grid">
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

        {pet && showPet && (
          <section className="card pet-card" aria-label="Seu pet">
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
      </div>

      {state.ocrEngines.length === 0 && (
        <div className="notice">
          A leitura de nomes não está disponível neste computador. Os eventos
          são enviados sem o nome do achievement ou da criatura.
        </div>
      )}
    </>
  );
}
