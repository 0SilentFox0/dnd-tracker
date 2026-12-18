"""Compare a baked world render with the Inkarnate reference: land colour stats, regions, beach width."""
import argparse, json, os, sys
import numpy as np
from PIL import Image

REF = '/Users/silentfox/Work/terrain-src/audit-2026-12-18/ref-inkarnate-arturia.webp'
BAKED = os.path.join(os.path.dirname(__file__), '../../../.superpowers/sdd/2026-12-18-terrain-rework-b2-atlas/tools/art_baked.webp')
REGIONS = {'forest': (420, 220, 520, 300), 'snow': (230, 200, 330, 300), 'desert': (680, 180, 780, 260),
           'sea': (20, 450, 120, 550), 'faewood': (350, 600, 450, 650)}
CROP_REGIONS = ('forest', 'snow', 'desert', 'faewood')
BAKED_SCALE = 4


def hsv(im):
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    h = np.asarray(im.convert('HSV')).astype(np.float32)
    return a, h[..., 0] * 360 / 255, h[..., 1] / 255, h[..., 2] / 255


def sea_mask(h, s, v):
    return (h > 110) & (h < 240) & (s > 0.12) & (v < 0.55)


def stats(im):
    a, h, s, v = hsv(im)
    land = ~sea_mask(h, s, v)
    V, S, rb = v[land], s[land], (a[..., 0] - a[..., 2])[land]
    k = 4
    hh, ww = (v.shape[0] // k) * k, (v.shape[1] // k) * k
    blk = v[:hh, :ww].reshape(hh // k, k, ww // k, k).transpose(0, 2, 1, 3).reshape(hh // k, ww // k, -1)
    ls = land[:hh, :ww].reshape(hh // k, k, ww // k, k).all(axis=(1, 3))
    r = lambda x, n=3: round(float(x), n)
    return dict(land_frac=r(land.mean()), V=r(V.mean()), S=r(S.mean()), Vstd=r(blk.std(axis=2)[ls].mean(), 4),
                RB=r(rb.mean()), Vp10=r(np.percentile(V, 10)), Vp90=r(np.percentile(V, 90)))


def region_stats(im):
    out = {}
    for name, box in REGIONS.items():
        a, h, s, v = hsv(im.crop(box))
        out[name] = dict(V=round(float(v.mean()), 3), S=round(float(s.mean()), 3), RB=round(float((a[..., 0] - a[..., 2]).mean()), 3))
    return out


def dilate(m, n):
    for _ in range(n):
        p = np.pad(m, 1)
        m = m | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return m


def beach_width(im, reach=12):
    _, h, s, v = hsv(im)
    sea = sea_mask(h, s, v)
    beach = (h >= 30) & (h <= 55) & (s >= 0.25) & (s <= 0.65) & (v > 0.55) & ~sea
    grown = beach & dilate(sea, 2)
    for _ in range(reach):
        grown = beach & dilate(grown, 1)
    p = np.pad(sea, 1)
    edge = ~sea & (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:])
    length = int(edge.sum())
    return round(float(grown.sum()) / length, 2) if length else 0.0


def measure(im):
    return dict(land=stats(im), regions=region_stats(im), beach=beach_width(im))


def load_ours(path, ref_size, crop):
    im = Image.open(path).convert('RGB')
    if crop is None:
        return im.resize(ref_size, Image.LANCZOS)
    ox, cw = crop
    return im.crop((ox * BAKED_SCALE, 0, (ox + cw) * BAKED_SCALE, im.height)).resize(ref_size, Image.LANCZOS)


def write_images(ref, ours, out, tag):
    os.makedirs(out, exist_ok=True)
    W, H = ref.size
    c = Image.new('RGB', (W * 2 + 12, H), (10, 10, 10))
    c.paste(ref, (0, 0)); c.paste(ours, (W + 12, 0))
    c.save(os.path.join(out, f'{tag}-compare.jpg'), quality=90)
    k = 3
    cells = [(n, REGIONS[n]) for n in CROP_REGIONS]
    sizes = [((b[2] - b[0]) * k, (b[3] - b[1]) * k) for _, b in cells]
    sheet = Image.new('RGB', (sum(w for w, _ in sizes) + 6 * (len(cells) - 1), max(h for _, h in sizes) * 2 + 6), (10, 10, 10))
    x = 0
    for (n, b), (w, h) in zip(cells, sizes):
        sheet.paste(ref.crop(b).resize((w, h), Image.LANCZOS), (x, 0))
        sheet.paste(ours.crop(b).resize((w, h), Image.LANCZOS), (x, max(hh for _, hh in sizes) + 6))
        x += w + 6
    sheet.save(os.path.join(out, f'{tag}-crops.jpg'), quality=90)


def self_test():
    ref = Image.open(REF).convert('RGB')
    a = measure(ref)
    ours = load_ours(BAKED, ref.size, (56, 911))
    b = measure(ours)
    expect = dict(V=.517, S=.425, Vstd=.088, RB=.168, Vp10=.290, Vp90=.890, land_frac=.400)
    ok = all(abs(b['land'][k] - v) <= .005 for k, v in expect.items())
    ok = ok and measure(ref) == a
    print(json.dumps({'baked': b['land'], 'expected': expect, 'ok': ok}))
    return 0 if ok else 1


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--ref'); p.add_argument('--ours')
    p.add_argument('--crop', help='ox,cw in scene units (x4 in the baked image); omit to resize the whole image')
    p.add_argument('--out', default='.'); p.add_argument('--tag', default='cmp')
    p.add_argument('--self-test', action='store_true')
    a = p.parse_args()
    if a.self_test:
        return self_test()
    ref = Image.open(a.ref).convert('RGB')
    crop = tuple(int(x) for x in a.crop.split(',')) if a.crop else None
    ours = load_ours(a.ours, ref.size, crop) if a.ours != a.ref or crop else ref
    write_images(ref, ours, a.out, a.tag)
    print(json.dumps(measure(ours)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
