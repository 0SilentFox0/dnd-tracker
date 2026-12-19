# Stamp decisions (2026-12-17, controller, from stamp-review.md)

Apply to part 5 import (Task 4): keep lists below are authoritative; everything else is rejected. Copy this file + stamp-review.md into docs/research/terrain-painter-spike/ with the stamps.

## Keep lists
color: mountain 00-08 | mountain-range 00,01,02,04,07,08,10,11 | mountain-snow 00,02,03,04,06,08,09,10,11 | hill 00,02 | volcano 00,01,02,04,05,07,08,09,10 | tree 01,02,04,06,07,08,09,10 | tree-dead 00,02,03,05,06,07,08,09,10,11 | pine 00-07 | pine-snow 01-08,10 | palm 00,01,03,04,05,06,07,08 | castle 00,03,04,05,06,08,09,10,11 | tower 00-08,10 | ruins 01,02,03,05,06,07,08,09,10,11,12 | city 05,06,08,11,12 | town 00,02,04,05,06,07,08,11 | village 02,04,06,08
ink: mountain 01,02,03,05,06,07,08,09,10,11 | mountain-snow 00,01,02,04,05,06,07 | pine 04,05 | tree 02,03,04,05,06,08,09,10

## Regen when owner resumes generation (NOT before)
- color hill, city, village, town — settlement/hill prompt fix: describe footprint positively ("walls end at their own bottom outline, no terrain slab, object floats on transparent"), one object per call; hill: "low rounded grassy hill, gentle slope, no crater, no peak".
- ink pine (+ "cut out along silhouette, no rectangle, canopy hatched, never an empty circle"); top up ink mountain-snow to >=8; remaining 12 ink categories via run3.py resume.
- Target >= 10 kept per category.

## Post-processing (part 5 slice/import step, no generation)
- 1px alpha erode + despill (white/green fringe): color castle 04,05,10; tower 10; ruins 09-12 — apply to all color stamps uniformly.

## Part 5 new categories (2026-12-18, owner)
- Run: `run.py --set new` → raw in `/Users/silentfox/Work/terrain-src/raw/r5` (266 sheets; log `r5-full.log`); trial review in `terrain-src/review/`.
- camp / farm-field variants on a ground island are acceptable.
- STAMP_BLOCKING: move+sight — cliff, crystal, ice, ship-wreck; move only — boulder, rock, crate, barrel, log, standing-stone, cactus; nothing — tree-top, bush-top, bush, swamp-tree, jungle-tree, dune, crater, reef, dock, bridge, camp, farm-field.
- Known weak after trials: ink jungle-tree (paper squares), ink bush (wheat ear), ink tree-top (side views), color bush-top (rock-like), color cliff (two merge into one).
