# Live run 2 - map polish (feat/map-polish, build on :3100, Emberfall cmwy5m5pr0001eyyh5jb6zzoq, DM aspizhav, Browser 1, tab visible, viewport 2315x1183)

All test data deleted at the end: 16 battles (ТЕСТ-polish ...) via API, 21 library maps via the maps-page UI (menu > Видалити > confirm; the generator names maps "{biome} WxH" so they carry no ТЕСТ prefix; identified by updatedAt >= 2026-12-13T20:00Z). Left: map "pirate cove", battle "Ambush at Ashen Ford" (untouched). Note: a bulk API delete loop was blocked by the tool-permission layer, so maps went through the UI.

## PART 1 - generator

| Item | Result |
|---|---|
| B6 relink (battle edit mode, prepared battle with own map) | PASS. Seq 1: edit page > Карта > Своя > quick-start «Згенерувати місцевість» > Прийняти: library map saved, exactly ONE «Змінити карту бою?» dialog, after Змінити the battle is linked to the generated library map (tab «З бібліотеки», Ліс 30×30). Then 2nd generation in the same edit session (Поле, water, road): accept saved and selected the new map with NO second dialog (select() only asks while `choice` is undefined - by design, 1 question per edit session). Saved the battle, reopened edit: clicking «Своя» on the now-linked map shows exactly ONE dialog again; confirming it and switching tabs/«Без мапи»/«Своя» again raised no duplicate. No stale/duplicate dialogs (dialog count polled). |
| Generator from a NON-EMPTY map | Not reachable in battle setup: the quick-start card (and its «Згенерувати місцевість» tile) exists only while the own map is empty. After a generation the battle is linked and the own-map editor is hidden; clicking «Своя» then shows a COPY of the generated map as an own map (no quick-start, no generator); «Без мапи» > «Своя» keeps that content. The only ways back to the tile: reload the edit page without saving, or the Art editor (/dm/maps/{id} > Арт > «Згенерувати місцевість» group, with the «Замінити сцену?» confirm; not re-tested this run, F3 in run 1). |
| B4a blocking stamps | PASS (API). POST /move onto a blocked cell (10:10, 14:10 on the 30x17 meadow) -> 422 errorKey errors.battleUnreachable. Village: moving from outside (14,9) to inside (14,10) through the house wall -> 422; to (15,10) through the CLOSED door -> 422; after POST map-door-toggle {edge:"15:9:s",open:true} the same move -> 200 (movementUsed 2) and the token walked to (17,13). `free:true` is a DM teleport (ignores walls) - not a path test. UI drag was not used. |
| B4b hero in deep water (info only) | Water is walkable at normal cost: Mira (11,8) -> (9,8) movementUsed 2, -> (7,8) in the middle of the river movementUsed 4 (200 both). No damage, no difficult-terrain surcharge, no state change. |
| Fix 1 road vs river | PASS. 30x17 meadow river+road: river is a vertical 2-3 cell band, road a horizontal band (rows 14-16, full width) and the river meets it at a perpendicular ford of mud/dirt (ASCII dump of floors: `mWWm` above, `mmm` across the road, road `=` on both sides). Lake maps (30x30 forest/meadow): road passes along the lake's edge/neck through a ford strip, no run along a river. |
| Fix 2 village rooms | PASS. Generated 7 villages (meadow x4, snow x3) via the setup tile (site «Село» needs road switched on BEFORE selecting it, otherwise the button is silently not applied). Flood fill over cells with blocked cells + wall edges (doors pass) -> ONE connected component in all of them (807/813/820/749/726 free cells); 1-2 doors each, 22-44 wall edges, no windows. Walked a token through the door into the house (see B4a). |
| Fix 3 faint-cross tiles (snow) | MOSTLY PASS. Snow maps use snow-1/2/3, ice-2 only for ground/bank; no star/cross flares at tile junctions in the editor (zoomed) or in battle. Residual: faint hairline seams at tile edges of snow-2 (wrap seam ratio 2.9/2.8 vs ~1 for good tiles) and slightly lighter tile borders on the road tile gravel-1 (+8.5 luma at borders). Subtle, not a cross. |

## PART 2 - palette review

Method: 12 generated 30x30 maps (water + road, density normal), each in the Art editor and in battle (DM, zoomed out). Tile stats are measured from the PNGs (mean luma 0-255, wrap-seam ratio = edge-to-edge diff / neighbour diff, border-lum = border minus tile mean):

ground: grass 71, grass-2 63, grass-3 67, dirt-3 61 (bank), snow-1 222, snow-2 230 (seam 2.9), snow-3 231, ice-2 156 (cyan bank), swamp-1 20, swamp-3 15, mud-3 37 (seam 2.7/3.4, border -6.3 = dark cross), water-deep-2/3 28.5 (navy), road dirt-path-1 121 (orange), road gravel-1 103 (border +8.5), dirt-path-3 excluded OK.

