# look/ — tools for the world look loop (B3)

`compare.py` compares a baked world image with the Inkarnate reference.

```
python3 -I scripts/terrain/look/compare.py --ref <ref> --ours <baked.webp> --crop 56,911 --out <dir> --tag B3-<n>
python3 -I scripts/terrain/look/compare.py --self-test
```

stdout: JSON `{land, regions, beach}` of OURS. `<tag>-compare.jpg` is ref | ours, `<tag>-crops.jpg`
is forest/snow/desert/faewood x3 with ref above ours. `--crop ox,cw` is the content box in scene units (baked is x4).
Baseline baked image before B3: `.superpowers/sdd/2026-12-18-terrain-rework-b2-atlas/tools/art_baked.webp`.
