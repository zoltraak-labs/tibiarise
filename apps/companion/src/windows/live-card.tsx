import { liveCommands, type UiState, useLive } from "../lib/companion";

/** The Party Live card in the main window: pick a party and the alert. */
export function LiveCard({ state }: { state: UiState }) {
  const [view, setView] = useLive();
  const parties = state.account?.parties ?? [];
  if (!view) return null;

  const set = async (patch: Parameters<typeof liveCommands.set>[0]) =>
    setView(await liveCommands.set(patch));

  return (
    <section className="card">
      <h2 className="card-title">Party Live</h2>
      <p className="muted">
        Mostra quem da sua party está conectado e avisa com um som quando alguém
        cai. Cada pessoa precisa do companion aberto.
      </p>

      <label className="field">
        Party no overlay
        <select
          value={view.partyId ?? ""}
          onChange={(event) => set({ partyId: event.target.value || null })}
        >
          <option value="">Desligado</option>
          {parties.map((party) => (
            <option key={party.id} value={party.id}>
              {party.name}
            </option>
          ))}
        </select>
      </label>

      <label className="row toggle-row">
        <span>
          <span className="row-label">Avisar que estou online</span>
          <span className="row-detail">
            Sua party vê só se você está logado e com qual personagem.
          </span>
        </span>
        <input
          type="checkbox"
          className="switch"
          checked={view.share}
          onChange={(event) => set({ share: event.target.checked })}
        />
      </label>

      {view.partyId && (
        <>
          <label className="row toggle-row">
            <span className="row-label">Som quando alguém cai</span>
            <input
              type="checkbox"
              className="switch"
              checked={view.alert}
              onChange={(event) => set({ alert: event.target.checked })}
            />
          </label>
          <label className="field">
            Volume ({view.volume})
            <input
              type="range"
              min={0}
              max={100}
              value={view.volume}
              onChange={(event) => set({ volume: Number(event.target.value) })}
            />
          </label>
          <label className="field">
            Transparência ({view.opacity}%)
            <input
              type="range"
              min={30}
              max={100}
              value={view.opacity}
              onChange={(event) => set({ opacity: Number(event.target.value) })}
            />
          </label>
          <label className="field">
            Tolerância antes do aviso
            <select
              value={view.graceSecs}
              onChange={(event) =>
                set({ graceSecs: Number(event.target.value) })
              }
            >
              {[0, 3, 5, 10, 20].map((secs) => (
                <option key={secs} value={secs}>
                  {secs === 0 ? "Avisar na hora" : `${secs} s`}
                </option>
              ))}
            </select>
          </label>
          <div className="actions">
            <button
              className="button ghost"
              onClick={() => set({ locked: !view.locked })}
            >
              {view.locked ? "Destravar overlay" : "Travar overlay"}
            </button>
          </div>
          {view.members.some((member) => member.status === "noCompanion") && (
            <p className="footnote">
              "Sem companion": essa pessoa ainda não conectou o app, então o
              site não sabe se ela está online.
            </p>
          )}
        </>
      )}
    </section>
  );
}
