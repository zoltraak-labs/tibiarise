import {
  type FormEvent,
  type PointerEvent as ReactPointer,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type AreaChange,
  areaSize,
  type Drawing,
  type EditorInfo,
  type MirrorArea,
  mirrorCommands,
  type TimerRow,
  timerCommands,
  timerLook,
  useCompanionState,
  useMirrors,
  useTimers,
} from "../lib/companion";
import {
  around,
  type Box,
  between,
  contains,
  firstZoom,
  inside,
  MIN_SIDE,
  overlaps,
  type Point,
  rounded,
  snap,
} from "../lib/geometry";
import { useHotkeyOwners } from "../lib/hotkey-owners";
import { countdownText, durationText, parseTimer } from "../lib/timer-text";
import { HotkeyInput } from "./hotkey-input";
import { TimerRows } from "./timer-rows";
import { Icon } from "./ui";

/** What the player may start from, and how each one is captured. */
export const GUIDES: Record<string, string> = {
  Colar: "Clique no seu colar",
  Anel: "Clique no seu anel",
  "Uma magia": "Clique no ícone da magia",
  "Barra de magias": "Arraste por cima da barra de magias",
  "Battle list": "Arraste por cima da battle list",
};

export const COLORS = ["#7fe3ac", "#ff8a80", "#f6d365", "#8c8dff"];

/** The size of a Tibia slot with its border, at 100%. */
const ICON = 36;
const LOUPE = 132;

type Carry = { name: string; captured: Box; box: Box };
type Drag =
  | { kind: "capture"; from: Point }
  | { kind: "drop" }
  | { kind: "move"; id: string; from: Point; start: Box; moved: boolean }
  | { kind: "size"; id: string; from: Point; start: Box; moved: boolean }
  | { kind: "timers"; from: Point; start: Point };

const params = new URLSearchParams(window.location.search);

/**
 * The transparent layer over the screen Tibia is on. One gesture makes a
 * mirror: click an icon (or drag an area), then click where it goes. Closing
 * the layer locks everything.
 *
 * Every box here is in physical pixels of the covered screen; only the
 * drawing divides by the display scale. The page never sees the game: it
 * asks Windows to draw each crop in a place (`mirrorCommands.draw`).
 */
