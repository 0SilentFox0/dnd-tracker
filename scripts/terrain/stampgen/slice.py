import argparse
import glob
import io
import os
import sys
from collections import deque

import numpy as np
from PIL import Image

MAX_SIDE = 256
PAD = 4
GRID = 4
MIN_AREA = 0.015
DHASH_MIN = 6
WEBP = dict(quality=85, alpha_quality=90, method=6)
FRINGE_MAX = 0.001
RECT_FILL = 0.9
MAX_BYTES = 60 * 1024


def key_out(im):
    a = np.asarray(im.convert("RGB")).astype(np.float32)
    corners = np.concatenate([c.reshape(-1, 3) for c in (a[:20, :20], a[:20, -20:], a[-20:, :20], a[-20:, -20:])])
    bg = np.median(corners, 0)
    d = np.sqrt(((a - bg) ** 2).sum(2))
    alpha = np.clip((d - 55) / 60, 0, 1)
    # Cast shadows on the key colour are darker copies of it (same chroma direction); the editor draws its own.
    cos = (a * bg).sum(2) / np.maximum(np.linalg.norm(a, axis=2) * np.linalg.norm(bg), 1e-6)
    alpha = np.minimum(alpha, 1 - np.clip((cos - 0.95) / 0.03, 0, 1))
    soft = (alpha > 0) & (alpha < 1)
    out = a.copy()
    for c in range(3):
        out[..., c] = np.where(soft, np.clip((a[..., c] - bg[c] * (1 - alpha)) / np.maximum(alpha, 0.2), 0, 255), a[..., c])
    return despill(out, alpha), alpha


def dilate(m, k):
    out = m.copy()
    for dy in range(-k, k + 1):
        for dx in range(-k, k + 1):
            out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


def erode_alpha(alpha, k=1):
    out = alpha.copy()
    for dy in range(-k, k + 1):
        for dx in range(-k, k + 1):
            out = np.minimum(out, np.roll(np.roll(alpha, dy, 0), dx, 1))
    return out


def despill(rgb, alpha):
    near = dilate(alpha < 0.99, 3)
    spill = np.maximum(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0)
    k = near & (spill > 0)
    out = rgb.copy()
    out[..., 0] = np.where(k, np.minimum(rgb[..., 0], rgb[..., 1] + 8), rgb[..., 0])
    out[..., 2] = np.where(k, np.minimum(rgb[..., 2], rgb[..., 1] + 8), rgb[..., 2])
    return out


def strip_white(rgb, alpha, rounds=3):
    alpha = alpha.copy()
    light = (rgb.min(2) >= 205) & ((rgb.max(2) - rgb.min(2)) < 40)
    for _ in range(rounds):
        gone = alpha < 0.5
        edge = dilate(gone, 1) & ~gone
        alpha = np.where(edge & light, 0.0, alpha)
    return alpha


def label(mask):
    h, w = mask.shape
    lab = np.zeros((h, w), int)
    n = 0
    boxes = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not lab[y, x]:
                n += 1
                q = deque([(y, x)])
                lab[y, x] = n
                x0 = x1 = x
                y0 = y1 = y
                cnt = 0
                while q:
                    cy, cx = q.popleft()
                    cnt += 1
                    x0, x1, y0, y1 = min(x0, cx), max(x1, cx), min(y0, cy), max(y1, cy)
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            ny, nx = cy + dy, cx + dx
                            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                                lab[ny, nx] = n
                                q.append((ny, nx))
                boxes.append((n, x0, y0, x1, y1, cnt))
    return lab, boxes


