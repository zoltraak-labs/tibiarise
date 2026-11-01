"""Gives headroom to the stills whose head item touches row 0.

The adult and aura bodies of Brie, Pipo and Brasa were drawn with the plume,
the halo or the hat tip on the top row, flat cut by the grid. Feet sit on the
bottom row, so the body cannot just move down. Instead two near-duplicate rows
of the torso are removed, the upper part moves down by two, and the top is
closed with two rows that taper like a cap. Run once; the result is committed
to scripts/riselings/sprites (the originals stay in scripts/riselings/orig).

    python3 headroom.py
"""
import os
import shutil
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SPRITES = os.path.join(HERE, '..', 'sprites')
ORIG = os.path.join(HERE, '..', 'orig')
NAMES = ['brie-3', 'brie-lend', 'pipo-3', 'pipo-lend', 'brasa-3', 'brasa-lend']
CELL = 8


def to_grid(path):
    return np.array(Image.open(path).convert('RGBA').resize((32, 32), Image.NEAREST))


def to_png(grid, path):
    Image.fromarray(grid).resize((32 * CELL, 32 * CELL), Image.NEAREST).save(path, optimize=True)


def row_diff(a, i, j):
    """How many pixels differ between rows i and j."""
    return int((a[i] != a[j]).any(axis=1).sum())


def pick_rows(a, count=2):
    """The rows most like the row above them, in the lower half of the body."""
    ys = np.where(a[:, :, 3] > 0)[0]
    top, bottom = int(ys.min()), int(ys.max())
    start = top + int((bottom - top) * 0.55)
    scored = sorted(range(start, bottom - 2), key=lambda r: (row_diff(a, r, r - 1), -r))
    chosen = []
    for r in scored:
        if all(abs(r - c) > 1 for c in chosen):
            chosen.append(r)
        if len(chosen) == count:
            break
    return sorted(chosen)


def cap(row, shrink):
    """A copy of `row` with `shrink` fewer pixels on each side."""
    xs = np.where(row[:, 3] > 0)[0]
    out = np.zeros_like(row)
    lo, hi = int(xs.min()), int(xs.max())
    if hi - lo + 1 <= 2 * shrink + 1:
        shrink = max(0, (hi - lo) // 2 - 0)
    lo, hi = lo + shrink, hi - shrink
    out[lo:hi + 1] = row[lo:hi + 1]
    return out


def fix(a):
    removed = pick_rows(a)
    keep = [r for r in range(32) if r not in removed]
    body = a[keep]                       # 30 rows
    out = np.zeros_like(a)
    out[2:32] = body                     # two empty rows on top
    top = out[2]
    out[1] = cap(top, 1)
    out[0] = cap(top, 2)
    return out, removed


def main():
    os.makedirs(ORIG, exist_ok=True)
    for name in NAMES:
        src = os.path.join(SPRITES, f'{name}.png')
        backup = os.path.join(ORIG, f'{name}.png')
        if not os.path.exists(backup):
            shutil.copy(src, backup)
        grid, removed = fix(to_grid(backup))
        to_png(grid, src)
        print(name, 'rows removed', removed)


if __name__ == '__main__':
    main()
