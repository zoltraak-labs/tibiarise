import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import type { UiState } from "../../lib/companion";
import { HotkeyInput } from "../hotkey-input";
import { PageHeader } from "../ui";
import { useSaveHotkeys } from "./settings";

type SnapResult = { ok: boolean; message: string };

type Props = {
  state: UiState;
  onState: (state: UiState) => void;
  owners: Map<string, string>;
};

export function SnapPage({ state, onState, owners }: Props) {
  const [last, setLast] = useState<SnapResult | null>(null);
  const save = useSaveHotkeys(state, onState);

  useEffect(() => {
    const unlisten = listen<SnapResult>("snap-result", (event) =>
      setLast(event.payload),
    );
    return () => {
      unlisten.then((stop) => stop());
    };
  }, []);

  return (
    <>
      <PageHeader
        title="Snap"
        lead="Tire o screenshot no Tibia como sempre e aperte o atalho: a imagem vai para a área de transferência, pronta para colar no Discord."
      />
      <div className="two-up">
        <section className="card">
          <h2 className="card-title">Copiar o screenshot</h2>
          <p className="muted">
            Copia o último screenshot que o Tibia salvou, inteiro.
          </p>
          <HotkeyInput
            label="Atalho do Snap"
            value={state.snapHotkey || null}
            taken={owners}
            onChange={(value) => save({ snap: value ?? "" })}
          />
        </section>
        <section className="card">
          <h2 className="card-title">Recortar uma área</h2>
          <p className="muted">
            Abre o screenshot numa tela escura. Arraste só a parte que quer
            copiar.
          </p>
          <HotkeyInput
            label="Atalho do Snap com recorte"
            value={state.snapRegionHotkey || null}
            taken={owners}
            onChange={(value) => save({ snapRegion: value ?? "" })}
          />
        </section>
      </div>
      {last && (
        <p className={`notice${last.ok ? "" : " warn"}`}>{last.message}</p>
      )}
      <p className="footnote">
        O Snap só usa a imagem que o Tibia já salvou na pasta de screenshots.
        Ele nunca captura a tela, e nada é guardado ou enviado.
      </p>
    </>
  );
}
