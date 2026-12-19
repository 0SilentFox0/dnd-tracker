"""Adds snow to the north of Ashan masks (Grimheim and the northern islands); other channels are copied as is.
Polygons are in ref px (800x600). python3 -I ashan-snow.py --masks <dir with m0..m7.png> --out <dir>"""
import argparse, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CH_SNOW = 4
REF_W, REF_H = 800, 600
NORTH = [
    [(330, 30), (470, 30), (475, 100), (462, 160), (400, 172), (338, 160), (325, 100)],  # Grimheim
    [(512, 48), (632, 48), (634, 118), (560, 126), (512, 108)],  # NE islands
    [(180, 82), (222, 82), (222, 140), (180, 140)],  # NW islets
    [(765, 0), (800, 0), (800, 50), (765, 50)],  # NE corner
]


def build(src, out):
    os.makedirs(out, exist_ok=True)
    ms = [np.asarray(Image.open(os.path.join(src, f'm{i}.png')).convert('RGBA')).copy() for i in range(8)]
    h, w = ms[0].shape[:2]
    zone = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(zone)
    for poly in NORTH:
        d.polygon([(x * w / REF_W, y * h / REF_H) for x, y in poly], fill=255)
    zone = np.asarray(zone.filter(ImageFilter.GaussianBlur(0.008 * w))).astype(np.float32) / 255
    land = ms[0][..., 0].astype(np.float32) / 255
    cur = ms[CH_SNOW >> 2][..., CH_SNOW & 3].astype(np.float32) / 255
    new = np.maximum(cur, np.clip(zone * 1.6, 0, 1) * (land > 0.4))
    ms[CH_SNOW >> 2][..., CH_SNOW & 3] = (new * 255).astype(np.uint8)
    for i, m in enumerate(ms):
        Image.fromarray(m, 'RGBA').save(os.path.join(out, f'm{i}.png'))
    print('snow mean', float(new.mean()), 'px>128', int((new > 0.5).sum()))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--masks', required=True)
    p.add_argument('--out', required=True)
    a = p.parse_args()
    build(a.masks, a.out)
