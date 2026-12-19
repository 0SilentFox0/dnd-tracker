"""Paints the hills (height) channel over the Silver Cities sands and the Ranaar steppe from the reference luminance, and softens the steppe edge.
Other channels are copied as is. python3 -I ashan-relief.py --ref ref-ashan.webp --masks <dir m0..m7.png> --out <dir>"""
import argparse, importlib.util, os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
CH_LAND, CH_MOUNT, CH_DESERT, CH_STEPPE, CH_HILLS = 0, 2, 3, 18, 25
MW, MH = 1024, 768
K = MW / 800


def load_masks_mod():
    spec = importlib.util.spec_from_file_location('am', os.path.join(HERE, 'ashan-masks.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def gauss(a, s):
    r = int(3 * s) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2)
    k /= k.sum()
    p = np.pad(a, ((r, r), (r, r)), mode='edge')
    p = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 1, p)
    return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, p)


def get(ms, i):
    return ms[i >> 2][..., i & 3].astype(np.float32) / 255


def put(ms, i, a):
    ms[i >> 2][..., i & 3] = (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


def noise(shape, s, seed):
    n = np.random.default_rng(seed).standard_normal(shape).astype(np.float32)
    n = gauss(n, s)
    return n / n.std()


def build(ref, src, out):
    am = load_masks_mod()
    os.makedirs(out, exist_ok=True)
    ms = [np.asarray(Image.open(os.path.join(src, f'm{i}.png')).convert('RGBA')).copy() for i in range(8)]
    im = Image.open(ref).convert('RGB').resize((MW, MH), Image.BICUBIC)
    v = np.asarray(im).astype(np.float32).max(2) / 255
    land = get(ms, CH_LAND)

    # the Ranaar zone polygon is read back from the current steppe channel (the zone markers are gone from the DB)
    # steppe: a wide soft blend instead of the polygon edge
    wide = am.blur((get(ms, CH_STEPPE) > 0.5).astype(np.float32), 0.05 * MW)
    steppe = np.clip(wide * 1.5 - 0.05, 0, 1) * (land > 0.4)
    put(ms, CH_STEPPE, steppe)

    mount = np.clip(gauss(get(ms, CH_MOUNT), 3) * 1.5, 0, 1)
    desert = get(ms, CH_DESERT)
    sand_w = np.clip(desert * 1.3, 0, 1) * (land > 0.4) * (1 - mount)
    step_w = steppe * (land > 0.4) * (1 - mount)

    # sand: ridges and creases of the reference, brighter = higher
    d_s = gauss(v, 1.6 * K) - gauss(v, 9 * K)
    sand_h = 0.5 + 0.30 * d_s / max(float(d_s[sand_w > 0.5].std()), 1e-4)
    sand_h += 0.18 * noise(v.shape, 14 * K, 11)

    # steppe: broad rolling hills, the reference drift plus synthetic swells
    d_t = gauss(v, 7 * K) - gauss(v, 36 * K)
    step_h = 0.5 + 0.22 * d_t / max(float(d_t[step_w > 0.5].std()), 1e-4)
    step_h += 0.30 * noise(v.shape, 22 * K, 23)

    old = get(ms, CH_HILLS)
    new = old * (1 - np.maximum(sand_w, step_w))
    new += np.clip(sand_h, 0, 1) * sand_w + np.clip(step_h, 0, 1) * step_w * (1 - sand_w)
    put(ms, CH_HILLS, new)
    for i, m in enumerate(ms):
        Image.fromarray(m, 'RGBA').save(os.path.join(out, f'm{i}.png'))
    for n, w in (('sand', sand_w), ('steppe', step_w)):
        sel = w > 0.5
        print(n, 'px', int(sel.sum()), 'hills mean', round(float(new[sel].mean()), 3), 'std', round(float(new[sel].std()), 3))
    pv = np.stack([get(ms, CH_HILLS), steppe, get(ms, CH_DESERT)], 2)
    Image.fromarray((pv * 255).astype(np.uint8)).save(os.path.join(out, 'preview.png'))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--ref', required=True)
    p.add_argument('--masks', required=True)
    p.add_argument('--out', required=True)
    a = p.parse_args()
    build(a.ref, a.masks, a.out)
