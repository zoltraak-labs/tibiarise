/**
 * Dev only: a drawing that stands in for the Tibia window, and for Windows
 * drawing crops of it over a page (`mirror_draw`). Nothing here ships.
 */
import type { Drawing } from "../lib/companion";

export const CLIENT = { x: 60, y: 80, w: 1280, h: 720 };
const SLOT = 34;
const COLORS = [
  "#ff7a1c",
  "#8fe2ff",
  "#d99bff",
  "#7bf29a",
  "#ff5a5a",
  "#a5d34a",
];

const game = document.createElement("canvas");
game.width = CLIENT.w;
game.height = CLIENT.h;

function slot(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  text: string,
) {
  c.fillStyle = "#1c1e22";
  c.fillRect(x, y, SLOT, SLOT);
  c.fillStyle = color;
  c.beginPath();
  c.arc(x + SLOT / 2, y + SLOT / 2, 10, 0, 7);
  c.fill();
  c.fillStyle = "#fff";
  c.font = "bold 11px sans-serif";
  c.fillText(text, x + 3, y + SLOT - 4);
  c.strokeStyle = "#000";
  c.strokeRect(x + 0.5, y + 0.5, SLOT - 1, SLOT - 1);
}

function paint() {
  const c = game.getContext("2d");
  if (!c) return;
  for (let y = 0; y < 600; y += 40)
    for (let x = 0; x < 1040; x += 40) {
      c.fillStyle = (x * 7 + y * 13) % 3 ? "#5f5b55" : "#57534d";
      c.fillRect(x, y, 40, 40);
    }
  c.fillStyle = "#d9a23a";
  c.fillRect(505, 270, 30, 44);
  c.fillStyle = "#2b2c2f";
  c.fillRect(1040, 0, 240, 720);
  c.fillRect(0, 600, 1040, 120);
  const t = Math.floor(performance.now() / 1000);
  slot(c, 1058, 18, "#e8c34a", String(200 - (t % 200)));
  slot(c, 1058, 94, "#4fd0ff", `${20 - (t % 20)}m`);
  COLORS.forEach((color, i) => {
    slot(c, 40 + i * 38, 606, color, String(i + 1));
  });
  c.fillStyle = "#17181a";
  c.fillRect(1052, 226, 220, 160);
  ["Dragon Lord", "Dragon", "Dragon"].forEach((name, i) => {
    c.fillStyle = "#ddd";
    c.font = "13px sans-serif";
    c.fillText(name, 1064, 250 + i * 44);
    c.fillStyle = "#4fd35a";
    c.fillRect(1064, 258 + i * 44, 60 + ((t * 7 + i * 40) % 120), 6);
  });
}

const drawn = new Map<
  string,
  { canvas: HTMLCanvasElement; drawing: Drawing }
>();

export function draw(drawings: Drawing[]) {
  const dpr = window.devicePixelRatio || 1;
  for (const [key, { canvas }] of drawn)
    if (!drawings.some((drawing) => drawing.key === key)) {
      canvas.remove();
      drawn.delete(key);
    }
  for (const drawing of drawings) {
    let canvas = drawn.get(drawing.key)?.canvas;
    if (!canvas) {
      canvas = document.createElement("canvas");
      document.body.append(canvas);
    }
    const { crop, dest } = drawing;
    canvas.width = crop.w;
    canvas.height = crop.h;
    // Over everything and blind to the mouse, as Windows draws it.
    canvas.style.cssText = `position:fixed;z-index:9;pointer-events:none;left:${dest.x / dpr}px;top:${dest.y / dpr}px;width:${dest.w / dpr}px;height:${dest.h / dpr}px`;
    drawn.set(drawing.key, { canvas, drawing });
  }
  copy();
}

function copy() {
  for (const { canvas, drawing } of drawn.values()) {
    const { x, y, w, h } = drawing.crop;
    canvas.getContext("2d")?.drawImage(game, x, y, w, h, 0, 0, w, h);
  }
}

/** Puts the fake client behind a page that covers the screen. */
export function showBehind() {
  const dpr = window.devicePixelRatio || 1;
  game.style.cssText = `position:fixed;z-index:-1;left:${CLIENT.x / dpr}px;top:${CLIENT.y / dpr}px;width:${CLIENT.w / dpr}px`;
  document.documentElement.style.background = "#101114";
  document.body.append(game);
}

paint();
setInterval(() => {
  paint();
  copy();
}, 250);
