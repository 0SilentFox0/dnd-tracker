# look/ — tools for the world look loop (B3)

`compare.py` compares a baked world image with the Inkarnate reference.

```
python3 -I scripts/terrain/look/compare.py --ref <ref> --ours <baked.webp> --crop 56,911 --out <dir> --tag B3-<n>
python3 -I scripts/terrain/look/compare.py --self-test
```

stdout: JSON `{land, regions, beach}` of OURS. `<tag>-compare.jpg` is ref | ours, `<tag>-crops.jpg`
is forest/snow/desert/faewood x3 with ref above ours. `--crop ox,cw` is the content box in scene units (baked is x4).
Baseline baked image before B3: `.superpowers/sdd/2026-12-18-terrain-rework-b2-atlas/tools/art_baked.webp`.

## `--profile ashan`

```
python3 -I scripts/terrain/look/compare.py --profile ashan --ref ref-ashan.webp --ours <baked.webp> --out <dir> --tag AS-<n>
python3 -I scripts/terrain/look/compare.py --profile ashan --ref ref-ashan.webp --self-test
```

Sea = hue 185-230 and S > .12 (no V limit), grown 12 px through pale bright pixels so the white coastal glow counts as sea.
`--ours` is resized to the reference size (same aspect, no crop). stdout: `land` (frac/V/S/RB), `islands` (land components
>= 20 px), `glow_v` (mean V of water 0-6 px from the coast), `land_iou` vs the reference, `regions` (V/S/RB per land region,
`sea_rgb` for `sea_w`/`sea_n`). Images: `<tag>-compare.jpg`, `<tag>-outline.jpg` (reference coast over ours),
`<tag>-crops.jpg` (6 regions x3, reference above).

## Ashan repaint (offline layout)

```
python3 -I scripts/terrain/look/ashan-masks.py --ref ref-ashan.webp --zones <backup>/manifest.json --out <dir>
python3 -I scripts/terrain/look/ashan-scene.py --ref ref-ashan.webp --out <dir> [--overlay <jpg>]
```

`ashan-masks.py` writes `<dir>/masks/m0..m7.png` (RGBA 1024x768, channel order parsed from `world-channels.ts`),
`channels.json`, `preview.png` (ref | masks) and prints `land_iou`/`islands` against the reference (compare.py sea rule).
Race grounds come from the 7 zone polygons of the backup manifest. `ashan-scene.py` turns `ashan-layout.json`
(ref px; stamp `s` = drawn width in ref px) into `scene-patch.json` (scene 4096x3072, bright tone, painted look).
