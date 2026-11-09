import { useState } from "react";
import {
  type MirrorAction,
  type MirrorsView,
  mirrorCommands,
  useMirrors,
} from "../lib/companion";

/** The Mirrors card in the main window: areas, presets and the switches. */
export function Mirrors() {
  const [view, setView] = useMirrors();
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  if (!view) return null;
  const active = view.presets.find((preset) => preset.id === view.active);

  async function act(action: MirrorAction) {
    setError(null);
    try {
      setView(await mirrorCommands.act(action));
    } catch (reason) {
      setError(String(reason));
    }
  }

  async function newArea() {
    setError(null);
    try {
      await mirrorCommands.openPicker();
    } catch (reason) {
      setError(String(reason));
    }
  }

  return (
    <section className="card">
      <h2 className="card-title">
        Mirrors
        <span className="count">
          {active?.areas.length ?? 0} em {active?.name}
        </span>
      </h2>
      <p className="muted">
        Janelas pequenas com um recorte do Tibia. Só imagem: nada é lido, salvo
        ou enviado.
      </p>
      {!view.tibiaFound && (
        <p className="notice">Abra o Tibia para criar e ver os mirrors.</p>
      )}

      <PresetBar view={view} act={act} />

      {active?.areas.length === 0 && (
        <p className="empty">Nenhuma área ainda. Crie a primeira.</p>
      )}
      <ul className="players">
        {active?.areas.map((area) => (
          <li key={area.id}>
            <span className="transfer-who">
              <span>{area.name}</span>
              <code>
                {area.crop.w}×{area.crop.h} · {area.scale}×
              </code>
            </span>
            <span className="row-actions">
              <select
                aria-label={`Tamanho de ${area.name}`}
                value={area.scale}
                onChange={(event) =>
                  act({
                    kind: "editArea",
                    presetId: active.id,
                    areaId: area.id,
                    scale: Number(event.target.value),
                  })
                }
              >
                <option value={1}>1×</option>
                <option value={2}>2×</option>
                <option value={3}>3×</option>
              </select>
              <button
                className="link danger"
                onClick={() =>
                  act({
                    kind: "removeArea",
                    presetId: active.id,
                    areaId: area.id,
                  })
                }
              >
                Remover
              </button>
            </span>
          </li>
        ))}
      </ul>

      <div className="actions">
        <button
          className="button ghost"
          onClick={() => act({ kind: "setHidden", hidden: !view.hidden })}
        >
          {view.hidden ? "Mostrar todos" : "Esconder todos"}
        </button>
        <button
          className="button ghost"
          onClick={() => act({ kind: "setLocked", locked: !view.locked })}
        >
          {view.locked ? "Destravar" : "Travar"}
        </button>
        <button
          className="button primary"
          disabled={!view.tibiaFound}
          onClick={newArea}
        >
          Nova área
        </button>
      </div>

      <details className="advanced">
        <summary>Presets</summary>
        <div className="name-field">
          <div className="field-row">
            <input
              aria-label="Nome do novo preset"
              placeholder="Boss"
              value={newName}
              maxLength={40}
              onChange={(event) => setNewName(event.target.value)}
            />
            <button
              className="button ghost"
              disabled={!newName.trim()}
              onClick={() =>
                act({ kind: "createPreset", name: newName }).then(() =>
                  setNewName(""),
                )
              }
            >
              Criar preset
            </button>
          </div>
          {active && (
            <div className="row-actions">
              <button
                className="link"
                onClick={() => act({ kind: "duplicatePreset", id: active.id })}
              >
                Duplicar
              </button>
              <button
                className="link"
                onClick={() => {
                  const name = window.prompt("Novo nome", active.name);
                  if (name) act({ kind: "renamePreset", id: active.id, name });
                }}
              >
                Renomear
              </button>
              <button
                className="link danger"
                onClick={() => act({ kind: "deletePreset", id: active.id })}
              >
                Excluir
              </button>
            </div>
          )}
          {active && (
            <label className="field">
              Atalho do preset
              <input
                placeholder="Ctrl+Alt+1"
                defaultValue={active.hotkey ?? ""}
                key={active.id}
                onBlur={(event) =>
                  act({
                    kind: "setHotkey",
                    id: active.id,
                    hotkey: event.target.value.trim() || null,
                  })
                }
              />
            </label>
          )}
        </div>
      </details>

      {error && <p className="negative">{error}</p>}
      <p className="footnote">
        Se a janela do Tibia mudar de tamanho, as áreas podem sair do lugar:
        crie de novo ou ajuste em "Nova área".
      </p>
    </section>
  );
}

function PresetBar({
  view,
  act,
}: {
  view: MirrorsView;
  act: (action: MirrorAction) => void;
}) {
  if (view.presets.length < 2) return null;
  return (
    <div className="segmented" role="radiogroup" aria-label="Preset ativo">
      {view.presets.map((preset) => (
        <button
          key={preset.id}
          role="radio"
          aria-checked={preset.id === view.active}
          className={preset.id === view.active ? "on" : ""}
          onClick={() => act({ kind: "activate", id: preset.id })}
        >
          {preset.name}
        </button>
      ))}
    </div>
  );
}
