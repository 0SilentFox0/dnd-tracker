"""Post-pass over ashan-masks.py output: stepped shallow plateaus in the north, fatter tiny islets (the blurred land field eats <6 px ones)."""
import sys
from collections import deque

import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
REF = sys.argv[3] if len(sys.argv) > 3 else None
ISLET_MAX, GROW = 420, 1
REF_ISLET_MAX = 1500
SHIPS = ((140, 175, 175, 205), (432, 376, 474, 408))  # ref ships read as land; not islands
COAST_ERODE, MOUNT_INSET, NORTH_INSET = 1, 9, 17


def load(i):
    return np.array(Image.open(f'{src}/m{i}.png').convert('RGBA'))


m0, m2 = load(0), load(2)
land = m0[..., 0] > 127
h, w = land.shape
seen = np.zeros_like(land)
grown = land.copy()
n = 0
for y0, x0 in zip(*np.nonzero(land)):
    if seen[y0, x0]:
        continue
    comp, q = [], deque([(y0, x0)])
    seen[y0, x0] = True
    while q:
        y, x = q.popleft()
        comp.append((y, x))
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and land[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    if len(comp) <= ISLET_MAX:
        n += 1
        for y, x in comp:
            grown[max(0, y - GROW):y + GROW + 1, max(0, x - GROW):x + GROW + 1] = True
def shrink(m, n):
    for _ in range(n):
        k = m.copy()
        k[1:] &= m[:-1]; k[:-1] &= m[1:]; k[:, 1:] &= m[:, :-1]; k[:, :-1] &= m[:, 1:]
        m = k
    return m


if REF:
    sys.path.insert(0, __file__.rsplit('/', 1)[0])
    import compare as C

    ref = Image.open(REF).convert('RGB')
    rl = ~C.ashan_sea_mask(ref)
    rh, rw = rl.shape
    rseen = np.zeros_like(rl)
    paint = np.zeros((rh, rw), dtype=bool)
    added = 0
    for y0, x0 in zip(*np.nonzero(rl)):
        if rseen[y0, x0]:
            continue
        comp, q = [], deque([(y0, x0)])
        rseen[y0, x0] = True
        while q:
            y, x = q.popleft()
            comp.append((y, x))
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < rh and 0 <= nx < rw and rl[ny, nx] and not rseen[ny, nx]:
                    rseen[ny, nx] = True
                    q.append((ny, nx))
        cy, cx = np.mean([c[0] for c in comp]), np.mean([c[1] for c in comp])
        if 20 <= len(comp) <= REF_ISLET_MAX and not any(a <= cx <= c and b <= cy <= d for a, b, c, d in SHIPS):
            for y, x in comp:
                paint[y, x] = True
            added += 1
    big = np.array(Image.fromarray((paint * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)) > 100
    grown |= big & ~land
    print('ref islets painted', added)

core = shrink(land, COAST_ERODE)
grown = np.where(grown & ~land, grown, core | (grown & ~land))
grown |= core
inland = shrink(land, MOUNT_INSET)
north = shrink(land, NORTH_INSET)
rows = (np.arange(h) < int(h * 0.4))[:, None]
inland = np.where(rows, north, inland)
m0[..., 2] = np.where(m0[..., 2] > 127, 255, 0) * inland
k = w / 800
m0[int(240 * k):int(320 * k), int(560 * k):int(660 * k), 2] = 0  # plains east of Stoneheim stay mountain-free
m0[..., 0] = np.where(grown, 255, 0)
yy = np.arange(h)[:, None] / h
# the shader dithers the field, so mid values mottle: keep two plateaus with narrow steps
band = (np.interp(yy, [0, 0.1, 0.12, 0.3, 0.32], [1, 1, 0.59, 0.59, 0]) * np.ones((1, w)))
m2[..., 3] = np.maximum(m2[..., 3], (band * 255 * (~grown)).astype(np.uint8))
Image.fromarray(m0).save(f'{dst}/m0.png')
Image.fromarray(m2).save(f'{dst}/m2.png')
print('islets grown', n)