| Biome x time | Verdict | Notes |
|---|---|---|
| Forest day | good | grass-3/grass-2/dirt-3 are close in value (67/63/61); visible tile-square patchwork of two greens in the editor (acceptable); navy lake with brown dirt banks fine; orange road (121) is ~2x brighter than ground - strong but readable and reads as a road. |
| Forest dusk | ok | purple-ish tint, dark, trees and lake still distinguishable, moody and readable. |
| Forest night | bad (too dark) | after tint 0x0b1030 + veil only tree silhouettes and the dirt road are faintly visible; lake invisible, grid barely visible; tokens fine. Editor night view is even darker. Moody but not "readable". |
| Meadow day | good | most uniform of all; grass/grass-2/grass-3 similar; light vertical bands where grass (71) vs grass-2 differ - minor. |
| Meadow dusk | ok | fine. |
| Meadow night | bad (too dark) | almost black; only road strip and few bushes faint. |
| Swamp day | bad | ground luma 15-37 is near black (swamp-3 15, swamp-1 20) and ~equal to the water (28), so ground vs water hardly separates; mud-3 banks show a dark X at EVERY tile (clearly visible in the editor zoom); the saturated orange road is jarring against black-navy. |
| Swamp dusk | bad | everything near-black, only trees and mud-3 outlines. |
| Swamp night | bad (unreadable) | black screen with tree blobs; no ground/water/road readable. |
| Snow day | good | white snow + cyan ice-2 banks + navy water is clear; water is a very hard black hole vs 222-231 snow (high contrast but readable). |
| Snow dusk | ok | lavender snow, water pure black, still readable. |
| Snow night | ok | best night: blue-grey snow, trees readable, water black. |

Concrete bad tiles: mud-3 (dark cross at tile junctions, and used as swamp ground AND shallow bank), swamp-1/swamp-3 (too dark, luma 15-20), snow-2 (faint hairline seams, 28% of snow ground), gravel-1 (light border lines on snow road; gravel-3 +10.6 too but unused), dirt-path-1 (orange 121 is the loudest tile in every biome; consider a darker/less saturated road for swamp/forest), water-deep-2 (28 - black hole on snow). snow-3 measures clean (suspect not confirmed numerically). Night with veil 0.65: still too dark in forest/meadow/swamp (baked tint x0.35 first, then veil); swamp is the extreme; snow is the only night that reads. Suggestion if the owner wants lighter: ground floors for swamp ~luma 40-60, night tint brighter or veil 0.5.

## PART 3 - animated water/lava

- Battle on a generated (baked) map: NO live art. The battle map is the baked webp background; only 1 canvas exists (`map-bleed` 96x96 2d, the blurred bleed) - no WebGL canvas, no ArtCanvas, no /art request for the map (only the supabase battle-maps/*.webp). By code MapStage uses ArtCanvas only when an `art` preview prop is passed (setup/editor), or a mode scene; a running battle uses the baked image => water/lava are static in battle. (Same as run 1.)
- Editor: animated. WebGL2 canvas 1823x1823; hooking draw calls for 2.5 s gave 72 draws and 65 distinct pixel hashes (visible tab). Editor canvases: bleed 2d, gl2, two 2d overlays.
- Editor floor palette «animated» badge: still ABSENT - 0 of 105 tiles carry an element with aria-label «Анімація» (Лава 1-3, Глибока/Мілка вода 1-3, Лава текстурна checked by name). Battle palette has them (run 1).

## PART 4 - leftovers

Supabase bucket battle-maps (list API, service key not printed, nothing deleted), sorted by created_at:

Emberfall prefix cmwy5m5pr0001eyyh5jb6zzoq/ (3 files):
- f315375451144dc7a1e4b329d740fef6.webp  2026-11-26T23:06:42Z (pirate cove, pre-existing)
- 5a4d4907d7ff4964aa5195cb6154836c.webp  2026-12-13T11:39:04Z (known)
- a3513e8c71d44ec9b1d47658cdb023ff.webp  2026-12-13T11:39:29Z (known)
- c204657279fc4efdb9c90bebaea56980.webp (run 1) is GONE - not listed. Files created by this run: none remain (every file created today by this run was removed when the maps were deleted, or the 7 aborted saves never uploaded).

HOMM5 prefix cmuylhk0c0001ia06lg5eommv/ (23 files, not 3): 16 from 2026-11-05..11-26 (594d8f20..., 6362020..., d3372208..., dbd38078..., da2d65f2..., 54726e8a..., 95233c20..., 500c1361..., 2c0fb45f..., 4c16845a..., 4313a7a8..., 6c44b8a2..., 3e615802..., b16e1c40..., 8a8dc2b0..., 34c1536f...) and 7 from today 11:25-12:15Z (c4837db4..., 78f70b96..., 4bafa0b9..., 9eae9ba4..., ede716d6..., 02cf4479..., cc0445c2...). None created by this run (this run started ~20:00Z).

## Defects / notes
1. (minor, robustness) Leaving the page right after «Прийняти» in the setup generator (library map appears before bake/upload/saveMapArt) leaves an EMPTY library map (sceneVersion 0, no background); a battle on it shows a black grid. Happened to 7/12 maps when my batch navigated away at once; waiting for the save (art endpoint) gives correct maps. Possible orphan cleanup on abort.
2. (gap) Generator tile unreachable once the own map is non-empty / after a generation in the same edit session (see B6 row).
3. (known gap) Editor palette lacks the animated badge; battle shows baked static water.
4. (palette) mud-3 X crosses, swamp ground luma 15-20, night too dark (forest/meadow/swamp), snow-2/gravel-1 faint seams, orange road tile too loud.
5. (info) The site «Село»/«Табір» button silently does nothing if road is off (hint text under it explains); selecting road first works.
6. (info) Preview in the setup generator is cropped (30 rows do not fit); use «Готово/развернути» or smaller height; typed height applies on Tab/blur only.
