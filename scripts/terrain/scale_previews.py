"""Preview frames of the "Symbol scale" cards: one landscape, symbols sized like the painted carpets (1/sqrt(scale)).

Run from the repo root: python3 scripts/terrain/scale_previews.py
"""
import glob
import math
import random

from PIL import Image, ImageDraw, ImageFilter, ImageOps

W, H, SS = 560, 352, 2
ROOT = 'public/assets/terrain'
MOUNT_W, TREE_W = 190, 70


def sprites(cat):
    return [Image.open(f).convert('RGBA') for f in sorted(glob.glob(f'{ROOT}/stamps/color/{cat}/*.webp'))]


def tile(name, dark, light):
    src = Image.open(f'public/assets/textures/{name}.webp').convert('L').resize((512, 512))
    src = ImageOps.colorize(ImageOps.autocontrast(src, cutoff=2), dark, light)
    out = Image.new('RGB', (W * SS, H * SS))
    for x in range(0, W * SS, 512):
        for y in range(0, H * SS, 512):
            out.paste(src, (x, y))
    return out


def coast(y):
    return (0.17 + 0.035 * math.sin(y * 7) + 0.015 * math.sin(y * 19 + 1)) * W * SS


def frame(scale, mounts, broad, conifer):
    img = tile('savanna-grass-1', (112, 108, 58), (170, 158, 98))
    edge = [(coast(y / (H * SS)), y) for y in range(0, H * SS + 1, 4)]
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).polygon([(0, 0), *edge, (0, H * SS)], fill=255)
    img.paste(tile('sea-floor-1', (76, 98, 108), (98, 120, 128)), (0, 0), mask.filter(ImageFilter.GaussianBlur(2)))
    ImageDraw.Draw(img).line(edge, fill=(226, 214, 176), width=7)

    k = SS / math.sqrt(scale)
    items = []

    def carpet(pool, width, inside, salt):
        rng = random.Random(salt)
        dx, dy = width * k * 0.62, width * k * 0.42
        for gy in range(int(H * SS / dy) + 3):
            for gx in range(int(W * SS / dx) + 2):
                x = (gx + 0.5 * (gy % 2) + rng.uniform(-0.2, 0.2)) * dx
                y = (gy + rng.uniform(-0.2, 0.2)) * dy
                sprite, size = rng.choice(pool), width * k * rng.uniform(0.88, 1.1)
                if inside(x / (W * SS), y / (H * SS)):
                    items.append((y, x, sprite, size))

    carpet(mounts, MOUNT_W, lambda u, v: 0.27 < u < 0.7 and 0.3 < v < 0.82, 3)
    carpet(broad + conifer, TREE_W, lambda u, v: u > 0.74 + 0.04 * math.sin(v * 9) or (v > 0.92 and u > 0.3), 5)

    for y, x, sprite, size in sorted(items, key=lambda i: i[0]):
        s = sprite.resize((round(size), round(size * sprite.height / sprite.width)), Image.LANCZOS)
        img.paste(s, (round(x - s.width / 2), round(y - s.height)), s)
    return img.resize((W, H), Image.LANCZOS)


pools = [sprites('wm-mountain'), sprites('wm-tree-broadleaf'), sprites('wm-tree-conifer')]
for n in (1, 2, 3, 4):
    frame(n, *pools).save(f'{ROOT}/style-previews/symbol-scale-{n}.webp', quality=86, method=6)
