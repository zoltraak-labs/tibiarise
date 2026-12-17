import { useEffect, useRef, useState } from "react";
import {
  type Drawing,
  type MirrorAction,
  type MirrorArea,
  type MirrorsView,
  mirrorCommands,
  type TimersView,
  type UiState,
} from "../../lib/companion";
import { durationText } from "../../lib/timer-text";
import { GUIDES } from "../editor";
import { HotkeyInput } from "../hotkey-input";
import { Icon, PageHeader } from "../ui";
import { useSaveHotkeys } from "./settings";

type Props = {
  view: MirrorsView | null;
  setView: (view: MirrorsView) => void;
  timers: TimersView | null;
  state: UiState;
  onState: (state: UiState) => void;
  owners: Map<string, string>;
};

/**
 * Shows each mirror's live crop in its row. Windows draws it over the page
 * and knows nothing of scrolling, so a row that is not fully in view asks
 * for none.
 */
function useRowCrops(areas: MirrorArea[], tibiaFound: boolean) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const dpr = window.devicePixelRatio || 1;
        const page = list.current?.closest(".page")?.getBoundingClientRect();
        const drawings: Drawing[] = [];
        for (const area of areas) {
          const cell = list.current?.querySelector(`[data-crop="${area.id}"]`);
          if (!cell || !page || area.hidden) continue;
          const rect = cell.getBoundingClientRect();
          if (rect.top < page.top || rect.bottom > page.bottom) continue;
          const fit = Math.min(
            rect.width / area.crop.w,
            rect.height / area.crop.h,
          );
          const w = area.crop.w * fit;
          const h = area.crop.h * fit;
          drawings.push({
            key: area.id,
            crop: area.crop,
            dest: {
              x: Math.round((rect.left + (rect.width - w) / 2) * dpr),
              y: Math.round((rect.top + (rect.height - h) / 2) * dpr),
              w: Math.max(1, Math.round(w * dpr)),
              h: Math.max(1, Math.round(h * dpr)),
            },
          });
        }
        void mirrorCommands.draw(tibiaFound ? drawings : []);
      });
    };
    draw();
    window.addEventListener("resize", draw);
    document.addEventListener("scroll", draw, true);
    // A message or a form above the list moves it.
    const moved = new ResizeObserver(draw);
    for (const child of list.current?.closest(".page")?.children ?? [])
      moved.observe(child);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", draw);
      document.removeEventListener("scroll", draw, true);
      moved.disconnect();
    };
  }, [areas, tibiaFound]);
  useEffect(() => () => void mirrorCommands.draw([]), []);
  return list;
}

const NO_AREAS: MirrorArea[] = [];

