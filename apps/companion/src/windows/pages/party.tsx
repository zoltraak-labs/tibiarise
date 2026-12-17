import { useState } from "react";
import {
  type LivePatch,
  type LiveView,
  liveCommands,
  type UiState,
} from "../../lib/companion";
import { PageHeader, Segmented, Toggle } from "../ui";

const STATUS = {
  online: "Online",
  offline: "Caiu",
  noCompanion: "Sem companion",
};

type Props = {
  state: UiState;
  view: LiveView | null;
  setView: (view: LiveView) => void;
};

export function PartyPage({ state, view, setView }: Props) {
  const [error, setError] = useState<string | null>(null);
  if (!view) return null;
  const parties = state.account?.parties ?? [];
  const party = parties.find((item) => item.id === view.partyId);

  async function set(patch: LivePatch) {
    setError(null);
    try {
      setView(await liveCommands.set(patch));
    } catch (reason) {
      setError(String(reason));
    }
  }

  return (
    <>
      <PageHeader
        title="Party Live"
        lead="Quem da party está conectado, com som quando alguém cai. Cada pessoa precisa do companion aberto."
      />
      {error && <p className="notice warn">{error}</p>}

      <div className="split">
        <section className="card" aria-label="Escolher party">
          <h2 className="card-title">Acompanhar</h2>
          <div className="choice-list" role="radiogroup" aria-label="Party">
            <button
              type="button"
              role="radio"
              aria-checked={!view.partyId}
              className={`choice${view.partyId ? "" : " on"}`}
              onClick={() => set({ partyId: null })}
            >
              <span className="radio" aria-hidden="true" />
              <span className="choice-text">
                <span>Nenhuma</span>
              </span>
            </button>
            {parties.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={item.id === view.partyId}
                className={`choice${item.id === view.partyId ? " on" : ""}`}
                onClick={() => set({ partyId: item.id })}
              >
                <span className="radio" aria-hidden="true" />
                <span className="choice-text">
                  <span>{item.name}</span>
                  <span className="choice-detail">
                    {item.memberCount}{" "}
                    {item.memberCount === 1 ? "membro" : "membros"}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {parties.length === 0 && (
            <p className="empty">
              Você ainda não está em nenhuma party no TibiaRise.
            </p>
          )}

          <div className="settings-block">
            <Toggle
              label="Avisar que estou online"
              detail="Sua party vê só se você está logado e com qual personagem."
              checked={view.share}
              onChange={(share) => set({ share })}
            />
            <Toggle
              label="Lista por cima do Tibia"
              detail="Uma janela pequena com a party, só com o Tibia em primeiro plano."
              checked={view.overlay}
              onChange={(overlay) => set({ overlay })}
            />
            {view.overlay && (
              <Toggle
                label="Travar a lista"
                detail="Fica fixa e o clique passa para o Tibia."
                checked={view.locked}
                onChange={(locked) => set({ locked })}
              />
            )}
            <Toggle
              label="Som quando alguém cai"
              checked={view.alert}
              onChange={(alert) => set({ alert })}
            />
            {view.alert && (
              <label className="field">
                Volume do aviso
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={view.volume}
                  onChange={(event) =>
                    set({ volume: Number(event.target.value) })
                  }
                />
              </label>
            )}
            <div className="field">
              Avisar depois de
              <Segmented
                label="Tolerância antes do aviso"
                value={view.graceSecs}
                options={[
                  { value: 0, label: "Na hora" },
                  { value: 3, label: "3 s" },
                  { value: 5, label: "5 s" },
                  { value: 10, label: "10 s" },
                ]}
                onChange={(graceSecs) => set({ graceSecs })}
              />
            </div>
          </div>
        </section>

        <section className="card" aria-label="Membros">
          <h2 className="card-title">
            {party?.name ?? "Membros"}
            {party && <span className="count">atualiza a cada 2 s</span>}
          </h2>
          {!party ? (
            <p className="empty">
              Escolha uma party ao lado para ver quem está online.
            </p>
          ) : view.error === "notInParty" ? (
            <p className="empty">
              O TibiaRise diz que você não está mais nesta party. Escolha outra
              ao lado.
            </p>
          ) : view.members.length === 0 ? (
            <p className="empty">Carregando a party…</p>
          ) : (
            <ul className="members">
              {view.members.map((member) => (
                <li key={member.name} className={`member ${member.status}`}>
                  <span className="member-dot" aria-hidden="true" />
                  <span className="member-name">
                    <strong>{member.name}</strong>
                    {member.self && <span className="muted"> · você</span>}
                  </span>
                  <span className="member-status">{STATUS[member.status]}</span>
                </li>
              ))}
            </ul>
          )}
          {view.error === "offline" && (
            <p className="notice warn">
              Sem conexão com o TibiaRise. Mostrando o último estado.
            </p>
          )}
          {view.members.some((member) => member.status === "noCompanion") && (
            <p className="footnote">
              "Sem companion": essa pessoa ainda não conectou o app, então o
              site não sabe se ela está online.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
