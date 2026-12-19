import { continueRender, delayRender, staticFile } from "remotion";

// TibiaRise dark tokens. Allo is loaded from the static cuts already in the repo.
export const C = {
  bg: "#0D0E10",
  surface: "#16171A",
  soft: "#202227",
  line: "#26282D",
  text: "#F2F2EF",
  muted: "#9A9DA5",
  brand: "#8C8DFF",
  onBrand: "#0D0E10",
  brandText: "#A9AAFF",
  brandTint: "#1E1F38",
  gold: "#F6D365",
  goldBg: "#2A2414",
  success: "#7FE3AC",
  danger: "#FF8A80",
} as const;

const fontWait = delayRender("Loading Allo");

const faces = [
  new FontFace("Allo", `url(${staticFile("fonts/Allo-400.ttf")})`, {
    weight: "400",
  }),
  new FontFace("Allo", `url(${staticFile("fonts/Allo-600.ttf")})`, {
    weight: "600",
  }),
  new FontFace(
    "Allo Display",
    `url(${staticFile("fonts/AlloDisplay-500.ttf")})`,
    { weight: "500" },
  ),
  new FontFace(
    "Allo Display",
    `url(${staticFile("fonts/AlloDisplay-600.ttf")})`,
    { weight: "600" },
  ),
];

Promise.all(faces.map((face) => face.load()))
  .then((loaded) => {
    for (const face of loaded) {
      // DOM lib typings in this project omit FontFaceSet.add.
      (document.fonts as FontFaceSet & { add(font: FontFace): void }).add(face);
    }
    continueRender(fontWait);
  })
  .catch((error) => {
    console.error(error);
    continueRender(fontWait);
  });

export const FONT = {
  display: "Allo Display",
  ui: "Allo",
  // Kept as the name for data text. Allo, with tabular figures in the scenes.
  mono: "Allo",
};

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
export const DURATION = 1260; // 42 s, the length of the soundtrack

// The soundtrack runs at 110 BPM with its first beat at 1.94 s
// (measured from the onset envelope). Scene cuts and key hits snap to it.
const FIRST_BEAT = 1.94;
const BEAT = 60 / 110;
export const beat = (k: number) => Math.round((FIRST_BEAT + k * BEAT) * FPS);

// Scene boundaries in absolute frames, snapped to the nearest beat of the
// music sections (5 s, 12 s, 20 s, 30 s, 37 s).
export const SCENES = {
  intro: { from: 0, to: beat(6), beat: 0 },
  problem: { from: beat(6), to: beat(19), beat: 6 },
  pairing: { from: beat(19), to: beat(33), beat: 19 },
  loop: { from: beat(33), to: beat(51), beat: 33 },
  clipboard: { from: beat(51), to: beat(64), beat: 51 },
  outro: { from: beat(64), to: DURATION, beat: 64 },
} as const;

export type SceneKey = keyof typeof SCENES;

/** Frame of beat `k` counted from the start of a scene, in scene-local frames. */
export const localBeat = (scene: SceneKey, k: number) =>
  beat(SCENES[scene].beat + k) - SCENES[scene].from;

/** Frame of the poster still (middle of scene 4, both destinations visible). */
export const POSTER_FRAME = SCENES.loop.from + 240;
