# Stamp visual QA (round 3)

Reviewed 20 contact sheets (16 color, 4 ink). Judged from sheets only; individual PNGs not opened. Indices are file numbers NN.

## Color

| category | total | keep | reject | island severity | verdict |
|---|---|---|---|---|---|
| mountain | 9 | 00-08 | none | none | OK |
| mountain-range | 12 | 00,01,02,04,07,08,10,11 | 03 flat olive plate; 05 single tall tower; 06 flat sand plate; 09 dup of 08 | none/small (03,06 plate-like) | OK-after-rejects (exactly 8) |
| mountain-snow | 12 | 00,02,03,04,06,08,09,10,11 | 01 dup of 00; 05 thin spire sliver; 07 snow blob | small snow skirt on 03,04,10,11 | OK-after-rejects |
| hill | 8 | 00,02 | 01 sand blob; 03 green blob; 04 blob pair; 05,06,07 crater/volcano mounds | small rock rim on 02 | NEEDS-REGEN (2 kept, no real hills) |
| volcano | 11 | 00,01,02,04,05,07,08,09,10 | 03 snowy mountain; 06 detached lava pool | none/small skirt | OK-after-rejects (01/02/05 similar) |
| tree | 11 | 01,02,04,06,07,08,09,10 | 00 balloon on stick; 03 ball cluster; 05 flat yellow blob | none (06 tiny shadow) | OK-after-rejects (10 has stray ball, tolerated) |
| tree-dead | 12 | 00,02,03,05,06,07,08,09,10,11 | 01 dup of 00; 04 dup of 03 | none | OK |
| pine | 9 | 00-07 | 08 off-palette teal | none | OK-after-rejects (exactly 8) |
| pine-snow | 11 | 01-08,10 | 00 too thin; 09 dup of 10 | none | OK-after-rejects |
| palm | 9 | 00,01,03,04,05,06,07,08 | 02 dup of 00 | none | OK-after-rejects (07/08 grey, 06 orange are style outliers) |
| castle | 12 | 00,03,04,05,06,08,09,10,11 | 01 rock-crag plinth; 02 hollow stump-like ruin; 07 is a tower | small (00,08,10); large (01,02) | OK-after-rejects; 04,05,10 (and tower 10) have white halo, need defringe |
| tower | 11 | 00-08,10 | 09 tiny flagpole | small (06 dirt blob) | OK-after-rejects; 10 has white halo |
| ruins | 13 | 01,02,03,05,06,07,08,09,10,11,12 | 00 stone circle on grass disc; 04 intact tower | small dirt/grass (07-12); large (00) | OK-after-rejects; 09-12 have green edge fringe |
| city | 13 | 05,06,08,11,12 | 00,01,02,03,07,09,10 grass/rock island; 04 plain castle wall | large on 00,01,02,03,07,09,10; small on kept | NEEDS-REGEN (5 kept) |
| town | 13 | 00,02,04,05,06,07,08,11 | 01,03 large green slab; 09 castle on river island; 10 hill/rock island; 12 rocky slab | large on 01,03,10; medium on 06,12; small elsewhere | OK-after-rejects, borderline (8 kept, most with small bases); regen advised |
| village | 11 | 06,08 (02,04 only if bases tolerated) | 00,01,03,05,07,09,10 large grass/water island; 02,04 medium plate | large on 8/11 | NEEDS-REGEN (2-4 kept) |

## Ink

| category | total | keep | reject | island severity | verdict |
|---|---|---|---|---|---|
| mountain | 12 | 01,02,03,05,06,07,08,09,10,11 | 00 blank triangle; 04 boulder blob | none | OK-after-rejects (07-10 similar) |
| mountain-snow | 8 | 00,01,02,04,05,06,07 | 03 rounded blob mound | none | below 8 (7); also barely distinct from ink mountain (snow is only cream fill). Low priority, merge with mountain |
| pine | 6 | 04,05 | 00,01,02 baked cream rectangle background; 03 cartoon bush, wrong style/category | n/a (rectangles) | NEEDS-REGEN (2 kept) |
| tree | 12 | 02,03,04,05,06,08,09,10 | 00 circle with spike; 01 empty circle; 07 lollipop circle; 11 bare stick | none | OK-after-rejects (exactly 8) |

Coverage gap: ink has only 4 categories (no hill, settlements, tower, castle, ruins, volcano, palm, dead tree).

## Systemic issues

1. All settlement categories (city, town, village, partly castle/tower/ruins) bake in a grass/rock/dirt/water "island". The existing "no ground, no cast shadow plate" is ignored. Fix: a positive description of the footprint, not only a negation.
   - Add to the prompt: "each building or settlement floats directly on the flat magenta background: outer walls and house walls end at their own bottom outline; the silhouette is made only of the buildings themselves; absolutely no grass, no soil, no rock plinth, no cliff, no water, no floating island or terrain slab under or around it."
   - For hill and settlements, generate 1 object per call (n=1) and ask for "isolated sticker cut-out".
2. White or green halos (castle, tower 10, ruins 09-12) come from key-colour spill. Post-process fix: erode alpha 1-2 px and despill/defringe against magenta (not a prompt change). Hill has no category-reading variant: all are blobs or craters. Prompt: "low rounded grassy hill, smooth dome silhouette, solid not hollow, NO crater, NO depression, NO lava, a gentle mound like a rolling hill seen from the side-front, flat colour with soft shading".
3. Ink pine renders a flat cream rectangle behind some trees: the "interior filled flat cream" instruction leaks into the background. Prompt: "each drawing cut out along its own silhouette, no rectangle, no frame, no paper patch". Also ink tree/pine produce empty cream circles (canopy with no hatching): add "canopy drawn with leaf clusters, hatching and stippling, never an empty circle".

## Categories below 8 kept after rejects
color: hill (2), city (5), village (2-4). ink: mountain-snow (7), pine (2).
Borderline exactly 8: color mountain-range, pine, town, tree, ink tree.
