# World editor icons: sprite tiles + static style frames

## Done
- Nature brushes (forest, mount, hills) use catalog sprites in the current style: `lib/utils/terrain/world/swatch-sprites.ts` (`natureSprite`, map brush -> {category, variant}: wm-forest-clump / wm-mountain / wm-hill, variant 0). Engine swatch rendering dropped for them (land-stamps tool, erase "nature" tile).
- Map style cards load `/assets/terrain/style-previews/<dimension>-<value>.webp` via next/image; on a load error that card falls back to the live engine preview (rendered only for missing frames). `SwatchTile` got `onImageError`.
- Settlement `SettlementStylePanel` uses its own `useSettlementStylePreviews` (separate renderer, not these previews): left untouched. Its 4 cards (palette color/ink, look painted/schematic) could get frames the same way later.
- Engine preview code kept (fallback path), not dead.

## Frames to produce (560x352 WebP, 16:10, object-cover)
Capture from a real full-size painted-colour world map (same Ashan/demo map for all, same viewport crop: coast + forest + mountains + a river + a label, ~1/4 of the map width so stamps are readable), then crop to 560x352. Each frame changes ONLY its own setting; everything else = defaults (style color, look painted, tone inkarnate, scale 1).

| file | setting |
|---|---|
| look-painted.webp | look painted (color) |
| look-schematic.webp | look schematic |
| style-color.webp | style color, painted |
| style-ink.webp | style ink |
| tone-inkarnate.webp | tone inkarnate (painted color) |
| tone-bright.webp | tone bright (painted color) |
| scale-1.webp | worldScale 1 |
| scale-2.webp | worldScale 2 (same area, so stamps look smaller/denser) |
| scale-3.webp | worldScale 3 |
| scale-4.webp | worldScale 4 |

All under `public/assets/terrain/style-previews/`. look-painted == style-color == tone-inkarnate == scale-1 content-wise (may be one capture copied).
