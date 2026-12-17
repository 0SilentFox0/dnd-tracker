# Terrain stamp tooling

Local-only Python (Pillow, numpy); not part of `package.json`. Draw Things (FLUX schnell) must serve the HTTP API on `127.0.0.1:7860`.

- `python3 spec.py --list` lists categories x styles and checks >= 12 variant descriptions per category.
- `python3 run.py --styles color,ink [--only mountain,hill] [--sheets N] [--out raw]` generates sheets on a flat magenta background into `raw/` (resumable, skips existing files).
- `python3 slice.py raw/<style>__<category>__*.png --out public/assets/terrain/stamps/<style>/<category>` keys out, despills, cuts, dedupes and writes `NN.webp`.
- `python3 slice.py --from-png <dir-of-png-stamps> --out <dir>` converts already sliced PNG stamps (optionally `--keep 00,02,05`, `--strip-white` removes baked white halos; used for settlement categories).
- `python3 contact.py <style> <category>` writes a contact sheet for review.
- `python3 -m unittest test_slice.py` runs the slicing tests.
- After changing stamps run `pnpm terrain:stamps` to regenerate `manifest.json` and `lib/constants/terrain/stamps-data.ts`.

New categories are not generated yet (only the 16 in `spec.py`).
