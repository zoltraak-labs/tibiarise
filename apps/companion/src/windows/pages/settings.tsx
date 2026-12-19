import { useCallback, useEffect, useState } from "react";
import {
  commands,
  type EventType,
  eventLabels,
  type UiState,
} from "../../lib/companion";
import { useShowPet } from "../../lib/riselings";
import { HotkeyInput } from "../hotkey-input";
import { PageHeader, Toggle } from "../ui";

type Props = {
  state: UiState;
  onState: (state: UiState) => void;
  owners: Map<string, string>;
};

type Keys = {
  snap: string;
  snapRegion: string;
  mirrors: string;
  editor: string;
};

/** Saves one of the app-wide hotkeys, keeping the others. */
export function useSaveHotkeys(
  state: UiState,
  onState: (state: UiState) => void,
) {
  return useCallback(
    async (change: Partial<Keys>) => {
      const next: Keys = {
        snap: state.snapHotkey,
        snapRegion: state.snapRegionHotkey,
        mirrors: state.mirrorsHotkey,
        editor: state.editorHotkey,
        ...change,
      };
      onState(await commands.setHotkeys(next));
    },
    [state, onState],
  );
}

/** The events the app reads, in the order the Tibia client lists them. */
const EVENT_ORDER: EventType[] = [
  "LEVEL_UP",
  "SKILL_UP",
  "ACHIEVEMENT",
  "BESTIARY_UNLOCKED",
  "BESTIARY_COMPLETED",
  "BOSS_DEFEATED",
  "DEATH_PVE",
  "DEATH_PVP",
  "TREASURE_FOUND",
];

type Tab = "general" | "hotkeys" | "screenshots" | "account";

const TABS: { id: Tab; label: string }[] = [
  { id: "general", label: "Geral" },
  { id: "hotkeys", label: "Atalhos" },
  { id: "screenshots", label: "Screenshots" },
  { id: "account", label: "Conta" },
];

