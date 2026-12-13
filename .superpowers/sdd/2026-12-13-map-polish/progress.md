# map-polish ledger (branch feat/map-polish, worktree dnd-tracker-map-polish, from main d00b6664d)

Closes deferred items of epic map-look-light (stage A + B generator), then a shared live run.
Source memories: project-map-look-light, project-map-gen-stage-b. Archived specs: docs/archive/superpowers/2026-12-12-map-*.

## Triage (2026-12-13, owner answers)
- Group A (impl 1): 1 I1 (look/lights delta keys only; weather/ambient left alone), 2 M3 (footprint sight for Large), 3 library header bounds, 4 duplicate "Атмосфера" label (palette group `environment` reuses drawer `blocks.atmosphere`; rename palette label).
- Group B (impl 2, generator): 5 river/road overlap (road perpendicular to a band river), 6 glade props-only = Ruling (no room for tents) + remove double shuffle of tentKeys, 7 fallback = owner chose "punch a door through the isolating wall" (+test), 8 map-gen-preview rotation, 9 ice-1 etc. weak cross -> NOT_SEAMLESS.
- Group C: 10 night brightness = two screenshot variants to owner BEFORE changing; 11 Ctrl+Z after Apply on classic map = verify + report only, no change.

## Items
(Final lines are appended below after each commit)
- I1: Final: fixed look/lights as own ClientBattleDelta scene keys (null removes), excluded from baseOf, client reducer applies them (032dd9926)
- M3: Final: fixed litSees judges the whole footprint (any visible cell) (8db23c56b)
- Library header bounds: Final: fixed battleMapBase refine now runs lookIssues (create, header save, art save), reuses errors.battleLookOutside (34964db94)
- Duplicate Atmosphere label: Final: fixed palette group uses battleSetup.map.groups.environment (Середовище/Environment), drawer label unchanged (338da66d2)
- 5 River/road overlap: Final: fixed carveWater records the band axis on the draft, carveRoad runs perpendicular to it (lake and no-water unchanged) (be218cb4a)
- 6a Glade r=2 props only: Final: Ruling: a 2x2 tent never fits the r=2 ring (cells at |d|=2 are not 2x2-adjacent), so tiny camps are tentless by design; cost: no tents on 5x5-ish maps; behaviour pinned by a test (465aba6a5)
- 6b tentKeys double shuffle: Final: fixed dropped the outer shuffled() since scatterIn shuffles itself; no seed-pinned test changed (465aba6a5)
- 7 Connectivity fallback: Final: fixed walls-only isolation now gets a door punched per sealed region (plain walls before windows), stamps kept; old stamp-clearing fallback remains as last resort (272158ec7)
- 8 Preview rotation + village assertion: Final: fixed extracted pure stampFootprint (place.ts, tested; test helper reuses it), preview script uses it; village test now checks determinism, walls, doors on walls, plank floors, one region for meadow+snow (b3dc2d23a)
- 9 Faint-cross tiles: Final: fixed viewed 3x3 tilings. ice-1: strong star/cross flare at tile junctions (excluded); ice-3: dark seam lines along every tile edge (excluded); dirt-1: dark grout lines at tile borders (excluded); dirt-3 and ice-2: seamless (kept). Consequence: family 'dirt' clearing (meadow/swamp) now resolves to dirt-3 instead of dirt-1; biomes reference only dirt-3/ice-2/mud-3 directly so no palette lost a tile (existing biome test asserts non-empty). Not touched, noted: mud-3 (swamp ground+shallow) has a visible dark cross at tile junctions and snow-3 has faint hairline seams; mud-3 is referenced directly so excluding it needs a replacement tile decision (0b7efaf71)
- 10 Night brightness: analysis only (no change yet). Chain = tint multiply 0.35 (baked, 38->27 luma) + battle/editor veil rgba(0,0,0,0.82) for level 'darkness' (night 0.75>0.66) -> ~7/255 lit render; swamp tiles are intrinsically dark (luma 15-37). Variants simulated: V0 current 6.9, V1 veil 0.65 = 11.3, V2 night->'dim' veil 0.45 = 16.4 (V2 changes game rules: no light-hiding of tokens). PNG in scratchpad night-variants.png. Owner chose V1.
- 10: Final: fixed AMBIENT_DARKNESS.darkness 0.82 -> 0.65 (78655840d); runtime only, rules unchanged.
- 11 Ctrl+Z after Apply over classic photo map: verified by code only. Undo stack holds one entry = converted classic scene (no floors) = same as "Почати арт"; photo hidden not lost (map.background kept until Save; recover via reload or Detach art); isDirty false after undo. Verdict cosmetic/acceptable; fix option B (~20 lines, nullable undo entries) needs no i18n; Owner: leave as is.
- 11: Final: Ruling: cosmetic, no data loss before Save; fix B costs ~20 lines + test; owner chose to leave. Re-check in live run.

