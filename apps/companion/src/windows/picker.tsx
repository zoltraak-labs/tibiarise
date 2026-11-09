import { useEffect, useRef, useState } from "react";
import {
  type MirrorArea,
  mirrorCommands,
  type PickerInfo,
  type Rect,
} from "../lib/companion";

type Box = { x: number; y: number; w: number; h: number };
type Corner = "nw" | "ne" | "sw" | "se";
type Drag =
  | { kind: "move"; id: string; start: Point; origin: Box }
  | { kind: "resize"; id: string; corner: Corner; start: Point; origin: Box };
type Point = { x: number; y: number };

const MIN = 8;

function normalise(a: Point, b: Point): Box {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}

function resized(origin: Box, corner: Corner, dx: number, dy: number): Box {
  let { x, y, w, h } = origin;
  if (corner.includes("e")) w += dx;
  if (corner.includes("s")) h += dy;
  if (corner.includes("w")) {
    x += dx;
    w -= dx;
  }
  if (corner.includes("n")) {
    y += dy;
    h -= dy;
  }
  return { x, y, w: Math.max(w, 1), h: Math.max(h, 1) };
}

/**
 * A transparent layer over the Tibia window. The game keeps playing below;
 * the player drags the exact crop they want, or moves and resizes one that
 * exists. This page never sees the game's pixels: it only tracks the mouse.
 */
export function Picker() {
  const dpr = window.devicePixelRatio || 1;
  const [info, setInfo] = useState<PickerInfo | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [name, setName] = useState("");
  const [scale, setScale] = useState(2);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  // The area being dragged, in CSS pixels, until the mouse is released.
  const [live, setLive] = useState<{ id: string; box: Box } | null>(null);
  const drag = useRef<Drag | null>(null);
  const start = useRef<Point | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    mirrorCommands.pickerInfo().then(setInfo);
  }, []);

  const cancel = () => mirrorCommands.closePicker();

  const toPhysical = (b: Box): Rect => ({
    x: Math.round(b.x * dpr),
    y: Math.round(b.y * dpr),
    w: Math.round(b.w * dpr),
    h: Math.round(b.h * dpr),
  });

  const toCss = (area: MirrorArea): Box => ({
    x: area.crop.x / dpr,
    y: area.crop.y / dpr,
    w: area.crop.w / dpr,
    h: area.crop.h / dpr,
  });

  async function create() {
    if (!box) return;
    try {
      await mirrorCommands.createArea(
        name.trim() || "Área",
        toPhysical(box),
        scale,
      );
    } catch (reason) {
      setError(String(reason));
    }
  }

  async function saveExisting(id: string, next: Box) {
    try {
      setInfo(await mirrorCommands.editCrop(id, toPhysical(next)));
      setError(null);
    } catch (reason) {
      setError(String(reason));
    }
    setLive(null);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") return void cancel();
      const step = (event.shiftKey ? 10 : 1) / dpr;
      const arrows: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const move = arrows[event.key];
      if (move && selected && info) {
        const area = info.areas.find((item) => item.id === selected);
        if (area) {
          event.preventDefault();
          const current = toCss(area);
          void saveExisting(selected, {
            ...current,
            x: current.x + move[0],
            y: current.y + move[1],
          });
        }
        return;
      }
      if (!box || document.activeElement === nameInput.current) {
        if (event.key === "Enter" && box) void create();
        return;
      }
      if (move) {
        event.preventDefault();
        setBox({ ...box, x: box.x + move[0], y: box.y + move[1] });
      } else if (event.key === "Enter") void create();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function down(event: React.PointerEvent) {
    const target = event.target as HTMLElement;
    if (target.closest(".picker-form, .picker-bar")) return;
    const existing = target.closest<HTMLElement>("[data-area]");
    const point = { x: event.clientX, y: event.clientY };
    if (existing && info) {
      const id = existing.dataset.area as string;
      const area = info.areas.find((item) => item.id === id);
      if (!area) return;
      const corner = target.dataset.corner as Corner | undefined;
      const origin = toCss(area);
      drag.current = corner
        ? { kind: "resize", id, corner, start: point, origin }
        : { kind: "move", id, start: point, origin };
      setSelected(id);
      setLive({ id, box: origin });
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      return;
    }
    setSelected(null);
    start.current = point;
    setBox({ ...point, w: 0, h: 0 });
    setDrawing(true);
    setError(null);
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  function move(event: React.PointerEvent) {
    const point = { x: event.clientX, y: event.clientY };
    const current = drag.current;
    if (current) {
      const dx = point.x - current.start.x;
      const dy = point.y - current.start.y;
      setLive({
        id: current.id,
        box:
          current.kind === "move"
            ? {
                ...current.origin,
                x: current.origin.x + dx,
                y: current.origin.y + dy,
              }
            : resized(current.origin, current.corner, dx, dy),
      });
      return;
    }
    if (!drawing || !start.current) return;
    setBox(normalise(start.current, point));
  }

  function up() {
    if (drag.current) {
      const finished = live;
      drag.current = null;
      if (finished) void saveExisting(finished.id, finished.box);
      return;
    }
    setDrawing(false);
    if (box && (box.w * dpr < MIN || box.h * dpr < MIN)) setBox(null);
    else setTimeout(() => nameInput.current?.focus(), 0);
  }

  const formLeft = box
    ? Math.min(box.x, (info?.clientSize[0] ?? 0) / dpr - 240)
    : 0;
  const formTop = box ? box.y + box.h + 12 : 0;

  return (
    <div
      className="picker"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
    >
      <div className="picker-bar">
        <strong>Criando área</strong>
        <span>Arraste sobre o que quer ver, ou mova uma área existente</span>
        <span className="mono">
          setas 1 px · Shift 10 px · Enter cria · Esc sai
        </span>
        <button className="button ghost" onClick={cancel}>
          Concluir
        </button>
      </div>

      {info?.areas.map((area) => {
        const shown = live?.id === area.id ? live.box : toCss(area);
        return (
          <div
            key={area.id}
            data-area={area.id}
            className={`picker-existing ${selected === area.id ? "selected" : ""}`}
            style={{
              left: shown.x,
              top: shown.y,
              width: shown.w,
              height: shown.h,
            }}
          >
            <span>{area.name}</span>
            {selected === area.id &&
              (["nw", "ne", "sw", "se"] as const).map((corner) => (
                <i
                  key={corner}
                  data-corner={corner}
                  className={`handle handle-${corner}`}
                />
              ))}
          </div>
        );
      })}

      {box && (
        <div
          className="picker-box"
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
        >
          <span className="mono">
            {Math.round(box.w * dpr)} × {Math.round(box.h * dpr)}
          </span>
        </div>
      )}

      {error && !box && <p className="picker-error">{error}</p>}

      {box && !drawing && (
        <form
          className="picker-form"
          style={{ left: Math.max(8, formLeft), top: formTop }}
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <label className="field">
            Nome
            <input
              ref={nameInput}
              value={name}
              placeholder="Colar"
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <div className="segmented" role="radiogroup" aria-label="Tamanho">
            {[1, 2, 3].map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={scale === value}
                className={scale === value ? "on" : ""}
                onClick={() => setScale(value)}
              >
                {value}×
              </button>
            ))}
          </div>
          {error && <p className="negative">{error}</p>}
          <div className="actions">
            <button
              type="button"
              className="button ghost"
              onClick={() => setBox(null)}
            >
              Refazer
            </button>
            <button type="submit" className="button primary">
              Criar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
