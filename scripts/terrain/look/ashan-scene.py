"""ashan-layout.json (ref px) -> scene-patch.json (scene units 4096x3072) and layout-overlay.jpg. Usage:
python3 -I ashan-scene.py --ref ref-ashan.webp --layout ashan-layout.json --out <dir> [--overlay <jpg>]"""
import argparse, json, os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(HERE, '../../../public')
MANIFEST = os.path.join(HERE, '../../../public/assets/terrain/stamps/manifest.json')
SCENE_W, SCENE_H, REF_W, REF_H = 4096, 3072, 800, 600
K = SCENE_W / REF_W
FOOT_K = 1.0  # the app anchors a symbol at its foot; the layout holds centres
STAMP_REF = 2048  # drawn width = image width * s * long edge / STAMP_REF
LABEL_SPACING = {'region': 0.06, 'area': 0.04, 'sea': 0.06, 'city': 0.02}


PAPER_OPAQUE = 0.75


def opaque_share(path):
    a = Image.open(path).convert('RGBA').getchannel('A')
    h = a.histogram()
    return sum(h[201:]) / sum(h)


def check_variant(cat, v, styles, public=PUBLIC):
    for style, cats in styles.items():
        if cat not in cats:
            raise ValueError(f'{cat}: missing in {style} manifest')
        n = len(cats[cat]['variants'])
        if v >= n:
            raise ValueError(f'{cat}: variant {v} out of range ({style} has {n})')
        if style == 'ink':
            share = opaque_share(os.path.join(public, cats[cat]['variants'][v].lstrip('/')))
            if share > PAPER_OPAQUE:
                raise ValueError(f'{cat}[{v}]: ink variant is a paper rectangle ({share:.0%} opaque)')


def stamp(cat, e, widths, sizes):
    v = e.get('v', 0)
    iw = widths[(cat, v)]
    s = e['s'] * K / (iw * SCENE_W / STAMP_REF)
    ih = sizes[(cat, v)] / iw
    out = dict(t=cat, v=v, x=round(e['x'] * K, 1), y=round((e['y'] + e['s'] * ih * FOOT_K / 2) * K, 1), s=round(s, 4), r=0)
    if 'hue' in e:
        out['hue'] = e['hue']
    return out


def river(r):
    pts = [[round(x * K, 1), round(y * K, 1)] for x, y in r['pts']]
    n = len(pts)
    ws = [round((r['w0'] + (r['w1'] - r['w0']) * i / max(1, n - 1)) * K, 1) for i in range(n)]
    return dict(kind='river', pts=pts, w=ws[0], ws=ws)


def build(layout, out, ref, overlay):
    styles = json.load(open(MANIFEST))['styles']
    cats = styles['color']
    for e in layout['cities'] + layout['mountains']:
        check_variant(e['t'], e.get('v', 0), styles)
    widths, sizes = {}, {}
    for c in {e['t'] for e in layout['cities'] + layout['mountains']}:
        for v in range(len(cats[c]['variants'])):
            im = Image.open(os.path.join(PUBLIC, cats[c]['variants'][v].lstrip('/')))
            widths[(c, v)], sizes[(c, v)] = im.size
    stamps = [stamp(e['t'], e, widths, sizes) for e in layout['cities'] + layout['mountains']]
    labels = []
    for l in layout['labels']:
        size = round(l['size'] * SCENE_W)
        labels.append(dict(text=l['text'], x=round(l['x'] * K, 1), y=round(l['y'] * K, 1), size=size, r=0,
                           kind=l['kind'], spacing=LABEL_SPACING[l['kind']]))
    patch = dict(mode='world', size=dict(w=SCENE_W, h=SCENE_H), style='color', worldScale=1, stampLook='painted',
                 atlasTone='bright', stamps=stamps, paths=[river(r) for r in layout['rivers']], labels=labels)
    os.makedirs(out, exist_ok=True)
    json.dump(patch, open(os.path.join(out, 'scene-patch.json'), 'w'), ensure_ascii=False)
    if overlay:
        draw_overlay(layout, ref, overlay)
    counts = dict(cities=len(layout['cities']), mountains=len(layout['mountains']), rivers=len(layout['rivers']),
                  labels=len(labels), stamps=len(stamps))
    print(json.dumps(counts))


def draw_overlay(layout, ref, path):
    k = 3
    im = Image.open(ref).convert('RGB').resize((REF_W * k, REF_H * k), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    f = ImageFont.load_default()
    for e in layout['mountains'] + layout['cities']:
        x, y, w = e['x'] * k, e['y'] * k, e['s'] * k / 2
        col = (255, 0, 255) if e in layout['mountains'] else (255, 0, 0)
        d.rectangle([x - w, y - w * 0.8, x + w, y + w * 0.8], outline=col, width=2)
        d.text((x - w, y - w * 0.8 - 10), e['t'], fill=col, font=f)
    for r in layout['rivers']:
        d.line([(x * k, y * k) for x, y in r['pts']], fill=(0, 255, 255), width=3)
    for l in layout['labels']:
        x, y = l['x'] * k, l['y'] * k
        hgt = l['size'] * REF_W * k / 2
        wd = len(l['text']) * hgt * 0.8
        d.rectangle([x - wd / 2, y - hgt / 2, x + wd / 2, y + hgt / 2], outline=(255, 200, 0), width=2)
        d.text((x - wd / 2, y - hgt / 2), l['text'], fill=(0, 0, 0), font=f)
    im.convert('RGB').save(path, quality=88)


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--ref', required=True)
    p.add_argument('--layout', default=os.path.join(HERE, 'ashan-layout.json'))
    p.add_argument('--out', required=True)
    p.add_argument('--overlay')
    a = p.parse_args()
    build(json.load(open(a.layout)), a.out, a.ref, a.overlay)