export function Editor() {
  const dpr = window.devicePixelRatio || 1;
  const [mirrors] = useMirrors();
  const [timers, setTimers] = useTimers();
  const [state] = useCompanionState();
  const owners = useHotkeyOwners(state, mirrors, timers);

  const [info, setInfo] = useState<EditorInfo | null>(null);
  const [guide, setGuide] = useState(params.get("guide"));
  const [selected, setSelected] = useState(params.get("area"));
  const [recapturing, setRecapturing] = useState(false);
  const [carry, setCarry] = useState<Carry | null>(null);
  const [side, setSide] = useState(Math.round(ICON * dpr));
  const [pointer, setPointer] = useState<Point | null>(null);
  const [capture, setCapture] = useState<Box | null>(null);
  /** The mirror being moved or sized, until the app confirms it. */
  const [live, setLive] = useState<{ id: string; box: Box } | null>(null);
  const [timersAt, setTimersAt] = useState<Point | null>(null);
  const [guides, setGuides] = useState<[number | null, number | null]>([
    null,
    null,
  ]);
  const [error, setError] = useState<string | null>(null);
  const [panels, setPanels] = useState<Box[]>([]);
  const drag = useRef<Drag | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const timersBox = useRef<HTMLDivElement>(null);

  const css = (value: number) => value / dpr;
  const place = (box: Box) => ({
    left: css(box.x),
    top: css(box.y),
    width: css(box.w),
    height: css(box.h),
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: every change to the mirrors reads them again.
  useEffect(() => {
    mirrorCommands.editorInfo().then((next) => {
      setInfo(next);
      if (!drag.current) setLive(null);
    });
  }, [mirrors]);

  const screen: Box | null = useMemo(
    () =>
      info && { x: 0, y: 0, w: info.screen.size[0], h: info.screen.size[1] },
    [info],
  );
  const tibia: Box | null = useMemo(
    () =>
      info && {
        ...info.tibia,
        x: info.tibia.x - info.screen.origin.x,
        y: info.tibia.y - info.screen.origin.y,
      },
    [info],
  );

  const boxOf = useCallback(
    (area: MirrorArea): Box => {
      if (live?.id === area.id) return live.box;
      const [w, h] = areaSize(area);
      return {
        x: (area.position?.x ?? 0) - (info?.screen.origin.x ?? 0),
        y: (area.position?.y ?? 0) - (info?.screen.origin.y ?? 0),
        w,
        h,
      };
    },
    [live, info],
  );

  const areas = info?.areas ?? [];
  const area = areas.find((item) => item.id === selected) ?? null;
  const listAt: Point | null =
    timersAt ??
    (timers &&
      info && {
        x: timers.position.x - info.screen.origin.x,
        y: timers.position.y - info.screen.origin.y,
      });

  const onScreen = (box: Box) =>
    info
      ? { x: box.x + info.screen.origin.x, y: box.y + info.screen.origin.y }
      : { x: box.x, y: box.y };

  const run = useCallback(async (work: Promise<unknown>) => {
    try {
      await work;
      setError(null);
    } catch (reason) {
      setError(String(reason));
      setLive(null);
    }
  }, []);

  const change = useCallback(
    (areaId: string, what: AreaChange) =>
      info
        ? run(
            mirrorCommands.act({
              kind: "changeArea",
              presetId: info.presetId,
              areaId,
              change: what,
            }),
          )
        : Promise.resolve(),
    [info, run],
  );

  /** A box lined up with the other mirrors and the character. */
  function aligned(box: Box, id: string | null, free: boolean): Box {
    if (free || !tibia) {
      setGuides([null, null]);
      return box;
    }
    const others = areas
      .filter((item) => item.id !== id && !item.hidden)
      .map(boxOf);
    const result = snap(box, others, null, 7 * dpr, 6 * dpr);
    setGuides([result.guideX, result.guideY]);
    return { ...box, ...result.at };
  }

  /** The capture box the pointer stands for, or null outside Tibia. */
  const aim: Box | null =
    capture ??
    (pointer && tibia && contains(tibia, pointer)
      ? inside(around(pointer, side), tibia)
      : null);

  const overMine =
    pointer !== null &&
    (areas.some((item) => contains(boxOf(item), pointer, 8 * dpr)) ||
      (listAt !== null &&
        contains(
          {
            ...listAt,
            w: (timersBox.current?.offsetWidth ?? 0) * dpr,
            h: (timersBox.current?.offsetHeight ?? 0) * dpr,
          },
          pointer,
        )));
  const overPanel =
    pointer !== null && panels.some((panel) => contains(panel, pointer));
  const aiming =
    !carry &&
    !overPanel &&
    (capture !== null || recapturing || !overMine) &&
    aim !== null;

  function take(box: Box) {
    if (!tibia || !info) return;
    const captured = rounded(inside(box, tibia));
    const onTibia = { ...captured, ...onScreen(captured) };
    if (recapturing && area) {
      const before = boxOf(area);
      const zoom = before.w / area.crop.w;
      setRecapturing(false);
      void run(
        mirrorCommands.recapture(area.id, onTibia, [
          Math.round(captured.w * zoom),
          Math.round(captured.h * zoom),
        ]),
      );
      return;
    }
    const zoom = firstZoom(captured);
    const center = pointer ?? { x: box.x, y: box.y };
    setSelected(null);
    setCarry({
      name: guide ?? `Mirror ${areas.length + 1}`,
      captured: onTibia,
      box: around(center, captured.w * zoom, captured.h * zoom),
    });
  }

  async function drop(at: Carry) {
    const box = rounded(at.box);
    setCarry(null);
    setGuide(null);
    setGuides([null, null]);
    try {
      const id = await mirrorCommands.placeArea(
        at.name,
        at.captured,
        [box.w, box.h],
        onScreen(box),
      );
      setSelected(id);
      setError(null);
    } catch (reason) {
      setError(String(reason));
    }
  }

  const at = (event: { clientX: number; clientY: number }): Point => ({
    x: event.clientX * dpr,
    y: event.clientY * dpr,
  });

  function down(event: ReactPointer) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-panel]")) return;
    (document.activeElement as HTMLElement | null)?.blur();
    layer.current?.setPointerCapture(event.pointerId);
    const point = at(event);
    setPointer(point);
    if (carry) {
      drag.current = { kind: "drop" };
      return;
    }
    const own = target.closest<HTMLElement>("[data-area]");
    const found = areas.find((item) => item.id === own?.dataset.area);
    if (found && !recapturing) {
      const start = boxOf(found);
      setSelected(found.id);
      drag.current = {
        kind: target.dataset.grip ? "size" : "move",
        id: found.id,
        from: point,
        start,
        moved: false,
      };
      return;
    }
    if (target.closest("[data-timers]") && listAt && !recapturing) {
      setSelected(null);
      drag.current = { kind: "timers", from: point, start: listAt };
      return;
    }
    if (tibia && contains(tibia, point))
      drag.current = { kind: "capture", from: point };
  }

  function move(event: ReactPointer) {
    const point = at(event);
    setPointer(point);
    const now = drag.current;
    if (carry) {
      const box = around(point, carry.box.w, carry.box.h);
      setCarry({ ...carry, box: aligned(box, null, event.altKey) });
      return;
    }
    if (!now) return;
    const dx = point.x - ("from" in now ? now.from.x : 0);
    const dy = point.y - ("from" in now ? now.from.y : 0);
    if (now.kind === "capture") {
      const box = between(now.from, point);
      setCapture(box.w >= MIN_SIDE || box.h >= MIN_SIDE ? box : null);
    } else if (now.kind === "timers") {
      setTimersAt({ x: now.start.x + dx, y: now.start.y + dy });
    } else if (now.kind === "move") {
      if (!now.moved && Math.hypot(dx, dy) < 3) return;
      now.moved = true;
      const box = { ...now.start, x: now.start.x + dx, y: now.start.y + dy };
      setLive({ id: now.id, box: aligned(box, now.id, event.altKey) });
    } else if (now.kind === "size") {
      now.moved = true;
      const w = Math.max(16, now.start.w + dx);
      const h = (w * now.start.h) / now.start.w;
      setLive({ id: now.id, box: { ...now.start, w, h } });
    }
  }

  function up(event: ReactPointer) {
    const now = drag.current;
    drag.current = null;
    setGuides([null, null]);
    if (!now) return;
    const point = at(event);
    if (now.kind === "drop" && carry) {
      // A tap sends no move first, so the place is read here too.
      const box = around(point, carry.box.w, carry.box.h);
      const settled = contains(carry.box, point) ? carry.box : box;
      void drop({ ...carry, box: settled });
    } else if (now.kind === "capture") {
      setCapture(null);
      const box = between(now.from, point);
      if (box.w >= MIN_SIDE && box.h >= MIN_SIDE) take(box);
      else if (box.w < MIN_SIDE && box.h < MIN_SIDE) take(around(point, side));
    } else if (now.kind === "timers" && timersAt) {
      const position = onScreen({ ...rounded({ ...timersAt, w: 0, h: 0 }) });
      void run(
        timerCommands.act({ kind: "settings", position }).then((view) => {
          setTimers(view);
          setTimersAt(null);
        }),
      );
    } else if ((now.kind === "move" || now.kind === "size") && now.moved) {
      if (!live) return;
      const box = rounded(live.box);
      void change(now.id, {
        position: onScreen(box),
        ...(now.kind === "size" ? { size: [box.w, box.h] } : {}),
      });
    }
  }

  /** Grows or shrinks around the middle, by a quarter of the crop. */
  function zoom(step: number) {
    if (!area) return;
    const box = boxOf(area);
    const next = Math.max(
      0.5,
      Math.min(8, Math.round((box.w / area.crop.w + step) * 4) / 4),
    );
    void change(area.id, {
      size: [
        Math.round(area.crop.w * next),
        Math.round((area.crop.w * next * box.h) / box.w),
      ],
    });
  }

  function wheel(event: WheelEvent) {
    const step = event.deltaY < 0 ? 1 : -1;
    if (carry) {
      const w = carry.box.w * (1 + step * 0.1);
      const h = (w * carry.box.h) / carry.box.w;
      if (w < 16 || w > (screen?.w ?? 4000)) return;
      const middle = {
        x: carry.box.x + carry.box.w / 2,
        y: carry.box.y + carry.box.h / 2,
      };
      setCarry({ ...carry, box: around(middle, w, h) });
    } else {
      setSide((now) => Math.max(MIN_SIDE, Math.min(240, now + step * 2)));
    }
  }

  function remove() {
    if (!area || !info) return;
    setSelected(null);
    void run(
      mirrorCommands.act({
        kind: "removeArea",
        presetId: info.presetId,
        areaId: area.id,
      }),
    );
  }

  function key(event: KeyboardEvent) {
    const typing = (event.target as HTMLElement).tagName === "INPUT";
    if (event.key === "Escape") {
      if (typing) (event.target as HTMLElement).blur();
      else if (carry || recapturing) {
        setCarry(null);
        setRecapturing(false);
        setGuide(null);
        setGuides([null, null]);
      } else if (selected) setSelected(null);
      else void mirrorCommands.closeEditor();
      return;
    }
    if (typing) return;
    if (event.ctrlKey && event.code === "KeyZ") {
      event.preventDefault();
      void run(mirrorCommands.act({ kind: "undo" }));
      return;
    }
    if (!area) return;
    if (event.key === "Delete" || event.key === "Backspace") return remove();
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const arrow = arrows[event.key];
    if (!arrow) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    const box = boxOf(area);
    const next = {
      ...box,
      x: box.x + arrow[0] * step,
      y: box.y + arrow[1] * step,
    };
    setLive({ id: area.id, box: next });
    void change(area.id, { position: onScreen(rounded(next)) });
  }

  const handlers = useRef({ key, wheel });
  handlers.current = { key, wheel };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => handlers.current.key(event);
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      handlers.current.wheel(event);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);

  // Windows draws crops over this page, so one under a panel would hide it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the panels move with these.
  useLayoutEffect(() => {
    const next = [...document.querySelectorAll("[data-panel]")].map((panel) => {
      const rect = panel.getBoundingClientRect();
      return rounded({
        x: rect.left * dpr,
        y: rect.top * dpr,
        w: rect.width * dpr,
        h: rect.height * dpr,
      });
    });
    setPanels((now) =>
      JSON.stringify(now) === JSON.stringify(next) ? now : next,
    );
  }, [selected, carry, live, info, timers?.timers.length, recapturing]);

  const loupe: Box | null =
    aiming && aim && pointer && screen
      ? (() => {
          const size = LOUPE * dpr;
          const away = 28 * dpr;
          const ratio = aim.w / aim.h;
          const w = ratio >= 1 ? size : size * ratio;
          const h = ratio >= 1 ? size / ratio : size;
          const x =
            pointer.x + away + size > screen.w
              ? pointer.x - away - w
              : pointer.x + away;
          const y =
            pointer.y + away + size + 30 * dpr > screen.h
              ? pointer.y - away - h
              : pointer.y + away;
          return { x, y, w, h };
        })()
      : null;

  const drawings: Drawing[] = [];
  if (info && tibia) {
    const cropOf = (box: Box) =>
      rounded({ ...box, x: box.x - tibia.x, y: box.y - tibia.y });
    for (const item of areas) {
      const dest = rounded(boxOf(item));
      const covered = panels.some((panel) => overlaps(panel, dest));
      if (!item.hidden && !covered && dest.w > 0 && dest.h > 0)
        drawings.push({ key: item.id, crop: item.crop, dest });
    }
    if (carry)
      drawings.push({
        key: "carry",
        crop: rounded({
          ...carry.captured,
          x: carry.captured.x - info.tibia.x,
          y: carry.captured.y - info.tibia.y,
        }),
        dest: rounded(carry.box),
      });
    if (loupe && aim && aim.w >= 1 && aim.h >= 1)
      drawings.push({
        key: "loupe",
        crop: cropOf(inside(aim, tibia)),
        dest: rounded(loupe),
      });
  }
  const wanted = JSON.stringify(drawings);
  // Tibia closing and opening again needs the crops asked for once more.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      void mirrorCommands.draw(JSON.parse(wanted));
    });
    return () => cancelAnimationFrame(frame);
  }, [wanted, mirrors?.tibiaFound]);

  if (!info || !screen) return <div className="editor" />;

  const [title, hint] = carry
    ? ["Clique onde quer colocar", "Roda do mouse muda o tamanho. Esc cancela."]
    : recapturing && area
      ? [
          `Novo recorte de ${area.name}`,
          "Clique num ícone ou arraste uma área. Esc cancela.",
        ]
      : [
          (guide && GUIDES[guide]) || "Clique num ícone ou arraste uma área",
          "Arraste um mirror para mover. Roda do mouse ajusta o quadrado.",
        ];
  const joined = timers?.timers.find((timer) => timer.area === area?.id);

  return (
    <div
      ref={layer}
      className={`editor${carry ? " carrying" : ""}${aiming ? " aiming" : ""}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerLeave={() => !drag.current && setPointer(null)}
    >
      {aiming && aim && (
        <div
          className={`editor-aim${capture ? " drawing" : ""}`}
          style={place(aim)}
        />
      )}
      {loupe && aim && (
        <div className="editor-loupe" style={place(loupe)}>
          <span className="mono">
            {Math.round(aim.w)} × {Math.round(aim.h)}
          </span>
        </div>
      )}

      {areas.map((item) => (
        <div
          key={item.id}
          data-area={item.id}
          className={`editor-mirror${selected === item.id ? " selected" : ""}${item.hidden ? " off" : ""}`}
          style={{
            ...place(boxOf(item)),
            outlineColor:
              selected === item.id ? undefined : (item.color ?? undefined),
          }}
        >
          <span className="editor-name">
            {item.name}
            {item.hidden ? " (escondido)" : ""}
          </span>
          <i data-grip="se" className="editor-grip" />
          <Countdown timer={timers?.timers.find((t) => t.area === item.id)} />
        </div>
      ))}
      {carry && (
        <div className="editor-mirror carried" style={place(carry.box)} />
      )}

      {listAt && timers && (
        <div
          ref={timersBox}
          data-timers
          className="editor-timers"
          style={{ left: css(listAt.x), top: css(listAt.y) }}
        >
          <TimerRows view={timers} mirrors={mirrors} sample />
        </div>
      )}

      {guides[0] !== null && (
        <div className="editor-guide v" style={{ left: css(guides[0]) }} />
      )}
      {guides[1] !== null && (
        <div className="editor-guide h" style={{ top: css(guides[1]) }} />
      )}

      <div className="editor-bar" data-panel>
        <span>
          <strong>{title}</strong>
          <small className={error ? "negative" : undefined}>
            {error ?? hint}
          </small>
        </span>
        <button
          type="button"
          className="button primary"
          onClick={() => mirrorCommands.closeEditor()}
        >
          Pronto
        </button>
      </div>

      {area && !carry && !recapturing && (
        <MirrorPanel
          key={area.id}
          area={area}
          box={boxOf(area)}
          screen={screen}
          dpr={dpr}
          onChange={(what) => change(area.id, what)}
          onZoom={zoom}
          onRecapture={() => setRecapturing(true)}
          onRemove={remove}
        >
          {joined ? (
            <>
              <div className="panel-line">
                <span className="grow">
                  Timer {durationText(joined.seconds)}
                </span>
                <HotkeyInput
                  label={`Tecla do timer de ${area.name}`}
                  value={joined.hotkey}
                  taken={owners}
                  onChange={async (hotkey) =>
                    setTimers(
                      await timerCommands.act({
                        kind: "setHotkey",
                        id: joined.id,
                        hotkey,
                      }),
                    )
                  }
                />
              </div>
              <div className="panel-line">
                <button
                  type="button"
                  className="button ghost grow"
                  onClick={() =>
                    run(
                      timerCommands
                        .act({ kind: "toggle", id: joined.id })
                        .then(setTimers),
                    )
                  }
                >
                  {joined.state === "running" ? "Pausar" : "Testar"}
                </button>
                <button
                  type="button"
                  className="button ghost grow"
                  onClick={() =>
                    run(
                      timerCommands
                        .act({
                          kind: "edit",
                          id: joined.id,
                          change: { area: "" },
                        })
                        .then(setTimers),
                    )
                  }
                >
                  Separar
                </button>
              </div>
            </>
          ) : (
            <JoinTimer
              timers={timers?.timers ?? []}
              onNew={(seconds) =>
                run(
                  timerCommands
                    .act({
                      kind: "add",
                      name: area.name,
                      seconds,
                      sound: "bell",
                      area: area.id,
                    })
                    .then(setTimers),
                )
              }
              onJoin={(id) =>
                run(
                  timerCommands
                    .act({ kind: "edit", id, change: { area: area.id } })
                    .then(setTimers),
                )
              }
            />
          )}
        </MirrorPanel>
      )}
    </div>
  );
}

/** The strip a joined timer adds below a mirror, as its window shows it. */
function Countdown({ timer }: { timer?: TimerRow }) {
  if (!timer || timer.state === "stopped") return null;
  const look = timerLook(timer);
  return (
    <div className={`mirror-strip below ${look.tone}`}>
      <i style={{ width: `${look.share * 100}%` }} />
      <span className="mono">
        {look.tone === "done" ? "ok" : countdownText(look.left)}
      </span>
    </div>
  );
}

const PANEL_WIDTH = 280;

function MirrorPanel({
  area,
  box,
  screen,
  dpr,
  onChange,
  onZoom,
  onRecapture,
  onRemove,
  children,
}: {
  area: MirrorArea;
  box: Box;
  screen: Box;
  dpr: number;
  onChange: (change: AreaChange) => void;
  onZoom: (step: number) => void;
  onRecapture: () => void;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  const [name, setName] = useState(area.name);
  const [height, setHeight] = useState(300);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    setHeight(panel.current?.offsetHeight ?? 300);
  });

  // Beside the mirror, on the side with room: Windows draws the crop over
  // this page, so the panel can never sit on top of it.
  const right = (box.x + box.w) / dpr + 16;
  const left = box.x / dpr - PANEL_WIDTH - 16;
  const wide = screen.w / dpr;
  const tall = screen.h / dpr;
  const beside =
    right + PANEL_WIDTH < wide - 8 ? right : left >= 8 ? left : null;
  const below = (box.y + box.h) / dpr + 16;
  const style =
    beside !== null
      ? {
          left: beside,
          top: Math.max(84, Math.min(tall - height - 8, box.y / dpr)),
        }
      : {
          left: Math.max(8, Math.min(wide - PANEL_WIDTH - 8, box.x / dpr)),
          top:
            below + height < tall - 8
              ? below
              : Math.max(8, box.y / dpr - height - 36),
        };

  const saveName = () => {
    const next = name.trim();
    if (!next) setName(area.name);
    else if (next !== area.name) onChange({ name: next });
  };
  const zoom = (box.w / area.crop.w).toFixed(2).replace(/0$/, "");

  return (
    <div ref={panel} className="editor-panel" data-panel style={style}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
        }}
      >
        <input
          aria-label="Nome do mirror"
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={saveName}
        />
      </form>
      <div className="panel-line">
        <span className="grow muted">Tamanho</span>
        <button
          type="button"
          className="icon-button"
          aria-label="Diminuir"
          onClick={() => onZoom(-0.25)}
        >
          <Icon name="minus" size={14} />
        </button>
        <span className="mono panel-zoom">{zoom.replace(".", ",")}×</span>
        <button
          type="button"
          className="icon-button"
          aria-label="Aumentar"
          onClick={() => onZoom(0.25)}
        >
          <Icon name="plus" size={14} />
        </button>
      </div>
      <div className="panel-line" role="radiogroup" aria-label="Borda">
        <span className="grow muted">Borda</span>
        {[null, ...COLORS].map((color) => (
          <button
            key={color ?? "none"}
            type="button"
            role="radio"
            aria-checked={(area.color ?? null) === color}
            aria-label={color ? `Borda ${color}` : "Sem borda"}
            className={`swatch${color ? "" : " none"}`}
            style={color ? { background: color } : undefined}
            onClick={() => onChange({ color: color ?? "" })}
          />
        ))}
      </div>
      <hr />
      {children}
      <hr />
      <div className="panel-line">
        <button
          type="button"
          className="button ghost grow"
          onClick={onRecapture}
        >
          Recortar de novo
        </button>
        <button type="button" className="button ghost grow" onClick={onRemove}>
          Excluir
        </button>
      </div>
    </div>
  );
}

function JoinTimer({
  timers,
  onNew,
  onJoin,
}: {
  timers: { id: string; name: string; seconds: number }[];
  onNew: (seconds: number) => void;
  onJoin: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const parsed = parseTimer(text);

  if (!open)
    return (
      <button
        type="button"
        className="button ghost"
        onClick={() => setOpen(true)}
      >
        <Icon name="timers" size={16} />
        Juntar um timer
      </button>
    );
  return (
    <>
      <form
        className="panel-line"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          if (parsed) onNew(parsed.seconds);
        }}
      >
        <input
          // biome-ignore lint/a11y/noAutofocus: the field opens on request
          autoFocus
          aria-label="Tempo do timer"
          placeholder="Tempo: 10s, 1:30"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="button primary" disabled={!parsed}>
          Juntar
        </button>
      </form>
      {timers.length > 0 && (
        <div className="chips">
          {timers.map((timer) => (
            <button
              key={timer.id}
              type="button"
              className="chip"
              onClick={() => onJoin(timer.id)}
            >
              {timer.name}
              <span className="mono">{durationText(timer.seconds)}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
