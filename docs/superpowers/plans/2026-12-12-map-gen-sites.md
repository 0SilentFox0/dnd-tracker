# Map generator sites: camp + village — Implementation Plan (plan 2 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `generateOpenMap` honours `params.site`: `camp` (cleared round glade, campfire, 2–4 tents, props, torches at dusk/night) and `village` (street = the road, 1–2 walled houses with a door onto the street, decor stamps, street braziers at dusk/night). Still a pure seeded function; connected, within art limits.

**Architecture:** a new `site` pass between `water-road` and `scatter` (spec order) that places site stamps/walls/openings into `GenDraft` and reserves their zone via `draft.keepClear`; `connectivity` learns about walls and doors; plan-1 minors 1–6 closed along the way. No UI, API, DB or new assets.

**Tech Stack:** as plan 1 (TypeScript strict, vitest `unit` project, `lib/constants/map-art/*`, `lib/utils/battle/map-art/*`).

**Spec:** `docs/superpowers/specs/2026-12-12-map-gen-open-terrain-design.md` (sections «Сайти», «Тести», «Reuse»). Plan 1: `docs/superpowers/plans/2026-12-12-map-gen-core.md`.

## Global Constraints

- All plan-1 constraints stay: square grid only, side 4…60, `MAP_ART_LIMITS` (`stamps ≤ 2000`, `lights ≤ 64`), fully deterministic (no `Math.random`/`Date`), only existing materials/stamps, no rule-system names, English one-line comments only, no Cyrillic in code, imports via `@/…`, tests in `generate/__tests__/`.
- Owner decision: deep water stays walkable — add nothing for it.
- Wall/door data lives in `scene.walls[edgeKey]` (material id) and `scene.openings[edgeKey]` (`{ kind: 'door', material }`); a door edge MUST also be in `walls` (`clipScene` drops openings without a wall; `deriveMechanics` iterates `walls`). Edge keys: `edgeKeyBetween('square', a, b)` / `roomPerimeter` (`lib/utils/battle/map-art/room.ts`).
- Doors count as passable (as the owner specified); windows/bars are not generated in v1.
- Catalog facts (checked): non-dungeon stamps are `building` (anvil, barrel, bed, bookshelf, chair, chest-*, crate, stool, table-*), `nature` (boulder, bush, rock-small, tree-oak/pine, `campfire`), `settlement` (`cart` 2×1, `fountain` 2×2, `tent` 2×2, `well` 1×1); `brazier` is a dungeon 1×1 and already in `STAMP_LAMPS` (not lit by day). No house/fence stamps exist: «decor» = well/fountain/cart/barrel/crate. Floors: `wood-planks` family for house interiors. Materials: wall `wood`, door `wood` (`WALL_MATERIALS`, `OPENING_MATERIALS`).
- Lint per file: `pnpm exec eslint --fix <files>`; tests `pnpm test:run <file>`; no full suite (one `pnpm test:related` over the touched files + `pnpm cycles` + `pnpm test:ratchets` at the end). Commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Reuse (checked before planning)

`roomPerimeter`, `edgeCellsOf`, `edgeKeyBetween` (grid), `stampCells`, `deriveMechanics`, `unitOf`/`UNIT`, `floorCodes` (generate), `STAMP_LAMPS`/`lightPass` (generate/passes/light.ts), `MAP_ART_LIMITS`. Shuffle/pick exist only in `modes/maze/rng.ts` (core must not import a mode) → move `randInt/pick/shuffled` into `lib/utils/common/rng.ts` and make the maze file re-export them (dedupe, Task 1). No component/hook/ui reuse applies (pure core).

## Review Focus

- Village on 4×4, 60×4, 4×60: no throw, no house fits → decor/none only, scene still valid and connected.
- Road hugging a map edge: a house never sits on the border (perimeter walls need an in-map neighbour — `roomPerimeter` skips border edges), door never faces off-map.
- Camp when water/road eat the free area: glade shrinks (r 3 → 2) or is skipped; never overlaps water/road; scatter never enters the glade.
- Every house is fully walled (all perimeter edges), has exactly one door, door outside cell is a road cell, houses/margins never overlap; whole map is ONE passable region counting walls+doors.
- Day vs dusk/night: interior/brazier/street lights only dusk/night; `lights ≤ 64` and `stamps ≤ 2000` hold with site stamps + dense scatter; same seed → same scene.

## File Structure

