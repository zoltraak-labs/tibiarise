"""Moods, meals, the overlay walk and tray icons for every body.

The hand-made Sir Brie strips set the look. These rules reach the other
nineteen bodies by anchoring each layer (Z, flame, trophy, crumbs, bandage,
sparkles) to the body's own top (bbox) and mouth (eyes()), not to Brie's
coordinates. Bodies that levitate (Mestre Bo and Bo with aura) float.
"""
import json
import os
import sys

from px import *

NAMES = ('PETS', 'TW', 'breath_mid', 'feeding', 'idle_frames', 'split_float')


def setup(g):
    """gen.py hands over its helpers: importing it here would run it twice."""
    for name in NAMES:
        globals()[name] = g[name]

GOLD = hexc('#F6D365'); GOLD2 = hexc('#D9A93A')
ORANGE = hexc('#F07A4A'); YELLOW = hexc('#FFD45C'); PALE = hexc('#FFF0B8')
Z1 = hexc('#C9CAFF'); Z2 = hexc('#8C8DFF')
WHITE_P = hexc('#F2F2EF'); PINK = hexc('#F07B9B'); GREY = hexc('#9A9DA5')
HUMORS = ['normal', 'radiante', 'comendo', 'cochilando', 'curativo', 'trofeu', 'chamas']
TICK = {'normal': 120, 'cochilando': 160}
LEVITATE = {('bo', 2), ('bo', 3)}


def body_sprite(pid, stage):
    return load(PETS[pid]['st'][stage])


