"""Adds the glowmoss channel (Irollan forest) to an existing set of Ashan masks; other channels are copied as is.
The Irollan zone polygon is no longer in the DB, so it is approximated in ref px (800x600).
python3 -I ashan-glowmoss.py --masks <dir with m0..m7.png> --out <dir>"""
import argparse, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

CH_FOREST, CH_GLOWMOSS = 1, 19
IROLLAN = [(192, 100), (262, 96), (338, 120), (342, 190), (305, 236), (222, 232), (196, 180)]
REF_W, REF_H = 800, 600


def build(src, out):
    os.makedirs(out, exist_ok=True)
    ms = [np.asarray(Image.open(os.path.join(src, f'm{i}.png')).convert('RGBA')).copy() for i in range(8)]
    h, w = ms[0].shape[:2]
    zone = Image.new('L', (w, h), 0)
    ImageDraw.Draw(zone).polygon([(x * w / REF_W, y * h / REF_H) for x, y in IROLLAN], fill=255)
    zone = np.asarray(zone.filter(ImageFilter.GaussianBlur(0.01 * w))).astype(np.float32) / 255
    forest = ms[CH_FOREST >> 2][..., CH_FOREST & 3].astype(np.float32) / 255
    g = Image.fromarray((zone * forest * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(3))
    ms[CH_GLOWMOSS >> 2][..., CH_GLOWMOSS & 3] = np.asarray(g)
    for i, m in enumerate(ms):
        Image.fromarray(m, 'RGBA').save(os.path.join(out, f'm{i}.png'))
    print('glowmoss mean', float(np.asarray(g).mean()) / 255, 'px>128', int((np.asarray(g) > 128).sum()))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--masks', required=True)
    p.add_argument('--out', required=True)
    a = p.parse_args()
    build(a.masks, a.out)
