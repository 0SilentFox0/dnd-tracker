"""Post-pass over ashan-masks.py output: light shallow band in the north, fatter tiny islets (the blurred land field eats <6 px ones)."""
import sys
from collections import deque

import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
ISLET_MAX, GROW = 260, 2
COAST_ERODE, MOUNT_INSET = 1, 9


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


core = shrink(land, COAST_ERODE)
grown = np.where(grown & ~land, grown, core | (grown & ~land))
grown |= core
inland = shrink(land, MOUNT_INSET)
m0[..., 2] = np.where(m0[..., 2] > 127, 255, 0) * inland
k = w / 800
m0[int(240 * k):int(320 * k), int(560 * k):int(660 * k), 2] = 0  # plains east of Stoneheim stay mountain-free
m0[..., 0] = np.where(grown, 255, 0)
yy = np.arange(h)[:, None] / h
band = np.clip((0.26 - yy) / 0.16, 0, 1) * np.ones((1, w))
m2[..., 3] = np.maximum(m2[..., 3], (band * 255 * (~grown)).astype(np.uint8))
Image.fromarray(m0).save(f'{dst}/m0.png')
Image.fromarray(m2).save(f'{dst}/m2.png')
print('islets grown', n)
