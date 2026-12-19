"""Ashan reference -> 8 RGBA world masks (1024x768), preview and land IoU. Usage:
python3 -I ashan-masks.py --ref ref-ashan.webp --zones backup/manifest.json --out <dir>"""
import argparse, importlib.util, json, os, re
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
CHANNELS_TS = os.path.join(HERE, '../../../lib/constants/terrain/world-channels.ts')
MW, MH = 1024, 768
BLANK = [(105, 213, 175, 248), (143, 172, 182, 205), (432, 376, 474, 408)]  # label and ship furniture, not land
# Keys match the marker names stored in the DB, hence Cyrillic.
ZONE_KEYS = {'Імперія': 'empire', 'Ранаар': 'ranaar', 'Хереш': 'heresh', 'Грімхельм': 'grim', 'Срібні': 'mages',
             'Іг Шаал': 'igshaal', 'Іролан': 'irollan'}


def world_channels():
    src = open(CHANNELS_TS).read()
    body = re.search(r'WORLD_CHANNELS = \[(.*?)\] as const', src, re.S).group(1)
    ch = re.findall(r"'([a-z]+)'", body)
    assert len(ch) == 29 and ch[0] == 'land' and ch[-1] == 'cave', ch
    return ch


def load_compare():
    spec = importlib.util.spec_from_file_location('compare', os.path.join(HERE, 'compare.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def box(a, r):
    k = 2 * r + 1
    p = np.pad(a, ((r + 1, r), (r + 1, r)), mode='edge').astype(np.float64)
    c = p.cumsum(0).cumsum(1)
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


def comps(b):
    h, w = b.shape
    lab = np.zeros((h, w), np.int32)
    areas = [0]
    n = 0
    for y0, x0 in zip(*np.nonzero(b)):
        if lab[y0, x0]:
            continue
        n += 1
        st = [(y0, x0)]
        lab[y0, x0] = n
        c = 0
        while st:
            y, x = st.pop()
            c += 1
            for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= ny < h and 0 <= nx < w and b[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = n
                    st.append((ny, nx))
        areas.append(c)
    return lab, np.array(areas)


def drop_small(b, min_px):
    lab, ar = comps(b)
    keep = ar >= min_px
    keep[0] = False
    return keep[lab]


def zone_masks(zones_path, size):
    mk = json.load(open(zones_path))['markers']
    out = {}
    for m in mk:
        if m.get('kind') != 'zone' or not m.get('polygon'):
            continue
        key = next((v for k, v in ZONE_KEYS.items() if m['name'].startswith(k)), None)
        if key:
            out[key] = m['polygon']
    assert len(out) == 7, sorted(out)
    return out


def raster(poly, w, h, shrink=1.0):
    pts = np.array(poly) * [w, h]
    c = pts.mean(0)
    pts = c + (pts - c) * shrink
    im = Image.new('L', (w, h), 0)
    ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=255)
    return np.asarray(im).astype(np.float32) / 255


def blur(a, sigma):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sigma))).astype(np.float32) / 255


def classify(im, cmp):
    W, H = im.size
    rgb, hh, ss, vv = cmp.hsv(im)
    sea = cmp.ashan_sea_mask(im)
    for x0, y0, x1, y1 in BLANK:
        sea[y0:y1, x0:x1] = True
    land = ~sea
    land = drop_small(land, 12)
    land = ~drop_small(~land, 40)
    return rgb, hh, ss, vv, land


