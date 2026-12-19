"""Post-pass over ashan-masks.py output: stepped shallow plateaus in the north, fatter tiny islets (the blurred land field eats <6 px ones)."""
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
REF = sys.argv[3] if len(sys.argv) > 3 else None
ISLET_MAX, GROW = 420, 2
REF_ISLET_MAX = 1500
SHIPS = ((140, 175, 175, 205), (432, 376, 474, 408))  # ref ships read as land; not islands
COAST_ERODE, MOUNT_INSET, NORTH_INSET = 1, 9, 17
BAY_CLOSE, BAY_WIDEN = 10, 3  # the blurred land field fills narrow bays and straits: widen them in the mask
MISSED_ISLETS = ((201, 94), (521, 91), (156, 260), (602, 354))  # ref px; below the ref component floor of the painter
ISLET_R = 3.2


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
def grow(m, n):
    for _ in range(n):
        k = m.copy()
        k[1:] |= m[:-1]; k[:-1] |= m[1:]; k[:, 1:] |= m[:, :-1]; k[:, :-1] |= m[:, 1:]
        m = k
    return m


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

yy0, xx0 = np.mgrid[0:h, 0:w]
for ix, iy in MISSED_ISLETS:
    grown |= (xx0 - ix * w / 800) ** 2 + (yy0 - iy * h / 600) ** 2 <= (ISLET_R * w / 800) ** 2
bays = shrink(grow(land, BAY_CLOSE), BAY_CLOSE) & ~land
widen = grow(bays, BAY_WIDEN)
core = shrink(land, COAST_ERODE) & ~widen
grown = np.where(grown & ~land, grown, core | (grown & ~land))
grown |= core
grown &= ~(widen & land)
inland = shrink(land, MOUNT_INSET)
north = shrink(land, NORTH_INSET)
rows = (np.arange(h) < int(h * 0.4))[:, None]
inland = np.where(rows, north, inland)
m0[..., 2] = np.where(m0[..., 2] > 127, 255, 0) * inland
k = w / 800
m0[int(240 * k):int(320 * k), int(560 * k):int(660 * k), 2] = 0  # plains east of Stoneheim stay mountain-free
m0[..., 0] = np.where(grown, 255, 0)
m6 = load(6)
# soft painted relief on the Ranaar plain: large smooth blobs in the hills channel
rng = np.random.default_rng(7)
blob = np.array(Image.fromarray((rng.random((h // 40, w // 40)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)).astype(np.float32) / 255
plain = np.zeros((h, w), np.float32)
plain[int(150 * h / 600):int(330 * h / 600), int(500 * w / 800):] = 1
plain = np.array(Image.fromarray((plain * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(12))).astype(np.float32) / 255
m6[..., 1] = np.maximum(m6[..., 1], (np.clip((blob - 0.3) * 2.2, 0, 0.75) * plain * 255 * grown).astype(np.uint8))
Image.fromarray(m6).save(f'{dst}/m6.png')
yy = np.arange(h)[:, None] / h
s_t = 1 - np.clip((yy - 0.08) / 0.34, 0, 1)  # target shallow share, smootherstep from the north to y=.42
s_t = s_t ** 3 * (s_t * (s_t * 6 - 15) + 10)
sm = lambda x: x * x * (3 - 2 * x)
wg = np.linspace(0, 0.7, 2001)
sg = sm(wg / 0.7) ** 1.4  # the shader's shallow = pow(smoothstep(0, .7, w), 1.4); invert it
band = np.interp(s_t.ravel(), sg, wg).reshape(s_t.shape) * np.ones((1, w))  # smooth ramp: bright sets the field's dither to 0
m2[..., 3] = np.maximum(m2[..., 3], (band * 255 * (~grown)).astype(np.uint8))
Image.fromarray(m0).save(f'{dst}/m0.png')
Image.fromarray(m2).save(f'{dst}/m2.png')
print('islets grown', n)