export function SettingsPage({ state, onState, owners }: Props) {
  const [tab, setTab] = useState<Tab>("general");
  const [autostart, setAutostart] = useState(false);
  const [showPet, setShowPet] = useShowPet();
  const save = useSaveHotkeys(state, onState);

  useEffect(() => {
    commands.getAutostart().then(setAutostart);
  }, []);

  const characters = state.account?.characters ?? [];

  return (
    <>
      <PageHeader title="Configurações" />
      <div className="tabs" role="tablist" aria-label="Configurações">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? "on" : ""}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "general" && (
        <section className="card" role="tabpanel">
          <Toggle
            label="Salvar hunts copiadas"
            detail="Ao copiar o Party Hunt Analyser, pergunta se quer salvar a sessão."
            checked={state.clipboardEnabled}
            onChange={(enabled) => commands.setClipboard(enabled).then(onState)}
          />
          <Toggle
            label="Mirrors e timers só com o Tibia em primeiro plano"
            detail="Somem quando você troca de janela e voltam quando volta para o Tibia."
            checked={state.overlaysFollowTibia}
            onChange={(follow) =>
              commands.setOverlaysFollow(follow).then(onState)
            }
          />
          <Toggle
            label="Abrir com o computador"
            detail="Começa minimizado na bandeja."
            checked={autostart}
            onChange={(enabled) =>
              commands.setAutostart(enabled).then(setAutostart)
            }
          />
          {state.account?.pet && (
            <Toggle
              label="Mostrar o pet"
              detail="Na bandeja e no Início. Desligado, vira a marca do R."
              checked={showPet}
              onChange={setShowPet}
            />
          )}
        </section>
      )}

      {tab === "hotkeys" && (
        <div className="split wide-aside" role="tabpanel">
          <section className="card">
            <div className="row">
              <span>
                <span className="row-label">Snap: copiar o screenshot</span>
                <span className="row-detail">
                  Depois do screenshot do Tibia
                </span>
              </span>
              <HotkeyInput
                label="Atalho do Snap"
                value={state.snapHotkey || null}
                taken={owners}
                onChange={(value) => save({ snap: value ?? "" })}
              />
            </div>
            <div className="row">
              <span>
                <span className="row-label">Snap: recortar uma área</span>
                <span className="row-detail">
                  Abre o screenshot para você recortar
                </span>
              </span>
              <HotkeyInput
                label="Atalho do Snap com recorte"
                value={state.snapRegionHotkey || null}
                taken={owners}
                onChange={(value) => save({ snapRegion: value ?? "" })}
              />
            </div>
            <div className="row">
              <span>
                <span className="row-label">Esconder ou mostrar mirrors</span>
                <span className="row-detail">Todos de uma vez</span>
              </span>
              <HotkeyInput
                label="Atalho dos mirrors"
                value={state.mirrorsHotkey || null}
                taken={owners}
                onChange={(value) => save({ mirrors: value ?? "" })}
              />
            </div>
            <div className="row">
              <span>
                <span className="row-label">Ajustar mirrors</span>
                <span className="row-detail">Abre e fecha a edição</span>
              </span>
              <HotkeyInput
                label="Atalho da edição de mirrors"
                value={state.editorHotkey || null}
                taken={owners}
                onChange={(value) => save({ editor: value ?? "" })}
              />
            </div>
            <p className="footnote">
              Os atalhos de cada preset e de cada timer ficam nas telas de
              Mirrors e Timers.
            </p>
          </section>
          <aside className="card">
            <h2 className="card-title">Como funciona</h2>
            <ol className="steps">
              <li>Clique no campo do atalho.</li>
              <li>
                Aperte a combinação, por exemplo <code>Ctrl Shift 1</code> ou{" "}
                <code>F9</code>. Ela salva na hora.
              </li>
              <li>Se outro recurso já usa a combinação, o campo avisa.</li>
            </ol>
            <p className="footnote">
              Teclas sem Ctrl ou Alt só valem com o Tibia na frente, e o jogo
              também recebe a tecla. O companion nunca manda teclas para o jogo.
            </p>
          </aside>
        </div>
      )}

      {tab === "screenshots" && (
        <div className="split wide-aside" role="tabpanel">
          <section className="card">
            <div className="row">
              <span>
                <span className="row-label">Pasta de screenshots</span>
                <span
                  className="row-detail mono path"
                  title={state.folder ?? ""}
                >
                  {state.folder ?? "Nenhuma pasta escolhida"}
                </span>
              </span>
              <span className="row-actions">
                {state.folderExists && (
                  <button
                    type="button"
                    className="button ghost"
                    onClick={commands.openFolder}
                  >
                    Abrir
                  </button>
                )}
                <button
                  type="button"
                  className="button ghost"
                  onClick={() => commands.chooseFolder().then(onState)}
                >
                  Trocar
                </button>
              </span>
            </div>
            <Toggle
              label="Enviar screenshots"
              detail="Desligado, novos screenshots são ignorados."
              checked={!state.paused}
              onChange={(on) => commands.setPaused(!on).then(onState)}
            />
            <div className="row">
              <span>
                <span className="row-label">Eventos lidos</span>
                <span className="row-detail">
                  Os que você desmarca são ignorados: não são lidos,
                  enfileirados nem enviados.
                </span>
              </span>
            </div>
            {EVENT_ORDER.map((type) => (
              <Toggle
                key={type}
                label={eventLabels[type]}
                checked={!state.ignoredEvents.includes(type)}
                onChange={(read) =>
                  commands
                    .setIgnoredEvents(
                      read
                        ? state.ignoredEvents.filter((item) => item !== type)
                        : [...state.ignoredEvents, type],
                    )
                    .then(onState)
                }
              />
            ))}
          </section>
          <aside className="card">
            <h2 className="card-title">Como funciona</h2>
            <ol className="steps">
              <li>
                No cliente do Tibia, ative <em>Auto Screenshots</em> e marque os
                eventos que quer guardar.
              </li>
              <li>O Companion lê só os screenshots dessa pasta.</li>
              <li>
                As imagens ficam no seu computador. Só o tipo do evento, a hora,
                o personagem e o nome são enviados.
              </li>
            </ol>
            <p className="footnote">
              Pausar só para o envio de eventos. O Snap segue funcionando, ele
              não guarda nem envia nada.
            </p>
          </aside>
        </div>
      )}

      {tab === "account" && (
        <section className="card" role="tabpanel">
          <div className="row">
            <span>
              <span className="row-label">Personagens verificados</span>
              <span className="row-detail">
                {characters.length > 0
                  ? characters.map((character) => character.name).join(", ")
                  : "Nenhum personagem verificado"}
              </span>
            </span>
            <button
              type="button"
              className="button ghost"
              onClick={() => commands.openSite("/dashboard/characters")}
            >
              Gerenciar
            </button>
          </div>
          <div className="row">
            <span>
              <span className="row-label">Companion no site</span>
              <span className="row-detail">Eventos enviados e aparelhos</span>
            </span>
            <button
              type="button"
              className="button ghost"
              onClick={() => commands.openSite("/dashboard/companion")}
            >
              Abrir no site
            </button>
          </div>
          <div className="row">
            <span>
              <span className="row-label">Desconectar este computador</span>
              <span className="row-detail">
                Para usar outra conta. Você precisa parear de novo.
              </span>
            </span>
            <button
              type="button"
              className="button ghost danger"
              onClick={() => commands.disconnect().then(onState)}
            >
              Desconectar
            </button>
          </div>
          <p className="footnote mono">v{state.version}</p>
        </section>
      )}
    </>
  );
}
