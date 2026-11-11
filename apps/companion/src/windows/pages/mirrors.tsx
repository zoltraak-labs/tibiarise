import { useState } from "react";
import {
  commands,
  type MirrorAction,
  type MirrorArea,
  type MirrorsView,
  mirrorCommands,
  type UiState,
} from "../../lib/companion";
import { HotkeyInput } from "../hotkey-input";
import { Icon, PageHeader, Segmented, Toggle } from "../ui";

type Props = {
  view: MirrorsView | null;
  setView: (view: MirrorsView) => void;
  state: UiState;
  onState: (state: UiState) => void;
  owners: Map<string, string>;
};

const SCALES = [
  { value: 1, label: "1×" },
  { value: 2, label: "2×" },
  { value: 3, label: "3×" },
];

/** The window size: the one dragged by hand, or the crop times the scale. */
function mirrorSize(area: MirrorArea): [number, number] {
  return area.size ?? [area.crop.w * area.scale, area.crop.h * area.scale];
}

export function MirrorsPage({ view, setView, state, onState, owners }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [newPreset, setNewPreset] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);

  if (!view) return null;
  const active = view.presets.find((preset) => preset.id === view.active);

  async function act(action: MirrorAction) {
    setError(null);
    try {
      setView(await mirrorCommands.act(action));
    } catch (reason) {
      setError(String(reason));
      throw reason;
    }
  }

  async function openPicker() {
    setError(null);
    try {
      await mirrorCommands.openPicker();
    } catch (reason) {
      setError(String(reason));
    }
  }

  return (
    <>
      <PageHeader
        title="Mirrors"
        lead="Recortes do Tibia em janelas pequenas. Só imagem: nada é lido, salvo ou enviado."
      >
        <button
          type="button"
          className={`button ghost${view.locked ? " pressed" : ""}`}
          aria-pressed={view.locked}
          onClick={() => act({ kind: "setLocked", locked: !view.locked })}
        >
          {view.locked ? "Destravar posição" : "Travar posição"}
        </button>
        <button
          type="button"
          className="button ghost"
          onClick={() => act({ kind: "setHidden", hidden: !view.hidden })}
        >
          {view.hidden ? "Mostrar todos" : "Esconder todos"}
        </button>
        <button
          type="button"
          className="button primary"
          disabled={!view.tibiaFound}
          title={view.tibiaFound ? undefined : "Abra o Tibia primeiro"}
          onClick={openPicker}
        >
          <Icon name="plus" size={16} />
          Nova área
        </button>
      </PageHeader>

      {!view.tibiaFound && (
        <div className="notice">
          Abra o Tibia e entre num personagem para criar ou ajustar áreas. Os
          mirrors voltam sozinhos quando o Tibia abrir.
        </div>
      )}
      {error && <p className="notice warn">{error}</p>}

      <div className="split">
        <section className="card presets" aria-label="Presets">
          <h2 className="card-title">
            Presets
            <button
              type="button"
              className="icon-button"
              aria-label="Novo preset"
              onClick={() => setNewPreset("")}
            >
              <Icon name="plus" size={14} />
            </button>
          </h2>
          {newPreset !== null && (
            <form
              className="inline-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (newPreset.trim())
                  void act({ kind: "createPreset", name: newPreset }).then(() =>
                    setNewPreset(null),
                  );
              }}
            >
              <input
                // biome-ignore lint/a11y/noAutofocus: the field opens on request
                autoFocus
                aria-label="Nome do novo preset"
                placeholder="Boss"
                maxLength={40}
                value={newPreset}
                onChange={(event) => setNewPreset(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setNewPreset(null);
                }}
              />
              <button type="submit" className="button primary small">
                Criar
              </button>
            </form>
          )}
          <div
            className="preset-list"
            role="radiogroup"
            aria-label="Preset ativo"
          >
            {view.presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={preset.id === view.active}
                className={`preset${preset.id === view.active ? " on" : ""}`}
                onClick={() => act({ kind: "activate", id: preset.id })}
              >
                <span className="preset-name">{preset.name}</span>
                <span className="preset-detail">
                  {preset.areas.length}{" "}
                  {preset.areas.length === 1 ? "área" : "áreas"}
                  {preset.id === view.active ? " · ativo" : ""}
                </span>
              </button>
            ))}
          </div>
          {active && (
            <div className="preset-tools">
              <span className="field-label">Atalho para ativar</span>
              <HotkeyInput
                label={`Atalho do preset ${active.name}`}
                value={active.hotkey}
                taken={owners}
                onChange={(hotkey) =>
                  act({ kind: "setHotkey", id: active.id, hotkey })
                }
              />
              {renaming === null ? (
                <div className="row-actions">
                  <button
                    type="button"
                    className="button ghost small"
                    onClick={() => setRenaming(active.name)}
                  >
                    Renomear
                  </button>
                  <button
                    type="button"
                    className="button ghost small"
                    onClick={() =>
                      act({ kind: "duplicatePreset", id: active.id })
                    }
                  >
                    Duplicar
                  </button>
                  {view.presets.length > 1 && (
                    <button
                      type="button"
                      className="button ghost small danger"
                      onClick={() =>
                        act({ kind: "deletePreset", id: active.id })
                      }
                    >
                      Excluir
                    </button>
                  )}
                </div>
              ) : (
                <form
                  className="inline-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (renaming.trim())
                      void act({
                        kind: "renamePreset",
                        id: active.id,
                        name: renaming,
                      }).then(() => setRenaming(null));
                  }}
                >
                  <input
                    // biome-ignore lint/a11y/noAutofocus: the field opens on request
                    autoFocus
                    aria-label="Novo nome do preset"
                    maxLength={40}
                    value={renaming}
                    onChange={(event) => setRenaming(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setRenaming(null);
                    }}
                  />
                  <button type="submit" className="button primary small">
                    Salvar
                  </button>
                </form>
              )}
            </div>
          )}
        </section>

        <section className="stack" aria-label="Áreas do preset">
          <div className="card">
            <Toggle
              label="Mostrar só com o Tibia em primeiro plano"
              detail="Trocou para o navegador ou o Discord, os mirrors e a party somem. Voltou para o Tibia, aparecem."
              checked={state.overlaysFollowTibia}
              onChange={(follow) =>
                commands.setOverlaysFollow(follow).then(onState)
              }
            />
            <p className="footnote">
              {view.locked
                ? "Travados: os mirrors ficam fixos e o clique passa direto para o Tibia, como se eles não estivessem ali."
                : "Destravados: arraste cada mirror para onde quiser (por exemplo, perto do personagem), puxe as bordas para deixar do tamanho exato e depois trave."}
            </p>
          </div>

          {active && active.areas.length === 0 ? (
            <div className="card empty-card">
              <p className="empty">
                Nenhuma área neste preset. Clique em <strong>Nova área</strong>,
                arraste um retângulo por cima do Tibia (o colar, o anel, um
                ícone de magia) e dê um nome.
              </p>
            </div>
          ) : (
            <div className="area-grid">
              {active?.areas.map((area) => (
                <article key={area.id} className="card area">
                  <div className="area-preview" aria-hidden="true">
                    <span
                      style={{
                        width: Math.min(96, mirrorSize(area)[0]),
                        height: Math.min(96, mirrorSize(area)[1]),
                      }}
                    />
                  </div>
                  <div className="area-head">
                    <strong>{area.name}</strong>
                    <span
                      className="mono muted"
                      title={area.size ? "Tamanho ajustado à mão" : undefined}
                    >
                      {mirrorSize(area)[0]}×{mirrorSize(area)[1]}
                    </span>
                  </div>
                  <Segmented
                    label={`Tamanho de ${area.name}`}
                    value={area.size ? 0 : area.scale}
                    options={SCALES}
                    onChange={(scale) =>
                      act({
                        kind: "editArea",
                        presetId: active.id,
                        areaId: area.id,
                        scale,
                      })
                    }
                  />
                  <div className="row-actions">
                    <button
                      type="button"
                      className="button ghost small grow"
                      disabled={!view.tibiaFound}
                      onClick={openPicker}
                    >
                      Ajustar recorte
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Remover ${area.name}`}
                      onClick={() =>
                        act({
                          kind: "removeArea",
                          presetId: active.id,
                          areaId: area.id,
                        })
                      }
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          <p className="footnote">
            O cartão mostra só o tamanho: a imagem do Tibia aparece apenas
            dentro da janela do mirror. Se a janela do Tibia mudar de tamanho,
            ajuste o recorte.
          </p>
        </section>
      </div>
    </>
  );
}