def anchors(a):
    x0, y0, x1, y1 = bbox(a)
    eb = eyes(a)
    cx = (x0 + x1) // 2
    if eb:
        mouth = ((min(e[0] for e in eb) + max(e[2] for e in eb)) // 2, max(e[3] for e in eb) + 3)
    else:
        mouth = (cx, y0 + int((y1 - y0) * 0.45))
    return dict(x0=x0, y0=y0, x1=x1, y1=y1, cx=cx, mouth=mouth, eyes=eb)


def make_room(a, need=9):
    """Moves the body down so a layer fits above the head, feet staying inside."""
    x0, y0, x1, y1 = bbox(a)
    d = max(0, min(need - y0, 31 - y1))
    return shift(a, 0, d) if d else a


def trophy(x, y):
    t = blank()
    rows = [
        '.YYYYY.',
        'YYWYYYY',
        'YYWYYYY',
        '.YYYYY.',
        '..YYY..',
        '..OOO..',
    ]
    pal = {'Y': GOLD, 'W': hexc('#FFF6D6'), 'O': GOLD2}
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch in pal:
                put(t, x + c, y + r, pal[ch])
    return t


def flame(x, y, k):
    f = blank()
    shapes = [
        ['..O..', '.OOO.', 'OOYOO', 'OYYYO', '.YYY.'],
        ['.O...', 'OOO..', 'OOYO.', 'OYYYO', '.YYY.'],
        ['..O..', '..OO.', '.OYOO', 'OYYYO', '.YYY.'],
        ['...O.', '.OOO.', 'OYYOO', 'OYYYO', '.YYY.'],
    ]
    pal = {'O': ORANGE, 'Y': YELLOW}
    rows = shapes[k % 4]
    for r, row in enumerate(rows):
        for c, ch in enumerate(row):
            if ch in pal:
                col = pal[ch] if k % 4 != 3 or ch == 'O' else hexc('#FFF0B8')
                put(f, x + c, y + r, col)
    return f


Z3 = [(0, 0), (1, 0), (2, 0), (1, 1), (0, 2), (1, 2), (2, 2)]
Z4 = [(0, 0), (1, 0), (2, 0), (3, 0), (2, 1), (1, 2), (0, 3), (1, 3), (2, 3), (3, 3)]


def corner_spots(an):
    return [(max(2, an['x0'] - 3), max(2, an['y0'] + 1)), (min(29, an['x1'] + 3), max(2, an['y0'] + 3)),
            (max(2, an['x0'] - 2), min(29, an['y1'] - 6)), (min(29, an['x1'] + 2), min(29, an['y1'] - 8))]


def tight(pid, stage, humor):
    """True when the body leaves no free rows above the head for the layer."""
    return humor in NEED and not has_room(pid, stage, humor)


def held_trophy_pos(a, an):
    """Where a 7 x 6 trophy hides the least of a body that fills the grid: held
    up at a side or a corner, in front of the body, never over the eyes."""
    t = trophy(0, 0)
    tm = t[:, :, 3] > 0
    bm = a[:, :, 3] > 0
    em = np.zeros(bm.shape, bool)
    for x0, y0, x1, y1 in an['eyes']:
        em[max(0, y0 - 1):y1 + 2, max(0, x0 - 1):x1 + 2] = True
    best = None
    for y in range(0, 27):
        for x in range(0, 26):
            win = (slice(y, y + 6), slice(x, x + 7))
            m = tm[0:6, 0:7]
            covered = int((bm[win] & m).sum())
            eyes_hit = int((em[win] & m).sum())
            # prefer high spots and the outer thirds of the body
            side = abs((x + 3) - an['cx'])
            cost = covered + 40 * eyes_hit + y * 0.25 - side * 0.15
            if best is None or cost < best[0]:
                best = (cost, x, y)
    return best[1], best[2]


def outlined(layer):
    """1 px dark outline around a layer so it reads over the body."""
    m = layer[:, :, 3] > 0
    o = blank()
    for y in range(32):
        for x in range(32):
            if not m[y, x]:
                for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                    Y, X = y + dy, x + dx
                    if 0 <= Y < 32 and 0 <= X < 32 and m[Y, X]:
                        o[y, x] = (*EYE, 255)
                        break
    return over(o, layer)


def burning_rim(a, an, i):
    """A body that fills the grid cannot carry a flame above its head, so its
    upper outline burns: the top edge flickers orange and yellow and embers
    rise from the free pixels around it."""
    f = a.copy()
    limit = an['y0'] + int((an['y1'] - an['y0']) * 0.45)
    cols = [ORANGE, YELLOW, ORANGE, PALE, ORANGE]
    for x in range(32):
        ys = np.where(a[:, x, 3] > 0)[0]
        if len(ys) == 0 or ys[0] > limit:
            continue
        y = int(ys[0])
        c = cols[(x * 2 + i * 3) % 5]
        put(f, x, y, c)
        if (x + i) % 3 == 0:
            put(f, x, y + 1, cols[(x + i) % 5] if (x + i) % 2 else ORANGE)
            if y > 0:
                put(f, x, y - 1, YELLOW if (x + i) % 2 else ORANGE)
    # embers on free pixels beside and above the body
    for j, (sx, sy) in enumerate(corner_spots(an)):
        if f[sy, sx, 3] == 0 and (i + j) % 3 != 2:
            put(f, sx, sy - ((i + j) % 3), ORANGE if (i + j) % 2 else YELLOW)
    return f


def tight_frames(pid, stage, humor, body, floats, an, ym):
    fr = []
    if humor == 'trofeu':
        tx, ty = held_trophy_pos(body, an)
        for i in range(12):
            tdy = [0, 0, -1, -1, 0, 0, 0, 0, -1, -1, 0, 0][i]
            bdy = [0, 0, 0, -1, -1, 0, 0, 0, 0, -1, -1, 0][i]
            f = shift(body, 0, bdy)
            for fa in floats:
                f = over(f, fa)
            f = over(f, outlined(trophy(tx, ty + tdy)))
            fr.append(f)
    else:
        for i in range(8):
            squash = i in (2, 3, 6, 7)
            f = compress(body, ym) if squash else body
            f = burning_rim(f, an, i)
            for fa in floats:
                f = over(f, fa)
            fr.append(f)
    return fr


def mood_frames(pid, stage, humor):
    base = body_sprite(pid, stage)
    lev = (pid, stage) in LEVITATE
    if humor == 'normal':
        return idle_frames(pid, stage, levitate=lev, sway=(pid == 'musgo'),
                           aura_ref=body_sprite(pid, 2) if stage == 3 else None)
    is_tight = tight(pid, stage, humor)
    if humor in ('trofeu', 'chamas') and not is_tight:
        base = make_room(base, NEED[humor])
    body, floats = split_float(base)
    an = anchors(body)
    ym = breath_mid(body)
    eb = an['eyes']
    top = an['y0']
    fr = []
    if is_tight:
        fr = tight_frames(pid, stage, humor, body, floats, an, ym)
        if lev:
            fr = [shift(f, 0, [0, 0, -1, -1, -1, -1, 0, 0][i % 8]) for i, f in enumerate(fr)]
        return fr
    if humor == 'radiante':
        spots = corner_spots(an)
        for i in range(12):
            dy = [0, -1, -2, -2, -1, 0, 0, 0, -1, -2, -1, 0][i]
            f = shift(body if dy < 0 or i not in (5, 6) else compress(body, ym), 0, dy)
            for k, fa in enumerate(floats):
                f = over(f, fa)
            for j, (sx, sy) in enumerate(spots):
                if f[sy, sx, 3] == 0:
                    f = star(f, sx, sy, TW[(i + j * 2) % 8])
            fr.append(f)
    elif humor == 'comendo':
        mx, my = an['mouth']
        for i in range(12):
            f = (compress(body, ym) if i % 2 == 1 else body).copy()
            for fa in floats:
                f = over(f, fa)
            if i % 4 == 1:
                for j in range(3):
                    put(f, mx + (j - 1) * 2, my + 1 + j, GOLD)
            if i % 4 == 2:
                for j in range(3):
                    put(f, mx + (j - 1) * 3, my + 3 + j, GOLD2)
            fr.append(f)
    elif humor == 'cochilando':
        closed = blink(body, eb) if eb else body
        zx, zy = min(an['x1'] - 1, 24), max(1, top - 1)
        for i in range(16):
            f = (compress(closed, ym) if 6 <= i < 14 else closed).copy()
            for fa in floats:
                f = over(f, fa)
            t = i % 8
            x = min(28, zx + t // 2 + (i // 8) * 1)
            y = max(0, zy - t)
            col = Z1 if t < 5 else Z2
            g = Z3 if t < 3 else Z4
            if t < 7:
                for dx, dy in g:
                    put(f, x + dx, y + dy, col)
            fr.append(f)
    elif humor == 'curativo':
        bx, by = an['x0'] + max(2, (an['x1'] - an['x0']) // 4), top + 2
        for i in range(12):
            d = [0, 0, 1, 1, 1, 0, 0, -1, -1, -1, 0, 0][i]
            f = tilt(body, top + 9, d)
            if i == 8 and eb:
                f = blink(f, eb)
            for dx, dy in [(0, -2), (0, -1), (-2, 0), (-1, 0), (0, 0), (1, 0), (2, 0), (0, 1), (0, 2)]:
                put(f, bx + dx + d, by + dy, WHITE_P)
            put(f, bx + d, by, PINK)
            put(f, bx + d - 1, by - 1, hexc('#D8D8D2'))
            for fa in floats:
                f = over(f, fa)
            fr.append(f)
    elif humor == 'trofeu':
        for i in range(12):
            tdy = [0, 0, -1, -1, 0, 0, 0, 0, -1, -1, 0, 0][i]
            bdy = [0, 0, 0, -1, -1, 0, 0, 0, 0, -1, -1, 0][i]
            f = shift(body, 0, bdy)
            for fa in floats:
                f = over(f, fa)
            f = over(f, trophy(an['cx'] - 3, max(0, top - 7) + tdy))
            fr.append(f)
    elif humor == 'chamas':
        for i in range(8):
            squash = i in (2, 3, 6, 7)
            f = compress(body, ym) if squash else body
            f = over(f, flame(an['cx'] - 2, max(0, top - 5) + (1 if squash else 0), i))
            for fa in floats:
                f = over(f, fa)
            if i % 2 == 0:
                put(f, an['x0'] - 1, max(0, top - 2 - (i % 4)), ORANGE)
            else:
                put(f, an['x1'] + 1, max(0, top - 3), YELLOW)
            fr.append(f)
    if lev:
        fr = [shift(f, 0, [0, 0, -1, -1, -1, -1, 0, 0][i % 8]) for i, f in enumerate(fr)]
    return fr


# ---------- walk (overlay) ----------
def walk_frames(pid, stage):
    base = body_sprite(pid, stage)
    lev = (pid, stage) in LEVITATE
    an = anchors(base)
    ym = breath_mid(base)
    eb = an['eyes']
    cut = an['y0'] + (an['y1'] - an['y0']) // 2
    feet_rows = (an['y1'] - 1, an['y1'])

    def feet_split(a):
        body = a.copy(); L = blank(); R = blank()
        for y in feet_rows:
            for x in range(32):
                if a[y, x, 3]:
                    (L if x < an['cx'] else R)[y, x] = a[y, x]
                    body[y, x] = 0
        return body, L, R

    def pose(step=None, dy=0, blinkit=False, crouch=False, lean=0, flip=False):
        b = blink(base, eb) if (blinkit and eb) else base
        if lev:
            f = shift(b, 0, [0, 0, -1, -1][(0 if step is None else {'L': 1, 'R': 3}[step]) % 4] + dy)
            if crouch:
                f = compress(f, ym)
        else:
            body, L, R = feet_split(b)
            if crouch:
                body = compress(body, ym)
            if lean:
                body = tilt(body, cut, lean)
            lf = shift(L, 0, -1) if step == 'L' else L
            rf = shift(R, 0, -1) if step == 'R' else R
            f = over(over(shift(body, 0, -1 if step in ('L', 'R') else 0), lf), rf)
            f = shift(f, 0, dy)
        if flip:
            f = f[:, ::-1].copy()
        return f

    sx = min(29, an['cx'])
    fr = []
    for i in range(8):
        fr.append(pose(crouch=i in (3, 4), blinkit=i == 6))
    cyc = ['L', None, 'R', None]
    for i in range(40):
        fr.append(pose(step=cyc[i % 4], lean=1))
    for i, fl in enumerate([False, False, True, True, False, False, True, False]):
        fr.append(pose(flip=fl, blinkit=i == 5))
    top = max(3, an['y0'] - 3)
    for i in range(16):
        if i < 4:
            f = pose(); f = star(f, sx, top - (i % 2), 2 if i % 2 else 3)
        elif i < 6:
            f = pose(crouch=True); f = star(f, sx, top, 3)
        elif i < 9:
            f = pose(dy=[-3, -5, -4][i - 6])
            if i == 6:
                f = star(f, sx, top, 2)
        elif i < 11:
            f = pose(dy=[-2, 0][i - 9])
            for dx, ddy in [(-3, -1), (3, -2), (0, -3)]:
                put(f, sx + dx * (i - 8), 4 + ddy + (i - 9) * 2, GOLD)
        else:
            k = i - 11
            f = pose(dy=[0, -2, -3, -2, 0][k])
            for j, (px_, py_) in enumerate(corner_spots(an)):
                if f[py_, px_, 3] == 0:
                    f = star(f, px_, py_, TW[(k + j * 2) % 8])
        fr.append(f)
    for i in range(40):
        fr.append(pose(step=cyc[i % 4], lean=1, flip=True))
    for i in range(12):
        fr.append(pose(flip=(i // 2) % 2 == 1, dy=[0, -1, -2, -1][i % 4] if i < 8 else 0, blinkit=i == 9))
    for i in range(16):
        fr.append(pose(crouch=(i % 8) in (4, 5, 6, 7), blinkit=i == 10))
    assert len(fr) == 140
    return fr


# ---------- tray icons ----------
def head_crop(a, an):
    """16 x 16 window on the head, at native pixels."""
    left = max(0, min(16, an['cx'] - 8))
    topy = max(0, min(16, an['y0'] - 1))
    return a[topy:topy + 16, left:left + 16].copy()


def tray_frames(pid, stage):
    """Three frames: normal, trophy, napping. Returns (full 32 px, head 16 px)."""
    full = []
    heads = []
    base = body_sprite(pid, stage)
    for state in ('normal', 'trofeu', 'cochilando'):
        if state == 'normal':
            f = base
        elif state == 'trofeu':
            if tight(pid, stage, 'trofeu'):
                tx, ty = held_trophy_pos(base, anchors(base))
                f = over(base, outlined(trophy(tx, ty)))
            else:
                room = make_room(base, NEED['trofeu'])
                f = over(room, trophy(anchors(room)['cx'] - 3, max(0, bbox(room)[1] - 7)))
        else:
            an = anchors(base)
            f = blink(base, an['eyes']) if an['eyes'] else base
            for dx, dy in Z3:
                put(f, min(28, an['x1'] - 1) + dx, max(0, an['y0'] - 3) + dy, Z1)
        full.append(f)
        heads.append(head_crop(f, anchors(f)))
    return full, heads


def save_still_strip(frames, path, scale=1):
    save_strip(frames, path, scale=scale)


NEED = {'trofeu': 8, 'chamas': 7}


def has_room(pid, stage, humor):
    """A layer above the head needs free rows; the biggest bodies fill the grid."""
    need = NEED[humor]
    return bbox(make_room(body_sprite(pid, stage), need))[1] >= need - 1


def emit_all(emit, man, out):
    fallbacks = []
    for pid in PETS:
        for s in range(4):
            for h in HUMORS:
                emit(f'mood_{h}_{pid}_{s}', mood_frames(pid, s, h), TICK.get(h, 110))
            emit(f'feed_{pid}_{s}', feeding(pid, s), 100)
            # 140 frames: kept at 2x so the strip stays under browser texture limits.
            frames = walk_frames(pid, s)
            save_strip(frames, f'{out}/walk_{pid}_{s}.png', scale=2)
            man[f'walk_{pid}_{s}'] = {'n': 140, 'tick': 100, 'w': 32, 'h': 32}
    # Tray icons are static: native pixels, three states side by side.
    for pid in PETS:
        for s in range(4):
            full, heads = tray_frames(pid, s)
            for name, frames in (('32', full), ('16', heads)):
                save_strip(frames, f'{out}/tray_{pid}_{s}_{name}.png', scale=1)
                man[f'tray_{pid}_{s}_{name}'] = {
                    'n': 3, 'tick': 0, 'w': frames[0].shape[1], 'h': frames[0].shape[0]}
    # Combinations the rules cannot draw: the site plays the body's idle instead.
    json.dump(sorted(fallbacks), open(f'{out}/fallbacks.json', 'w'), indent=1)
