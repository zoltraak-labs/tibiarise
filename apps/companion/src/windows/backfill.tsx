import { useState } from "react";
import { commands, type UiState } from "../lib/companion";

type Props = { state: UiState; onState: (state: UiState) => void };

/** The one-time offer to import screenshots saved before pairing. */
export function Backfill({ state, onState }: Props) {
  const [busy, setBusy] = useState(false);

  if (state.backfillProgress) {
    const [done, total] = state.backfillProgress;
    return (
      <section className="card">
        <h2 className="card-title">Importando histórico</h2>
        <progress className="progress" value={done} max={total} />
        <p className="muted mono">
          {done} de {total}
        </p>
      </section>
    );
  }

  const counts = state.backfill;
  if (!counts || counts.length === 0) return null;

  const verified = counts.filter((count) => count.verified);
  const skipped = counts.filter((count) => !count.verified);
  const total = verified.reduce((sum, count) => sum + count.total, 0);

  const answer = (doImport: boolean) => {
    setBusy(true);
    commands
      .answerBackfill(doImport)
      .then(onState)
      .finally(() => setBusy(false));
  };

  return (
    <section className="card accent">
      <h2 className="card-title">Importar o que já aconteceu?</h2>
      <p className="muted">
        Achamos screenshots antigos na pasta. Eles entram na linha do tempo, mas
        não viram alerta na live. Essa pergunta só aparece uma vez.
      </p>
      <ul className="backfill-list">
        {verified.map((count) => (
          <li key={count.name}>
            <span className="row-label">{count.name}</span>
            <span className="mono muted">
              {count.total} eventos · {count.achievements} achievements ·{" "}
              {count.bestiary} bestiary · {count.bosses} bosses
            </span>
          </li>
        ))}
        {skipped.map((count) => (
          <li key={count.name} className="skipped">
            <span className="row-label">{count.name}</span>
            <span className="muted">
              Não verificado · {count.total} eventos ignorados
            </span>
          </li>
        ))}
      </ul>
      <div className="actions">
        <button
          className="button ghost"
          disabled={busy}
          onClick={() => answer(false)}
        >
          Agora não
        </button>
        <button
          className="button primary"
          disabled={busy || total === 0}
          onClick={() => answer(true)}
        >
          Importar {total} eventos
        </button>
      </div>
    </section>
  );
}
