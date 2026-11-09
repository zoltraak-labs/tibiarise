import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import { commands, type UiState } from "../lib/companion";

type SnapResult = { ok: boolean; message: string };

/** The Snap card: the hotkeys and the result of the last press. */
export function Snap({
  state,
  onState,
}: {
  state: UiState;
  onState: (state: UiState) => void;
}) {
  const [last, setLast] = useState<SnapResult | null>(null);
  const [snap, setSnap] = useState(state.snapHotkey);
  const [region, setRegion] = useState(state.snapRegionHotkey);
  const [mirrors, setMirrors] = useState(state.mirrorsHotkey);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unlisten = listen<SnapResult>("snap-result", (event) =>
      setLast(event.payload),
    );
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);

  async function save() {
    setError(null);
    try {
      onState(await commands.setHotkeys(snap, region, mirrors));
    } catch (reason) {
      setError(String(reason));
    }
  }

  return (
    <section className="card">
      <h2 className="card-title">Snap</h2>
      <p className="muted">
        Tire o screenshot no Tibia como sempre e aperte o atalho abaixo: a
        imagem que o cliente salvou vai para a área de transferência, pronta
        para colar no Discord. Com o atalho de recorte, o screenshot abre numa
        tela e você arrasta só a parte que quer copiar. Nada é guardado ou
        enviado.
      </p>
      <div className="field-row">
        <label className="field">
          Atalho do Snap
          <input
            value={snap}
            placeholder="Ctrl+Shift+S"
            onChange={(event) => setSnap(event.target.value)}
            onBlur={save}
          />
        </label>
        <label className="field">
          Snap com recorte
          <input
            value={region}
            placeholder="Ctrl+Shift+D"
            onChange={(event) => setRegion(event.target.value)}
            onBlur={save}
          />
        </label>
        <label className="field">
          Esconder mirrors
          <input
            value={mirrors}
            placeholder="Ctrl+Shift+H"
            onChange={(event) => setMirrors(event.target.value)}
            onBlur={save}
          />
        </label>
      </div>
      {last && (
        <p className={last.ok ? "positive" : "negative"}>{last.message}</p>
      )}
      {error && <p className="negative">{error}</p>}
    </section>
  );
}