| File | Change |
|---|---|
| `lib/utils/common/rng.ts` | add `randInt`, `pick`, `shuffled` |
| `lib/utils/battle/modes/maze/rng.ts` | re-export them from common (no behaviour change) |
| `generate/draft.ts` | `GenDraft` + `walls`, `openings`, `road`; `draftToScene` writes walls/openings |
| `generate/place.ts` | rotation-aware `footprintKeys`/`makeStamp` (minor #6) |
| `generate/passes/scatter.ts` | rot-aware footprint; count only own placements, respect stamps already placed by `site` |
| `generate/passes/water-road.ts` | `carveRoad` fills `d.road` |
| `generate/passes/connectivity.ts` | wall/door-aware components; tier 1 via union-find (minor #1) |
| `generate/biomes.ts` | `BiomeDef.clearing` family |
| `generate/sites/shared.ts` | `Zone`, `placeInZone`, `freeZone`, `scatterIn` |
| `generate/sites/camp.ts` | `placeCamp` |
| `generate/sites/house.ts` | `planHouses`, `buildHouse` |
| `generate/sites/village.ts` | `placeVillage` (houses + decor + street lights) |
| `generate/passes/site.ts` | `sitePass` dispatch |
| `generate/passes/light.ts` | export `HOUSE_LAMP` |
| `generate/generate.ts` | call `sitePass` between water-road and scatter |
| `scripts/map-gen-preview.ts` | `camp`/`village` flag, `#` walls / `+` doors |
| tests | `place`, `draft`, `connectivity`, `scatter`, `water-road`, `generate`, `biomes`, new `sites.test.ts`, `helpers.ts` |

---

### Task 1: Foundation — rng util, draft fields, rotation-aware footprint, scatter fix

**Files:** modify `lib/utils/common/rng.ts`, `lib/utils/battle/modes/maze/rng.ts`, `generate/draft.ts`, `generate/place.ts`, `generate/passes/scatter.ts`, `generate/passes/water-road.ts`, `generate/__tests__/{helpers,place,draft,scatter}.test.ts` (+`helpers.ts`).

**Interfaces — Produces:**
- `rng.ts`: `randInt(rnd, n): number`, `pick<T>(rnd, list): T`, `shuffled<T>(rnd, list): T[]` (code moved verbatim from maze/rng.ts).
- `GenDraft` gains `walls: Record<string, string>`, `openings: Record<string, MapArtOpening>`, `road: Set<string>` (cell keys of the road band); `createDraft` initialises them empty; `draftToScene` spreads them into the scene.
- `export type StampRot = 0 | 90 | 180 | 270`; `footprintKeys(def, x, y, rot: StampRot = 0): string[]` and `makeStamp(def, x, y, o: { id; rot: StampRot; flip })` where `(x, y)` is the top-left cell of the ROTATED footprint (cols/rows swap for 90/270; centre = `(x + rc/2) * UNIT`).
- test helper `footprintOf(s: MapArtStamp): string[]` in `__tests__/helpers.ts` (rot-aware, derived from `stampDef`; replaces the private copy in `scatter.test.ts`).

- [ ] **Step 1: Failing tests.**
  - `place.test.ts`: replace the single 90° test by a contract over the whole catalog: for every `STAMPS` def with `blocks`, `shape === 'rect'`, `blocks.w === cols`, `blocks.h === rows` (assert count > 15 so it is not vacuous), for `rot` in 0/90/180/270 and `flip` both: `stampCells([makeStamp(def, 3, 4, {id:'x', rot, flip}).. ], dims).blocked` equals `new Set(footprintKeys(def, 3, 4, rot))`. Include a 2×1 (`cart`) and a 1×2-after-rotation case by name.
  - `draft.test.ts`: `createDraft` has empty `walls`/`openings`/`road`; `draftToScene` carries a wall+door put on the draft into `scene.walls/openings`, and `clipScene` returns it unchanged.
  - `scatter.test.ts`: (a) use `footprintOf` from helpers; (b) new «keeps stamps placed earlier»: pre-push 3 stamps + their keepClear into the draft, run scatter, first 3 stamps unchanged, `stamps.length - 3 ≤ round(free·baseCover·factor)` and ids stay unique; (c) rewrite minor #4: keepClear everything except 3 free cells in a row → scatter terminates, every footprint ⊂ the free cells, `stamps.length ≤ 3`.
  - `water-road.test.ts`: `carveRoad` leaves `d.road` equal to the returned keys (set equality), and (minor #2, ford rule) on a draft whose floor is all deep-water code, after `carveRoad` no road cell has a deep code and all have the shallow code.
- [ ] **Step 2:** run the four files — FAIL (missing exports/fields).
- [ ] **Step 3: Implement.** Move the three helpers into `common/rng.ts`; `maze/rng.ts` becomes `export { mulberry32, pick, randInt, type Rng, seedFrom, shuffled } from '@/lib/utils/common/rng';`. `place.ts`: add `const rotated = (def, rot) => rot === 90 || rot === 270 ? { cols: def.rows, rows: def.cols } : { cols: def.cols, rows: def.rows }` and use it in both functions. `scatter.ts`: pick `rot`/`flip` BEFORE the footprint (so the footprint is rot-aware); `const start = d.stamps.length; const target = Math.max(0, Math.min(MAP_ART_LIMITS.stamps - start, Math.round(free * baseCover * factor)));` and loop while `d.stamps.length - start < target`. `carveRoad`: `d.road = new Set(keys)` (add, not replace, so a repeated call accumulates). Update `draft.ts`.
- [ ] **Step 4:** run the four files + `pnpm test:run lib/utils/battle/modes/maze` (rng re-export) — PASS; `pnpm exec eslint --fix` on touched files.
- [ ] **Step 5: Commit** `refactor(map-gen): rotation-aware footprint, draft walls/openings/road, shared rng helpers`.

---

### Task 2: Connectivity understands walls and doors (+ minor #1)

**Files:** modify `generate/passes/connectivity.ts`, `generate/__tests__/connectivity.test.ts`, `generate/__tests__/helpers.ts`.

**Interfaces — Consumes:** Task 1 draft fields. **Produces:** `passableComponents(d, blocked)` now also treats a wall edge as impassable unless `d.openings[edge]?.kind === 'door'`; test helper `sceneComponents(scene: MapArtScene, dims: MapDims): string[][]` = `passableComponents({ ...createDraft(dims), walls: scene.walls, openings: scene.openings }, stampCells(scene.stamps, dims).blocked)`.

- [ ] **Step 1: Failing tests (connectivity.test.ts).**
  - walls: 8×8 draft, `roomPerimeter(dims, {x:2,y:2}, {x:4,y:3})` edges → `d.walls` ⇒ `passableComponents(d, new Set())` has 2 components (room + outside); add one door (`d.openings[e] = {kind:'door', material:'wood'}` on a perimeter edge) ⇒ 1 component; a `window` opening keeps 2.
  - minor #1: 3×12 draft, three stamps in column 6 covering rows 0–2 (boulders): tier 1 now drops only what is needed: after `connectivityPass` 1 component and `d.stamps.length >= 2` (old behaviour dropped all 3).
  - pipeline test (existing «after the whole terrain pipeline») keeps passing; add the thin maps from minor #1: 60×4 and 4×60 forest `dense`, 10 seeds each: one component and `kept / total > 0.3` aggregated over seeds.
  - `connectivityPass` with a walled+doored room and a boulder wall elsewhere: fixes the boulder pocket, does not touch walls/openings (`d.walls` unchanged by reference equality of keys).
- [ ] **Step 2:** run — FAIL.
- [ ] **Step 3: Implement.**
  - `orthoKeys(key, d)` additionally filters neighbours across a wall: `const hasWalls = (d) => { for (const _ in d.walls) return true; return false; }` (O(1)); when walled, `edgeKeyBetween('square', parseCellKey(key), neighbour)` → skip when `d.walls[edge] !== undefined && d.openings[edge]?.kind !== 'door'`. Both the BFS and `touching()` use it.
  - Tier 1 with union-find over region indices:
    ```ts
    const parent = comps.map((_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    perStamp.forEach((cells, si) => {
        const regs = [...touching(cells)];
        if (regs.length < 2 || new Set(regs.map(find)).size < 2) return;
        drop.add(si);
        regs.forEach((r) => (parent[find(r)] = find(regs[0])));
    });
    ```
    Tier 2 and the empty-stamps fallback stay.
- [ ] **Step 4:** run connectivity tests — PASS; eslint.
- [ ] **Step 5: Commit** `feat(map-gen): connectivity respects walls and doors, tier 1 keeps redundant stamps`.

---

### Task 3: Site infrastructure + camp

**Files:** create `generate/sites/shared.ts`, `generate/sites/camp.ts`, `generate/passes/site.ts`; modify `generate/biomes.ts`, `generate/generate.ts`; tests `generate/__tests__/{sites,biomes}.test.ts`.

**Interfaces — Produces:**
- `BiomeDef.clearing: string` floor family (forest `grass`, meadow/swamp `dirt`, snow `gravel`); `biomes.test.ts` adds it to the families existence check.
- `shared.ts`:
  ```ts
  export interface Zone { allowed: (key: string) => boolean; taken: Set<string> }
  export const freeZone = (d: GenDraft): Zone   // in bounds && !d.keepClear.has(k)
  export function placeInZone(d: GenDraft, zone: Zone, assetId: string, x: number, y: number,
      o?: { rot?: StampRot; flip?: boolean }): MapArtStamp | null
  // null if def unknown or any footprint key !allowed / taken; else pushes the stamp
  // (id `site-${d.stamps.length}`), adds footprint to zone.taken and d.keepClear.
  export function scatterIn(d, zone, rnd, cells: readonly string[], assets: readonly string[], count: number): number
  // shuffled cells × assets, random rot/flip, returns how many were placed (≤ count)
  ```
- `camp.ts`: `placeCamp(d, p, b, rnd): void`.
- `site.ts`: `sitePass: Pass` — `camp` → `placeCamp`, `village` → `placeVillage` (wired in Task 4; until then only camp), `none` → no-op. `generate.ts`: call `sitePass` after `waterRoadPass`, before `scatterPass`; drop the stale «not generated yet» comment.

**Camp algorithm (decisions):** for `r` of `[3, 2]`: glade cells = `{ (dx,dy) : dx²+dy² ≤ (r+0.5)² }` around a centre; a centre is valid iff all glade cells are in bounds and not in `keepClear`; pick uniformly (`rnd`) among valid centres; none valid for both radii → return (no camp). Repaint glade floor with `floorCodes(b.clearing)[0]`; add glade cells to `keepClear`; `zone.allowed = glade key`. `campfire` 1×1 at the centre. Tents: 2×2 `tent`, count `2 + floor(rnd·3)`, candidate top-lefts = shuffled glade cells, each tent must keep Chebyshev distance ≥ 2 from the centre (use `allowed` = glade ∧ not within |dx|≤1,|dy|≤1). Props: 1–2 of `crate`/`barrel` via `scatterIn` with the same zone. `timeOfDay !== 'day'`: 1–2 `brazier` via `scatterIn` (lit later by `lightPass`).

- [ ] **Step 1: Failing tests (`sites.test.ts`, camp part).** Helper `runSite(over, cols, rows)` = terrain → waterRoad → `sitePass` on `draftOf`. Tests:
  - forest 24×24, seeds 1–30: exactly one `campfire`; 2–4 `tent`; ≥1 `crate|barrel`; centre floor code ∈ `floorCodes(BIOMES.forest.clearing)`; `d.keepClear` contains every site footprint cell; ids unique `site-N`.
  - with `water: true, road: true` over seeds 1–30 on 24×24: no site footprint cell has a water code (deep/shallow families) or is in `d.road`.
  - `timeOfDay: 'day'` → 0 `brazier`; `'night'` → 1–2.
  - 4×4: no throw, `d.stamps` empty (no valid centre); 5×5: no throw, every footprint within bounds (an r=2 glade may fit).
  - `site: 'none'` leaves the draft identical (`toEqual` of `createDraft` snapshot vs. untouched clone).
  - determinism: same seed ⇒ equal stamps.
  - full pipeline `generateOpenMap({site:'camp'})`: after scatter, no scatter stamp (`gen-*`) footprint intersects the glade (compare with the `site-*` zone: use `keepClear`-independent check — all `gen-*` footprints disjoint from all `site-*` footprints and from the glade cells).
- [ ] **Step 2:** run — FAIL.
- [ ] **Step 3: Implement** `shared.ts`, `camp.ts`, `site.ts`, the `clearing` field, `generate.ts` wiring.
- [ ] **Step 4:** run `sites`, `biomes`, `generate`, `scatter`, `connectivity` tests — PASS; eslint.
- [ ] **Step 5: Commit** `feat(map-gen): camp site (glade, campfire, tents, props, torches)`.

---

### Task 4: Houses and village

**Files:** create `generate/sites/house.ts`, `generate/sites/village.ts`; modify `generate/passes/site.ts`, `generate/passes/light.ts`, `scripts/map-gen-preview.ts`; tests `generate/__tests__/sites.test.ts` (village part).

**Interfaces — Produces:**
- `light.ts`: `export const HOUSE_LAMP = { color: '#ffcf70', intensity: 0.8 } as const;`
- `house.ts`:
  ```ts
  export interface HousePlan { x0: number; y0: number; w: number; h: number; door: string } // door = edge key
  export function planHouses(d: GenDraft, rnd: Rng, count: number): HousePlan[]
  export function buildHouse(d: GenDraft, p: GenParams, h: HousePlan): void
  ```
- `village.ts`: `placeVillage(d, p, b, rnd): HousePlan[]` (returns plans so tests can inspect them).

**House planning (decisions):** sizes `[[4,4],[5,4],[4,5],[5,5],[6,5],[5,6]]`; `count = 1 + floor(rnd·2)`. Scan every `(size, x0, y0)` with `x0 ≥ 1`, `y0 ≥ 1`, `x0 + w ≤ cols − 1`, `y0 + h ≤ rows − 1` (border margin: `roomPerimeter` skips border edges). Door candidates = `roomPerimeter(dims, a, b).edges` where `edgeCellsOf('square', e)` yields one cell inside the rect and one outside, the outside cell ∈ `d.road`, the inside cell is NOT a rect corner. Keep a candidate iff it has ≥1 door candidate and no rect cell is in `d.keepClear` or in `taken`. Score = squared distance from the rect centre to the map centre + `rnd()·(cols+rows)`; sort ascending, take greedily while the rect does not intersect `taken` (rect + 1-cell margin of earlier houses). Door = random pick among the candidate's door candidates. `buildHouse`: `d.walls[e] = 'wood'` for every perimeter edge; `d.openings[door] = { kind: 'door', material: 'wood' }`; interior floor = `floorCodes('wood-planks')[0]`; rect + 1-cell margin (in bounds) into `d.keepClear`; when `p.timeOfDay !== 'day'` and `d.lights.length < MAP_ART_LIMITS.lights` push a light at the rect centre `{ x: (x0 + w/2)·UNIT, y: (y0 + h/2)·UNIT, radius: unitOf(max(w,h)), …HOUSE_LAMP, id: 'gen-light-<n>' }`.

**Village (decisions):** `placeVillage`: plans = `planHouses(d, rnd, count)` (none if `d.road` empty or no fit) → `buildHouse` each. Decor: count `clamp(round(d.road.size / 12), 2, 8)`; candidate cells = free cells within Chebyshev ≤ 2 of any road cell; pool `well`(w3, once), `fountain`(w1, once), `cart`(w2), `barrel`(w3), `crate`(w3) — drawn with `rnd`, random rot/flip (exercises the rot-aware footprint), ≤ 20 tries each, via `placeInZone(freeZone(d))`. Street lights when `timeOfDay !== 'day'`: count `clamp(round(d.road.size / 10), 2, 6)` `brazier` stamps on free cells orthogonally adjacent to the road, pairwise Chebyshev ≥ 4.

- [ ] **Step 1: Failing tests (`sites.test.ts`, village part).** Helper runs terrain → waterRoad (road on) → `placeVillage`. Meadow 30×30, seeds 1–30:
  - ≥1 plan; every plan: all `roomPerimeter` edges ∈ `d.walls`; exactly one opening among the plan's perimeter edges, `kind: 'door'`, equals `plan.door`; the door's outside cell ∈ `d.road`; interior cells all `wood-planks` codes; plan rect is ≥ 1 from the border; any two plans' rects are ≥ 1 apart (margin).
  - houses count ≤ 2; no site stamp footprint intersects a house rect or `d.road`.
  - night: a light at each house centre; day: no light from `placeVillage`; night `brazier` count 2–6.
  - snow village works too (seeds 1–10).
  - full `generateOpenMap({biome:'meadow', site:'village', road:true})` seeds 1–30 on 30×30 → `sceneComponents(...)` has exactly 1 component (doors reachable, interiors included); every door edge has both neighbour cells with a floor code and not in `stampCells` blocked.
  - Review-focus: 4×4, 60×4, 4×60 village (meadow, road): no throw, scene valid, `sceneComponents` length 1; 60×60 `dense` village + water: < 1500 ms, `stamps ≤ 2000`, `lights ≤ 64`; same seed ⇒ equal scenes.
- [ ] **Step 2:** run — FAIL.
- [ ] **Step 3: Implement** `house.ts`, `village.ts`, `HOUSE_LAMP`, extend `sitePass`. Extend `scripts/map-gen-preview.ts`: flags `camp`/`village` set `site`; print walls as `#`, doors as `+` (from `scene.walls`/`scene.openings` edge keys: mark the cell on the `x:y:e`/`x:y:s` edge by drawing `#`/`+` into the cell's right/bottom neighbour only if it is a plain `.` — it is a debug aid, keep it ≤ 15 lines).
- [ ] **Step 4:** run `sites` + `generate` tests; run the preview: `pnpm exec tsx scripts/map-gen-preview.ts meadow 3 30 24 road village dusk` and eyeball (house walls closed, door touching `=` road). eslint.
- [ ] **Step 5: Commit** `feat(map-gen): village site with walled houses, decor and street lights`.

---

### Task 5: End-to-end sweep, remaining minors, docs, review

**Files:** modify `generate/__tests__/generate.test.ts`, `generate/__tests__/helpers.ts`, `docs/architecture/map-modes.md` (line «Генератор відкритої місцевості …»), `docs/STATUS.md`.

- [ ] **Step 1: Strengthen `generate.test.ts`.**
  - `assertValid` uses `sceneComponents` (walls+doors aware) instead of `passableComponents(createDraft, …)`.
  - minor #3 (non-vacuous bounds): every stamp's `footprintOf(s)` keys lie inside `[0,cols)×[0,rows)`; stamp footprints pairwise disjoint (union size = sum of sizes); every wall/opening key passes `edgeOnGrid('square', k)` and both of its cells are in the map; every opening key ∈ `walls`.
  - minor #5: `generateOpenMap(seed 1.5)` equals `seed 1`; `NaN` equals `0`; `-1` equals `4294967295` (toEqual on scenes).
  - site sweep: for `(biome, site)` in `forest/camp, meadow/camp, meadow/village, swamp/camp, snow/camp, snow/village` × `density` (3) × `timeOfDay` (3) × seeds 1–5 on 24×24 (village with `road: true`, plus water on odd seeds): `assertValid` + «a village scene has ≥ 1 wall edge or decor stamp; a camp scene has a `campfire`».
  - hex / invalid combos still throw (`site: 'village'` in forest → `invalid gen params`).
- [ ] **Step 2:** run `pnpm test:run lib/utils/battle/map-art/generate` — all green; fix real defects found by the sweep in the owning module (not by loosening tests). Expect to tune: camp tent count (glade shape/gap), house fit on narrow maps.
- [ ] **Step 3: Gates.** `pnpm exec eslint --fix` on all touched files (`lib/utils/battle/map-art/generate`, `lib/utils/common/rng.ts`, `lib/utils/battle/modes/maze/rng.ts`, `scripts/map-gen-preview.ts`); `pnpm cycles`; `pnpm test:ratchets`; `pnpm test:related <all touched lib files>`; `pnpm exec tsc --noEmit` (the pre-push check).
- [ ] **Step 4: Docs.** `map-modes.md`: update the generator paragraph — pipeline now `terrain → water-road → site → scatter → connectivity → light`; describe `sites/` (camp glade + `placeInZone`/`keepClear`, village houses with walls/door/`wood-planks`, rule «door outside cell on the road, 1-cell border margin»), connectivity walls/doors, `site` is now generated; plans: 3 (UI) remains. `STATUS.md`: update the generator bullet (plan 2 done, minors 1–6 closed, #7 river/road overlap still open) and the «Оновлено» line.
- [ ] **Step 5:** `/simplify` on the branch diff vs `main` (CLAUDE.md end-of-branch rule; 1–2 agents max), then **one** final Opus review subagent of the plan-2 diff (`git diff 85eace8b0..HEAD`) against this plan's Review Focus; fix Critical/Important, record Minors in memory.
- [ ] **Step 6: Commit** `docs(map-gen): sites architecture note and status` (+ any review fix commits). Branch stays unmerged and unpushed; live check is plan 3.

## Out of scope (v1, per spec)

Windows/bars on houses, interior furniture, second floors, house setbacks from the street (door adjacency requires the wall to touch the road), non-square grids, river/road overlap (minor #7), UI/hook/i18n (plan 3).