def dhash(img):
    im = img.convert("RGBA")
    side = max(im.size)
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.paste(im, ((side - im.size[0]) // 2, (side - im.size[1]) // 2))
    flat = Image.alpha_composite(Image.new("RGBA", sq.size, (128, 128, 128, 255)), sq).convert("L").resize((9, 8), Image.LANCZOS)
    g = np.asarray(flat).astype(int)
    return (g[:, 1:] > g[:, :-1]).flatten()


def is_duplicate(img, hashes):
    h = dhash(img)
    if any((h != o).sum() < DHASH_MIN for o in hashes):
        return True
    hashes.append(h)
    return False


def fringe_ratio(img):
    a = np.asarray(img.convert("RGBA"))
    vis = a[..., 3] > 0
    if not vis.any():
        return 0.0
    bad = (a[..., 0] > 200) & (a[..., 2] > 200) & (a[..., 1] < 80) & vis
    return float(bad.sum()) / float(vis.sum())


def opaque_fill(img):
    a = np.asarray(img.convert("RGBA"))[..., 3]
    ys, xs = np.where(a > 20)
    box = a[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    return float((box > 200).sum()) / box.size


def finish(rgba):
    ys, xs = np.where(rgba[..., 3] > 20)
    if len(xs) == 0:
        return None
    crop = rgba[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    crop = np.pad(crop, ((PAD, PAD), (PAD, PAD), (0, 0)))
    im = Image.fromarray(crop.astype(np.uint8)).convert("RGBa")
    sc = MAX_SIDE / max(im.size)
    if sc < 1:
        im = im.resize((max(1, round(im.size[0] * sc)), max(1, round(im.size[1] * sc))), Image.LANCZOS)
    return im.convert("RGBA")


def to_webp(im):
    buf = io.BytesIO()
    im.save(buf, "WEBP", **WEBP)
    return buf.getvalue()


def slice_sheet(path, hashes, rejected):
    im = Image.open(path)
    rgb, alpha = key_out(im)
    h, w = alpha.shape
    alpha = erode_alpha(alpha, 1)
    rgba = np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8)
    cells = (alpha > 0.5)[: h // GRID * GRID, : w // GRID * GRID].reshape(h // GRID, GRID, w // GRID, GRID).any((1, 3))
    lab, boxes = label(dilate(cells, 2))
    boxes = sorted(boxes, key=lambda b: (round(b[2] / (h / GRID / 3)), b[1]))
    out = []
    for n, x0, y0, x1, y1, cnt in boxes:
        if cnt * GRID * GRID < MIN_AREA * h * w:
            rejected.append("fragment")
            continue
        if x0 <= 1 or y0 <= 1 or x1 >= w // GRID - 2 or y1 >= h // GRID - 2:
            rejected.append("edge")
            continue
        reg = np.kron(lab == n, np.ones((GRID, GRID), bool))
        full = np.zeros((h, w), bool)
        full[: reg.shape[0], : reg.shape[1]] = reg
        r = rgba.copy()
        r[..., 3] = np.where(full, r[..., 3], 0)
        st = finish(r)
        if st is None:
            continue
        if fringe_ratio(st) > FRINGE_MAX:
            rejected.append("fringe")
            continue
        if is_duplicate(st, hashes):
            rejected.append("duplicate")
            continue
        out.append(st)
    return out


def convert_png(path, hashes, rejected, white=False):
    im = Image.open(path).convert("RGBA")
    arr = np.asarray(im).astype(np.float32)
    alpha = arr[..., 3] / 255
    rgb = despill(arr[..., :3], alpha)
    if white:
        alpha = strip_white(rgb, alpha)
    alpha = erode_alpha(alpha, 1)
    st = finish(np.dstack([np.clip(rgb, 0, 255), alpha * 255]).astype(np.uint8))
    if st is None:
        rejected.append("empty")
        return None
    if fringe_ratio(st) > FRINGE_MAX:
        rejected.append("fringe")
        return None
    if opaque_fill(st) > RECT_FILL:
        rejected.append("rectangle")
        return None
    if is_duplicate(st, hashes):
        rejected.append("duplicate")
        return None
    return st


def write_all(images, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    for old in glob.glob(f"{out_dir}/*.webp"):
        os.remove(old)
    sizes = []
    for i, im in enumerate(images):
        data = to_webp(im)
        with open(f"{out_dir}/{i:02d}.webp", "wb") as f:
            f.write(data)
        sizes.append(len(data))
    return sizes


def main():
    ap = argparse.ArgumentParser(description="Slice sheets (or import sliced PNGs) into WebP stamps")
    ap.add_argument("inputs", nargs="*", help="raw sheet PNGs")
    ap.add_argument("--out", required=True)
    ap.add_argument("--from-png", help="directory of already sliced PNG stamps")
    ap.add_argument("--strip-white", action="store_true", help="remove baked white halos at the silhouette (color style)")
    ap.add_argument("--keep", help="comma list of source indices (file stems) to import; default all")
    a = ap.parse_args()
    hashes, rejected, images, names = [], [], [], []
    if a.from_png:
        keep = set(a.keep.split(",")) if a.keep else None
        for p in sorted(glob.glob(f"{a.from_png}/*.png")):
            stem = os.path.splitext(os.path.basename(p))[0]
            if keep is not None and stem not in keep:
                continue
            before = len(rejected)
            st = convert_png(p, hashes, rejected, a.strip_white)
            if st is None:
                print(f"EXCLUDED {stem} {rejected[before]}")
                continue
            images.append(st)
            names.append(stem)
    else:
        for p in sorted(a.inputs):
            images.extend(slice_sheet(p, hashes, rejected))
    sizes = write_all(images, a.out)
    print(f"{a.out}: {len(images)} stamps, {sum(sizes)} bytes, max {max(sizes, default=0)}, rejected {len(rejected)}")
    if names:
        print("MAP " + ",".join(f"{i:02d}<-{n}" for i, n in enumerate(names)))
    if any(s > MAX_BYTES for s in sizes):
        sys.exit("stamp over 60 KB")


if __name__ == "__main__":
    main()
