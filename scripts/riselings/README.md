# Riselings: art generator

Every animation strip of the Riselings is drawn by rule from the still
sprites in `sprites/` (a 32 × 32 grid, exported at 8x). Nothing here is
hand-drawn frame by frame, so a change to a still sprite or to a rule
regenerates all of them.

```bash
python3 -m venv /tmp/riselings-venv
/tmp/riselings-venv/bin/pip install pillow numpy
PYTHON=/tmp/riselings-venv/bin/python sh scripts/riselings/regenerate.sh
```

`regenerate.sh` runs the generator into `apps/web/public/riselings/`, then
`sync-strips.mjs`, which writes the typed manifest the site reads
(`apps/web/src/lib/riselings/strips.generated.ts`) and copies the strips the
Companion draws into `apps/companion/public/riselings/` with its own manifest.

## What each file does

- `gen/px.py`: primitives (shift, overlay, silhouette, halo, eyes, blink, star, strip export).
- `gen/gen.py`: egg, hatch, idle and evolution for the five species, the Sir Brie moods, the Faísca and the Brie meal.
- `gen/walk.py`: the original Sir Brie overlay walk (`walk_brie`).
- `gen/headroom.py`: one-off fix that gave headroom to the adult and aura stills of Brie, Pipo and Brasa, whose plume, halo and hat tip were cut by the top row. The untouched originals are in `orig/`.
- `gen/extra.py`: the rules for the other bodies. Layers are anchored to each body's top (`bbox`) and mouth (`eyes()`), not to Brie's coordinates:
  - `mood_{humor}_{species}_{body}`: the seven moods for the 20 bodies.
  - `feed_{species}_{body}`: the Faísca throws a spark, the pet eats it (64 × 32).
  - `walk_{species}_{body}`: the 14 s overlay routine, 140 frames at 2x. Bodies that levitate (Mestre Bô and Bô with aura) float instead of stepping.
  - `tray_{species}_{body}_{32|16}`: three static frames (normal, trophy, napping): the whole body at 32 px, the head at 16 px.

`{body}` is 0 hatchling, 1 young, 2 adult, 3 adult with aura.

## Bodies that fill the grid

The biggest bodies fill the 32 × 32 grid, so a trophy or a flame has no room
above the head. For those, `extra.py` switches rule (`tight`):

- Trophy: `held_trophy_pos` searches the spot where a 7 × 6 trophy hides the
  fewest body pixels (never the eyes, preferably high and at a side) and draws
  it held up in front of the body, with a 1 px dark outline.
- Flames: `burning_rim` makes the upper outline of the body flicker orange and
  yellow, with embers on the free pixels around it.

Every combination is generated now, so `apps/web/public/riselings/fallbacks.json`
is an empty list. It stays as the place the generator writes anything the rules
cannot draw; `petSprite` still falls back to the idle strip for those. Hand-drawn
pixel art would only be an upgrade (a flame above the head instead of a burning rim).