## Live run 1 (2026-12-13, :3100, Emberfall, Browser 1 as DM aspizhav) — full report live-run-1-report.md
PASS: A1 (battle flyout; «Середовище» label, drawer «Атмосфера» kept), A2 (390px iframe), A6, light (darkness 0.65 readable), F1 (map-look delta has `lights`, no `map`), F2 (API 400 battleLookOutside), F3 (undo -> empty art scene, photo kept in saved map). A3 INFO: Esc order = dialog, flyout, tool (weather tool ignores Esc). A4 PARTIAL: editor canvas animates (67 distinct hashes/2.5s); badge only in battle palette (10 tiles); battle shows static baked lava. A5 SKIPPED (hint:* account flag set).
Defects: D1 battle floor palette «Скинути» covered by hero portrait; D2 editor floor palette lacks animated badge; D3 UI shrink silently drops out-of-bounds lamps (client clips) -> acceptable; D4 battle shows static (baked) water/lava — check intended.
Bucket leftovers (run 1): battle-maps/cmwy5m5pr0001eyyh5jb6zzoq/c204657279fc4efdb9c90bebaea56980.webp (2026-12-13 ~19:56 UTC).

## Live run 2 (2026-12-13, :3100, Emberfall) — full report live-run-2-report.md
PASS: B6 (one relink dialog per "Своя" edit session, repeat ok; generator tile only reachable with an EMPTY own map in battle edit — after generation the battle is linked), blocking cells/walls/closed doors (API 422; door toggle lets token in), road crosses river perpendicular, villages 7/7 one connected region with 1-2 doors, snow no crosses. Deep water walkable (info, owner decision).
Palette (biome x day/dusk/night): forest good/ok/bad; meadow good/ok/bad; swamp bad/bad/bad; snow good/ok/ok. Bad tiles: mud-3 (dark X per tile, swamp ground+shallow), snow-2 (hairline seams, ~28% of snow ground), gravel-1 (light borders, snow road), dirt-path-1 luma 121 loud vs swamp; swamp ground luma 15-20 vs water 28 (no separation). snow-3 measured clean (suspect not confirmed). Night still dark: baked tint applies before the veil.
Battle uses baked webp for art maps (96x96 bleed canvas only, no /art call): water/lava STATIC in battle, animated in editor (65 distinct hashes/2.5s). Editor floor palette has no animated badge (0/105).
Defects: D5 leaving the page right after «Прийняти» in setup generator leaves an empty library map (no scene/background -> black grid in battle); D6 «Село» site chip silently ignored when road off.
Bucket (listed, nothing deleted): Emberfall: f3153754… (11-26), 5a4d4907…, a3513e8c… (13.12 11:39Z); c204657279fc… from run 1 is gone. HOMM5 folder: 23 files (16 from 11-05..11-26, 7 from 13.12 11:25-12:15Z). Neither run left files. DB: no test maps/battles left; "Ambush at Ashen Ford" (battle, 11-26) and "pirate cove" (map) are pre-existing.
Rulings: D3 (UI shrink drops out-of-bounds lamps: client clips before PUT; acceptable), A3 (Esc order dialog -> flyout -> tool is the natural stacking; weather tool ignores Esc, informational), A5 (door hint not live-verified: account flag hint:* set, flags not touched).
Open for owner: D4 battle shows static baked water/lava (animating needs live art scene in battle: /art fetch + WebGL = egress/perf cost; feature, not fixed here).
- D2 editor palette badge: Final: fixed shared AnimatedBadge used by battle TexturePalette and editor FloorMaterialPicker; test asserts badge count == animated materials (0333c6c50)
- D1 floor palette reset covered by portrait: Final: fixed card capped above hero cluster (max-h calc(100%-3.5rem-14rem) desktop, phone container bottom-[7.5rem]) with scrolling body; class-invariant test (8d8c59c19)
- D5 Accept then leave -> empty map: Final: fixed beforeunload guard while save pending (test); Ruling: no reorder (bake seed = map id, ArtCanvas live render seeds with mapId, so baking before create would make the baked battle image differ from the editor); in-flight failure rollback already deleted map+upload; remaining gap = tab killed/crash mid-save (no i18n warning needed, browser native prompt) (149e7c461)
- D6 village chip ignored without road: Final: fixed chip enabled by biome; picking village sets road=true in the reducer (explicit road in same patch wins; road off still resets village); generator itself unchanged (villageNeedsRoad kept) (55df4206d)
- PALETTE: Final: NOT_SEAMLESS += mud-3 (wrap 2.8/3.4, dark X), snow-2 (wrap 2.8/2.8), gravel-1 (ghost band + borders +5.6 luma); snow-3 kept (wrap 0.84/1.35, only a very faint frame); swamp ground mud-3 -> swamp-2 (luma 26.8, weight 1), banks mud-3 -> mud-1 (37.4 -> 36.9, clean), swamp roadFamily dirt-path (121) -> dirt (dirt-3, 60.7); snow ground snow-2 removed (snow-1 4, snow-3 2, ice-2 1), snow road first gravel code is now gravel-2 (103 -> 78); tests + preview script road glyph (942552d13)
- review-1: Final: fixed connectivity punchDoors now runs before tier 2 (stamps inside sealed rooms kept) + accurate fallback comment (84445271f)
- review-2: Final: fixed lookIssues path prefix; library schema reports ['map','look'] / ['map','lights'], battle side ['look'] / ['lights'] (7c425a6e0)
- review-3: Final: fixed beforeunload guard sets returnValue = '' (c0c9e3331)
- review-4: Final: fixed BrushSettingsCard max-h floor max(8rem, ...) (a63fc7c35)