export function MirrorsPage({
  view,
  setView,
  timers,
  state,
  onState,
  owners,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [naming, setNaming] = useState<"new" | "rename" | null>(null);
  const [name, setName] = useState("");
  const [undo, setUndo] = useState<string | null>(null);
  const saveHotkeys = useSaveHotkeys(state, onState);
  const active = view?.presets.find((preset) => preset.id === view.active);
  const areas = active?.areas ?? NO_AREAS;
  const list = useRowCrops(areas, view?.tibiaFound ?? false);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(timer);
  }, [undo]);

  if (!view) return null;

  async function act(action: MirrorAction) {
    setError(null);
    try {
      setView(await mirrorCommands.act(action));
    } catch (reason) {
      setError(String(reason));
      throw reason;
    }
  }

  async function edit(opening: { guide?: string; area?: string } = {}) {
    setError(null);
    try {
      await mirrorCommands.openEditor(opening);
    } catch (reason) {
      setError(String(reason));
    }
  }

  const closed = !view.tibiaFound;

  return (
    <>
      <PageHeader title="Mirrors">
        {areas.length > 0 && (
          <>
            <button
              type="button"
              className="button ghost"
              onClick={() => act({ kind: "setHidden", hidden: !view.hidden })}
            >
              {view.hidden ? "Mostrar todos" : "Esconder todos"}
            </button>
            <button
              type="button"
              className="button ghost"
              disabled={closed}
              onClick={() => edit()}
            >
              Mover e ajustar
            </button>
          </>
        )}
        <button
          type="button"
          className="button primary"
          disabled={closed}
          onClick={() => edit()}
        >
          <Icon name="plus" size={16} />
          Novo mirror
        </button>
      </PageHeader>

      {closed && (
        <p className="notice">
          Abra o Tibia e entre em um personagem para criar ou mover mirrors. Os
          que você já tem voltam sozinhos.
        </p>
      )}
      {error && <p className="notice warn">{error}</p>}
      {undo && (
        <p className="notice" role="status">
          {undo} excluído.{" "}
          <button
            type="button"
            className="link"
            onClick={() => {
              setUndo(null);
              void act({ kind: "undo" });
            }}
          >
            Desfazer
          </button>
        </p>
      )}

      {naming ? (
        <form
          className="inline-form naming"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            const action: MirrorAction =
              naming === "rename" && active
                ? { kind: "renamePreset", id: active.id, name }
                : { kind: "createPreset", name };
            void act(action).then(() => setNaming(null));
          }}
        >
          <input
            // biome-ignore lint/a11y/noAutofocus: the field opens on request
            autoFocus
            aria-label="Nome do preset"
            placeholder="Boss"
            maxLength={40}
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setNaming(null);
            }}
          />
          <button type="submit" className="button primary">
            Salvar
          </button>
          <button
            type="button"
            className="button ghost"
            onClick={() => setNaming(null)}
          >
            Cancelar
          </button>
        </form>
      ) : (
        <div
          className="preset-tabs"
          role="radiogroup"
          aria-label="Preset ativo"
        >
          {view.presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              role="radio"
              aria-checked={preset.id === view.active}
              className={`preset-tab${preset.id === view.active ? " on" : ""}`}
              onClick={() => act({ kind: "activate", id: preset.id })}
            >
              {preset.name}
              {preset.hotkey && <span className="mono">{preset.hotkey}</span>}
            </button>
          ))}
          <button
            type="button"
            className="icon-button"
            aria-label="Novo preset"
            title="Novo preset"
            onClick={() => {
              setName("");
              setNaming("new");
            }}
          >
            <Icon name="plus" size={14} />
          </button>
        </div>
      )}

      {areas.length === 0 ? (
        <section className="card starter">
          <h2>O que você quer ver perto do personagem?</h2>
          <div className="chips">
            {Object.keys(GUIDES).map((guide) => (
              <button
                key={guide}
                type="button"
                className="chip"
                disabled={closed}
                onClick={() => edit({ guide })}
              >
                {guide}
              </button>
            ))}
          </div>
          <p className="muted">
            Clique no que quer ver no Tibia, depois clique onde quer colocar.
          </p>
        </section>
      ) : (
        <ul ref={list} className="mirror-list">
          {areas.map((area) => {
            const timer = timers?.timers.find((item) => item.area === area.id);
            const change = (hidden: boolean) =>
              active &&
              act({
                kind: "changeArea",
                presetId: active.id,
                areaId: area.id,
                change: { hidden },
              });
            return (
              <li key={area.id} className={area.hidden ? "off" : undefined}>
                <span
                  className="mirror-crop"
                  data-crop={area.id}
                  aria-hidden="true"
                />
                <span className="mirror-text">
                  <strong>{area.name}</strong>
                  <span className="muted">
                    {timer
                      ? `Timer ${durationText(timer.seconds)}${timer.hotkey ? `, tecla ${timer.hotkey}` : ""}`
                      : area.hidden
                        ? "Escondido"
                        : "Na tela"}
                  </span>
                </span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`${area.hidden ? "Mostrar" : "Esconder"} ${area.name}`}
                  onClick={() => change(!area.hidden)}
                >
                  <Icon name={area.hidden ? "eyeOff" : "eye"} size={16} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  disabled={closed}
                  aria-label={`Ajustar ${area.name}`}
                  onClick={() => edit({ area: area.id })}
                >
                  <Icon name="pen" size={16} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Excluir ${area.name}`}
                  onClick={() =>
                    active &&
                    act({
                      kind: "removeArea",
                      presetId: active.id,
                      areaId: area.id,
                    }).then(() => setUndo(area.name))
                  }
                >
                  <Icon name="trash" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {active && (
        <dl className="options">
          <dt>Tecla do preset {active.name}</dt>
          <dd>
            <HotkeyInput
              label={`Atalho do preset ${active.name}`}
              value={active.hotkey}
              taken={owners}
              onChange={(hotkey) =>
                act({ kind: "setHotkey", id: active.id, hotkey })
              }
            />
            <span className="row-actions">
              <button
                type="button"
                className="button ghost small"
                onClick={() => {
                  setName(active.name);
                  setNaming("rename");
                }}
              >
                Renomear
              </button>
              <button
                type="button"
                className="button ghost small"
                onClick={() => act({ kind: "duplicatePreset", id: active.id })}
              >
                Duplicar
              </button>
              {view.presets.length > 1 && (
                <button
                  type="button"
                  className="button ghost small"
                  onClick={() =>
                    act({ kind: "deletePreset", id: active.id }).then(() =>
                      setUndo(active.name),
                    )
                  }
                >
                  Excluir
                </button>
              )}
            </span>
          </dd>
          <dt>Abrir e fechar a edição</dt>
          <dd>
            <HotkeyInput
              label="Atalho da edição"
              value={state.editorHotkey || null}
              taken={owners}
              onChange={(value) => saveHotkeys({ editor: value ?? "" })}
            />
          </dd>
          <dt>Esconder e mostrar todos</dt>
          <dd>
            <HotkeyInput
              label="Atalho dos mirrors"
              value={state.mirrorsHotkey || null}
              taken={owners}
              onChange={(value) => saveHotkeys({ mirrors: value ?? "" })}
            />
          </dd>
        </dl>
      )}
      <p className="footnote">
        Só imagem: nada do jogo é lido, salvo ou enviado. Em tela cheia, use
        DirectX 11 ou 12 nas opções do Tibia.
      </p>
    </>
  );
}
