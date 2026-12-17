import argparse
import glob
import os

from PIL import Image, ImageDraw

BG = {"color": (111, 138, 74), "ink": (232, 217, 181)}
CELL, COLS = 240, 5


def main():
    ap = argparse.ArgumentParser(description="Contact sheet of one style/category of stamps")
    ap.add_argument("style")
    ap.add_argument("category")
    ap.add_argument("--root", default="public/assets/terrain/stamps")
    ap.add_argument("--out", default="docs/research/terrain-painter-spike/contact")
    a = ap.parse_args()
    files = sorted(glob.glob(f"{a.root}/{a.style}/{a.category}/*.webp") + glob.glob(f"{a.root}/{a.style}/{a.category}/*.png"))
    rows = (len(files) + COLS - 1) // COLS or 1
    sheet = Image.new("RGB", (COLS * CELL, rows * CELL), BG[a.style])
    d = ImageDraw.Draw(sheet)
    for i, f in enumerate(files):
        im = Image.open(f).convert("RGBA")
        sc = min((CELL - 24) / im.size[0], (CELL - 24) / im.size[1], 1.0)
        im = im.resize((max(1, int(im.size[0] * sc)), max(1, int(im.size[1] * sc))), Image.LANCZOS)
        x, y = (i % COLS) * CELL, (i // COLS) * CELL
        sheet.paste(im, (x + (CELL - im.size[0]) // 2, y + (CELL - im.size[1]) // 2 + 6), im)
        d.text((x + 3, y + 2), os.path.splitext(os.path.basename(f))[0], fill=(0, 0, 0))
    os.makedirs(a.out, exist_ok=True)
    sheet.save(f"{a.out}/{a.style}-{a.category}.webp", quality=80)
    print(len(files))


if __name__ == "__main__":
    main()
