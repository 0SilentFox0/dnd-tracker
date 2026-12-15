#!/usr/bin/env python3
"""Generate raw texture PNGs from docs/assets/texture-prompts/textures.csv via Draw Things txt2img (FLUX schnell).

Writes <output>/raw/<key>.png (as generated) and <output>/<key>.png (seamless 1024); never touches public/.
Resumable: a key is done when <output>/<key>.png exists. --redo KEY regenerates.

  python3 generate.py /path/to/scratch --only moss-1
"""
import argparse, base64, csv, hashlib, io, json, sys, time, urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

API = 'http://127.0.0.1:7860/sdapi/v1/txt2img'
CSV = Path(__file__).resolve().parents[3] / 'docs/assets/texture-prompts/textures.csv'
NEGATIVE = ('text, letters, words, numbers, watermark, signature, blurry, low quality, frame, border, vignette, '
            'perspective, directional shadow, dark corners, central object, people, characters')


def seamless(img, border=0.5):
    a = np.asarray(img.convert('RGB'), dtype=np.float32)
    h, w, _ = a.shape
    rolled = np.roll(a, (h // 2, w // 2), axis=(0, 1))

    def ramp(n):
        t = np.abs(np.linspace(-1, 1, n))
        return np.clip((1 - t) / border, 0, 1)

    weight = ramp(h)[:, None] * ramp(w)[None, :]
    weight = (weight * weight * (3 - 2 * weight))[..., None]
    return Image.fromarray(np.clip(a * weight + rolled * (1 - weight), 0, 255).astype(np.uint8))


def request(payload, retries=4):
    body = json.dumps(payload).encode()
    for attempt in range(retries):
        try:
            req = urllib.request.Request(API, data=body, headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=600) as r:
                images = json.loads(r.read()).get('images')
            if images and isinstance(images[0], str):
                enc = images[0].split(',', 1)[1] if images[0].startswith('data:') else images[0]
                return Image.open(io.BytesIO(base64.b64decode(enc))).convert('RGB')
        except Exception as e:
            print(f'  retry {attempt + 1}: {e}', file=sys.stderr)
        time.sleep(3)
    raise RuntimeError('txt2img failed')


def seed_for(key):
    return int(hashlib.sha256(key.encode()).hexdigest()[:8], 16) % 2_000_000_000 + 1


def main():
    p = argparse.ArgumentParser()
    p.add_argument('output', type=Path, help='scratch dir for raw PNGs (not public/)')
    p.add_argument('--csv', type=Path, default=CSV)
    p.add_argument('--only', action='append', default=[])
    p.add_argument('--redo', action='append', default=[])
    p.add_argument('--limit', type=int)
    p.add_argument('--steps', type=int, default=8)
    p.add_argument('--size', type=int, default=1024)
    p.add_argument('--prefix', default='')
    p.add_argument('--suffix', default='')
    a = p.parse_args()
    rows = [r for r in csv.DictReader(a.csv.open(encoding='utf-8-sig')) if r['source'] == 'flux']
    todo = []
    for r in rows:
        key = r['key']
        if a.only and key not in a.only:
            continue
        final = a.output / f'{key}.png'
        if key in a.redo:
            final.unlink(missing_ok=True)
            (a.output / 'raw' / f'{key}.png').unlink(missing_ok=True)
        if not final.exists():
            todo.append(r)
    if a.limit:
        todo = todo[:a.limit]
    print(f'{len(todo)} to generate')
    for i, r in enumerate(todo, 1):
        key = r['key']
        raw = a.output / 'raw' / f'{key}.png'
        if raw.exists():
            img = Image.open(raw).convert('RGB')
        else:
            seed = int(r['seed']) if r.get('seed') else seed_for(key)
            img = request(dict(prompt=a.prefix + r['prompt'] + a.suffix, negative_prompt=NEGATIVE, width=a.size,
                               height=a.size, steps=a.steps, seed=seed, batch_size=1))
            raw.parent.mkdir(parents=True, exist_ok=True)
            img.save(raw)
        seamless(img).save(a.output / f'{key}.png')
        print(f'[{i}/{len(todo)}] {key}', flush=True)


if __name__ == '__main__':
    main()
