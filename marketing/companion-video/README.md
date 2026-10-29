# TibiaRise Companion explainer video

A 42-second explainer for the Companion landing page (`tibiarise.app/companion`),
built with [Remotion](https://www.remotion.dev) 4. One component renders both
languages through a `lang` prop, exposed as two compositions:
`companion-pt` and `companion-en`.

This folder is a standalone npm project. It is not one of the monorepo
workspaces, so run npm here, not at the repo root.

## Setup

```bash
cd marketing/companion-video
npm install
```

Rendering downloads a headless Chrome on first run, and fonts (Fraunces, Geist,
Geist Mono) come from Google Fonts through `@remotion/google-fonts`, so the
first render needs network access.

## Preview

```bash
npm start   # opens Remotion Studio
```

Pick `companion-pt` or `companion-en` in the sidebar and scrub the timeline.
Scenes show up as named sequences.

## Render

```bash
npm run render      # both languages
npm run render:pt   # Portuguese only
npm run render:en   # English only
node render.mjs --stills   # check frames for both languages into ./out/stills
```

`render.mjs` writes to `apps/web/public/companion/`:

- `companion-pt.mp4`, `companion-en.mp4`: 1920×1080, 30 fps, H.264 (CRF 28,
  preset slow), yuv420p, AAC 128 kb/s, faststart (Remotion moves the moov atom
  to the front for MP4 by default)
- `companion-pt.jpg`, `companion-en.jpg`: poster stills from scene 4

## Where things live

- `src/copy.ts`: all on-screen text in both languages. Copy is final, so edit
  with care. A `\n` in a caption forces a line break.
- `src/theme.ts`: colour tokens, fonts, and the beat grid. Scene cuts snap to
  the soundtrack's beats (110 BPM, first beat at 1.94 s), so if the music
  changes, update `FIRST_BEAT`/`BEAT` and the `SCENES` table.
- `src/scenes/*`: one file per scene. Timings inside a scene are in
  scene-local frames, mostly expressed with `localBeat(scene, k)`.
- `src/components/*`: the brand mark, backdrop, staggered text, scene shell
  (camera push and exit), and small UI pieces.
- `public/soundtrack.mp3`: the 42 s instrumental.

## Licence

Remotion is free for individuals and companies with up to 3 people. Larger
teams need a company licence from remotion.pro.