def build(ref, zones_path, out):
    ch = world_channels()
    cmp = load_compare()
    im = Image.open(ref).convert('RGB')
    W, H = im.size
    rgb, hh, ss, vv, land = classify(im, cmp)
    zones = {k: raster(p, W, H) for k, p in zone_masks(zones_path, (W, H)).items()}
    zr = {k: blur(z, 0.01 * W) for k, z in zones.items()}
    L = land.astype(np.float32)
    tex = np.sqrt(np.maximum(box(vv ** 2, 2) - box(vv, 2) ** 2, 0))
    forest = ((hh > 70) & (hh < 150) & (ss > 0.35) & (vv < 0.60)).astype(np.float32)
    rock = ((ss < 0.36) & (vv > 0.22) & (vv < 0.82) & (tex > 0.05)).astype(np.float32)
    snowpx = ((vv > 0.82) & (ss < 0.14)).astype(np.float32)
    ochre = ((hh > 25) & (hh < 52) & (ss > 0.45) & (vv > 0.68)).astype(np.float32)
    ch_ref = {}
    ch_ref['land'] = L
    ch_ref['forest'] = np.clip((box(forest, 3) - 0.25) * 2.5, 0, 1) * L
    mount = np.clip((box(rock, 4) - 0.22) * 2.5, 0, 1)
    allowed = 1 - 0.65 * np.clip(zr['empire'] + zr['irollan'], 0, 1) * (1 - np.clip(zr['grim'] + zr['heresh'] + zr['ranaar'] + zr['mages'], 0, 1))
    ch_ref['mount'] = mount * allowed * L
    ch_ref['snow'] = np.clip((box(snowpx, 3) - 0.3) * 3, 0, 1) * zr['grim'] * L
    near_ochre = np.clip((box(ochre, 6) - 0.25) * 3, 0, 1)
    ch_ref['desert'] = np.clip(zr['mages'] + near_ochre * (1 - zr['heresh']), 0, 1) * L
    ch_ref['steppe'] = zr['ranaar'] * L
    ch_ref['necrotic'] = zr['heresh'] * L
    ch_ref['glowmoss'] = box(zr['irollan'] * ch_ref['forest'] * L, 3)
    ig = blur(raster(zone_polygon(zones_path, 'igshaal'), W, H, 0.6), 0.01 * W)
    ch_ref['cave'] = ig * L
    hill = np.clip((box(tex, 5) - 0.02) * 12, 0, 1)
    ch_ref['hills'] = hill * L * (1 - ch_ref['mount']) * (1 - ch_ref['desert'] * 0.5)

    def put(a):
        return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((MW, MH), Image.LANCZOS))

    chm = {k: put(v) for k, v in ch_ref.items()}
    soft = np.asarray(Image.fromarray((L * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32) / 255
    chm['land'] = put(soft)
    lf = chm['land'].astype(np.float32) / 255
    for k in chm:
        if k != 'land':
            chm[k] = (chm[k].astype(np.float32) * (lf > 0.4)).astype(np.uint8)
    masks = [np.zeros((MH, MW, 4), np.uint8) for _ in range(8)]
    for k, a in chm.items():
        i = ch.index(k)
        masks[i >> 2][..., i & 3] = a
    os.makedirs(os.path.join(out, 'masks'), exist_ok=True)
    for i, m in enumerate(masks):
        Image.fromarray(m, 'RGBA').save(os.path.join(out, 'masks', f'm{i}.png'))
    json.dump(ch, open(os.path.join(out, 'channels.json'), 'w'))
    preview(chm, lf, ref, out)
    _, ref_land = cmp.ashan_measure(im)
    our = np.asarray(Image.fromarray((lf * 255).astype(np.uint8)).resize((W, H), Image.BILINEAR)) > 127
    our_land = our
    iou = float((our_land & ref_land).sum() / max(1, (our_land | ref_land).sum()))
    print(json.dumps(dict(land_iou=round(iou, 4), islands=cmp.components(land, cmp.ISLAND_MIN_PX),
                          ref_islands=cmp.components(ref_land, cmp.ISLAND_MIN_PX),
                          channel_mean={k: round(float(v.mean()) / 255, 3) for k, v in chm.items()})))


def zone_polygon(zones_path, key):
    return zone_masks(zones_path, None)[key]


def preview(chm, lf, ref, out):
    base = np.asarray(Image.open(ref).convert('RGB').resize((MW, MH), Image.LANCZOS)).astype(np.float32)
    pv = np.zeros((MH, MW, 3), np.float32)
    pv[...] = [30, 70, 110]
    pv = pv * (1 - lf[..., None]) + lf[..., None] * np.array([120, 150, 80])

    def tint(k, col, a=0.8):
        nonlocal pv
        f = (chm[k].astype(np.float32) / 255 * a)[..., None]
        pv = pv * (1 - f) + f * np.array(col)

    tint('desert', [225, 180, 90], .8)
    tint('steppe', [170, 180, 80], .5)
    tint('necrotic', [110, 85, 60], .7)
    tint('cave', [110, 70, 150], .7)
    tint('hills', [100, 120, 60], .3)
    tint('forest', [20, 80, 30], .8)
    tint('mount', [130, 100, 90], .85)
    tint('snow', [245, 245, 250], .9)
    side = np.concatenate([base, pv], axis=1)
    Image.fromarray(side.astype(np.uint8)).save(os.path.join(out, 'preview.png'))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--ref', required=True)
    p.add_argument('--zones', required=True)
    p.add_argument('--out', required=True)
    a = p.parse_args()
    build(a.ref, a.zones, a.out)
