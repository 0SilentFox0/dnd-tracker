# Map generator core + 4 biomes — Implementation Plan (plan 1 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a pure, seeded `generateOpenMap(params, dims) → MapArtScene` for forest / meadow / swamp / snow with water, road, density and time of day; connected, within art limits.

**Architecture:** a pipeline of passes mutating one in-memory `GenDraft` (terrain → water-road → scatter → connectivity → light), a biome = a data table. No UI, no API, no DB. Sites (camp/village) and UI are plans 2 and 3.

**Tech Stack:** TypeScript strict, vitest (`unit` project, no `vi.mock`), existing `lib/utils/common/rng`, `lib/constants/map-art/*`, `lib/utils/battle/map-art/*`.

**Spec:** `docs/superpowers/specs/2026-12-12-map-gen-open-terrain-design.md` (read sections «Ядро» and «Reuse»).

## Global Constraints

- Square grid only in v1 (`gridOf(dims) === 'square'`); hex → `validateGenParams` returns issue `gridNotSquare`. (Spec amendment: the spec was silent on hex.)
- Side range `MAP_LIMITS.minSide` (4) … `MAP_LIMITS.battleMaxSide` (60) from `lib/constants/map-limits.ts`.
- Output must satisfy `MAP_ART_LIMITS` (`stamps ≤ 2000`, `lights ≤ 64`) and pass `clipScene` unchanged.
- Fully deterministic: `(params, dims)` → identical scene. No `Math.random`, no `crypto.randomUUID`, no `Date`; ids are `gen-<n>`; seed normalised with `>>> 0`.
- Only existing materials/stamps (`FLOOR_MATERIALS`, `STAMPS`); no new asset constants. Floors never block in the engine; only stamps (`blocks`) and `scene.blocked`/walls do.
- Passability = orthogonal steps (`orthoNeighbors` in `lib/utils/battle/grid/geometry.ts`, what `stepNeighbors` uses on square grids).
- `lib/utils` never imports `lib/server` or `components`; imports via `@/…`; comments English, one line, only for non-obvious «why»; no Cyrillic in code.
- The generator never names a rule system. Tests live in `lib/utils/battle/map-art/generate/__tests__/`.
- Lint per file: `pnpm exec eslint --fix <files>`; tests: `pnpm test:run <file>` (never the full suite; one `pnpm test:related` at the end). Commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- 4×4 map (`MAP_LIMITS.minSide`) with every biome/density: no throw, no infinite loop, scene valid.
- 60×60 `dense` + water + road: stamps ≤ 2000, finishes < 1 s per call, still one connected passable region.
- Non-square maps (60×4, 4×60): road still spans the long side, nothing out of bounds (`clipScene` returns the same object).
- Extreme seeds (0, 2³²−1, negative, float): normalised, deterministic, no `NaN` coordinates.
- Almost no free cells (water + road cover most of a small map): scatter places 0–few stamps and terminates.
- Hex grid / unsupported combination: `validateGenParams` reports it instead of the generator producing garbage.

## File Structure (all new, under `lib/utils/battle/map-art/generate/`)

| File | Responsibility |
|---|---|
| `types.ts` | `GenParams`, enums, `GenIssue`, `GEN_DEFAULTS` |
| `validate.ts` | `validateGenParams(params, dims) → GenIssue[]` |
| `noise.ts` | `makeNoise(seed) → (x, y) => number` smooth value noise in [0,1) |
| `floor-codes.ts` | `floorCodes(family) → number[]` from `FLOOR_MATERIALS` |
| `draft.ts` | `GenDraft`, `createDraft`, `draftToScene` (floor array ↔ chunks) |
| `place.ts` | `makeStamp(def, x, y, ...)`, `footprintKeys(def, x, y)` |
| `biomes.ts` | `BIOMES` table + `BiomeDef` |
| `passes/terrain.ts` `passes/water-road.ts` `passes/scatter.ts` `passes/connectivity.ts` `passes/light.ts` | one pass each, `(d, p, b, rnd) => void` (mutate the draft) |
| `generate.ts` | `generateOpenMap` orchestration |
| `index.ts` | barrel; also re-exported from `lib/utils/battle/map-art/index.ts` |

Pass signature (all passes): `type Pass = (d: GenDraft, p: GenParams, b: BiomeDef, rnd: Rng) => void`.

---

### Task 1: Types, validation, noise, floor codes

**Files:** Create `types.ts`, `validate.ts`, `noise.ts`, `floor-codes.ts`; Test `__tests__/validate.test.ts`, `__tests__/noise.test.ts`, `__tests__/floor-codes.test.ts`.

**Interfaces — Produces:**
```ts
export type GenBiome = 'forest' | 'meadow' | 'swamp' | 'snow';
export type GenSite = 'none' | 'camp' | 'village';
export type GenDensity = 'sparse' | 'normal' | 'dense';
export type GenTimeOfDay = 'day' | 'dusk' | 'night';
export interface GenParams { biome: GenBiome; site: GenSite; seed: number; density: GenDensity; water: boolean; road: boolean; timeOfDay: GenTimeOfDay }
export type GenIssueCode = 'gridNotSquare' | 'sizeOutOfRange' | 'villageNeedsRoad' | 'siteNotAllowed';
export interface GenIssue { code: GenIssueCode }
export const GEN_DEFAULTS: GenParams; // forest, none, seed 1, normal, water false, road false, day
export function validateGenParams(p: GenParams, dims: MapDims): GenIssue[];
export function makeNoise(seed: number): (x: number, y: number) => number; // [0,1), smooth, 2 octaves
export function floorCodes(family: string): number[]; // keys equal to `family` or `family-<digit>` in FLOOR_MATERIALS, sorted by code
```
`siteNotAllowed` is checked against `BIOMES[biome].sites` (Task 3); until then `validate.ts` imports it lazily from `./biomes` — so write the siteNotAllowed test in Task 3, here cover the other three codes.

- [ ] **Step 1: failing tests.** `validate`: default params on `{cols:20,rows:20,gridType:'square'}` → `[]`; `gridType:'hex'` → `gridNotSquare`; `cols:3` and `rows:61` → `sizeOutOfRange`; `site:'village', road:false` → `villageNeedsRoad`. `noise`: same seed → same values at 50 sampled points; different seed → at least one differs; all values in `[0,1)`; neighbouring cells differ by < 0.35 (smoothness). `floor-codes`: `floorCodes('grass')` non-empty and every code satisfies `isFloorCode`; `floorCodes('grass')` includes the legacy key `grass` and `grass-2`; `floorCodes('nope')` is `[]`; `floorCodes('stone')` does not contain `stone-wall-fill` (family match is exact `key` or `key-<digits>`).
- [ ] **Step 2:** run the three files, expect FAIL (modules missing).
- [ ] **Step 3: implement.** Noise: integer lattice hash `h(ix,iy,seed)` via `Math.imul` mixing → `[0,1)`, bilinear with smoothstep, octave 1 at scale 8 cells weight 0.7 + octave 2 at scale 4 weight 0.3 (`makeNoise` returns `(x,y)` in cells). `seed` normalised `seed >>> 0` (also for negative/float). `floorCodes`: `FLOOR_MATERIALS.filter(m => m.key === family || new RegExp(`^${family}-\\d+$`).test(m.key)).map(m => m.code).sort((a,b)=>a-b)` (escape nothing: families are `[a-z-]` literals, document that). `validateGenParams` order: grid, size, village-needs-road, site-not-allowed.
- [ ] **Step 4:** run, expect PASS; `pnpm exec eslint --fix` the new files.
- [ ] **Step 5: commit** `feat(map-gen): params, validation, noise, floor codes`.

---

### Task 2: Draft and scene encoding

**Files:** Create `draft.ts`, `place.ts`; Test `__tests__/draft.test.ts`, `__tests__/place.test.ts`.

**Interfaces — Consumes:** `CHUNK_SIDE`, `CHUNK_CELLS`, `chunkKey` (`@/lib/utils/battle/map-storage/chunk-key`), `encodeFloors`/`decodeFloors` (`../floors`), `emptyScene`, `MapDims` (`../scene`), `cellKey` (`@/lib/utils/battle/grid/geometry`), `UNIT` (`@/lib/utils/battle/grid/layout`), `stampCells` (`../stamp-cells`).
**Produces:**
```ts
export interface GenDraft {
    cols: number; rows: number;
    floor: Uint16Array;              // cols*rows, index y*cols+x, 0 = unset
    stamps: MapArtStamp[];
    lights: MapArtLight[];
    keepClear: Set<string>;          // cell keys scatter must not use (road, water, later sites)
}
export function createDraft(dims: { cols: number; rows: number }): GenDraft;
export const cellAt = (d: GenDraft, x: number, y: number): number => y * d.cols + x;
export function draftToScene(d: GenDraft, ambient: MapArtScene['ambient']): MapArtScene;
// place.ts
export function footprintKeys(def: StampDef, x: number, y: number): string[]; // cells x..x+cols-1 × y..y+rows-1 (top-left origin)
export function makeStamp(def: StampDef, x: number, y: number, o: { id: string; rot: 0 | 90 | 180 | 270; flip: boolean }): MapArtStamp;
// center = ((x + def.cols/2) * UNIT, (y + def.rows/2) * UNIT), scale 1, z 0 (z is assigned in generate.ts)
```

- [ ] **Step 1: failing tests.** `draft`: fill a 20×20 draft with code 7 → `draftToScene` floors decode (`decodeFloors`) to 7 at every in-map cell and 0 outside (map 20 wide spans chunks 0 and 1; cells x≥20 are 0); the scene validates through `clipScene(scene, dims) === scene`; empty draft → `floors` `{}`. `place`: for each def in `STAMPS` with `blocks` and `cols===blocks.w && rows===blocks.h` and square-aligned, `stampCells([makeStamp(def,3,4,…)], dims).blocked` equals `new Set(footprintKeys(def,3,4))` (this is the consistency contract between generator occupancy and engine truth); rot 90 on a square def keeps the same set.
- [ ] **Step 2:** run, expect FAIL.
- [ ] **Step 3: implement.** Floor → chunks: for every cell with code ≠ 0 write into `chunks[chunkKey(cx,cy)] ??= new Uint16Array(CHUNK_CELLS)` at index `(y % CHUNK_SIDE) * CHUNK_SIDE + (x % CHUNK_SIDE)`; return `{...emptyScene(), floors: encodeFloors(chunks), stamps: d.stamps, lights: d.lights, ambient}`.
- [ ] **Step 4:** run, expect PASS; eslint.
- [ ] **Step 5: commit** `feat(map-gen): draft and scene encoding`.

---

### Task 3: Biome table

**Files:** Create `biomes.ts`; Test `__tests__/biomes.test.ts`; extend `__tests__/validate.test.ts` (siteNotAllowed).

**Interfaces — Produces:**
```ts
export interface BiomePoolEntry { stamp: string; weight: number }
export interface BiomeDef {
    ground: readonly { family: string; weight: number }[];   // terrain patches
    water: { deep: string; shallow: string };                 // families
    roadFamily: string;
    pool: readonly BiomePoolEntry[];                          // scatter pool
    baseCover: number;                                        // fraction of free cells filled at density 'normal'
    densityFactor: Record<GenDensity, number>;                // multiplies baseCover
    ambientTint: Partial<Record<GenTimeOfDay, string>>;       // AMBIENT_TINTS ids; absent = default for time of day
    sites: readonly GenSite[];                                // 'none' always implicit
}
export const BIOMES: Record<GenBiome, BiomeDef>;
```
Values (starting point, tuned in Task 9 with the ASCII preview):

| biome | ground (family:weight) | pool (stamp:weight) | baseCover | water deep/shallow | road | sites |
|---|---|---|---|---|---|---|
| forest | forest-floor:5, grass:3, dirt:1 | tree-oak:5, tree-pine:4, bush:3, boulder:1, rock-small:1 | 0.22 | water-deep / water-shallow | dirt-path | camp |
| meadow | grass:5, tall-grass:3, dirt:1 | bush:3, rock-small:2, boulder:1, tree-oak:1 | 0.07 | water-deep / water-shallow | dirt-path | camp, village |
| swamp | swamp:4, mud:3, grass:1 | tree-oak:3, bush:3, rock-small:1 | 0.12 | water-deep / water-shallow | dirt-path | camp |
| snow | snow:5, gravel:1, ice:1 | tree-pine:4, boulder:2, rock-small:2 | 0.10 | water-deep / ice | gravel | camp, village |

`densityFactor`: sparse 0.5, normal 1, dense 1.7 (all biomes). `ambientTint`: `swamp: { dusk: 'swamp', night: 'swamp' }`, others `{}`.

- [ ] **Step 1: failing tests.** Every `ground.family`, `water.deep`, `water.shallow`, `roadFamily` has `floorCodes(...).length > 0`; every `pool.stamp` satisfies `stampDef(id)` and is square (`cols === rows`) so any 90° rotation keeps its footprint; every `ambientTint` value is an id in `AMBIENT_TINTS`; weights positive; `validateGenParams({...GEN_DEFAULTS, biome:'forest', site:'village', road:true}, dims)` → `siteNotAllowed`; `meadow` + village + road → `[]`.
- [ ] **Step 2:** run, expect FAIL. **Step 3:** implement table; wire `siteNotAllowed` in `validate.ts`. **Step 4:** PASS + eslint. **Step 5: commit** `feat(map-gen): biome tables`.

---

### Task 4: Terrain pass

**Files:** Create `passes/terrain.ts`; Test `__tests__/terrain.test.ts`.

**Interfaces:** `export const terrainPass: Pass`.

Decisions (non-obvious): two noise fields from the same rng (`makeNoise(seedFrom(rnd))` ×2). Field A (scale 8 cells) picks the **family** by cumulating `ground` weights over `[0,1)`. Field B (low frequency) picks the **variant** among `floorCodes(family)` — per-patch, not per-cell, so patches stay coherent instead of salt-and-pepper (`variants[Math.floor(B * variants.length)]`).

- [ ] **Step 1: failing tests.** After `terrainPass` on a 30×30 draft: no cell is 0; every code belongs to a family of `BIOMES.forest.ground`; deterministic for a fixed seed; with `ground` replaced by a single family (use a test-local `BiomeDef` copy) all cells use only that family's codes; the share of the heaviest family over 20 seeds averages within ±0.15 of its weight share (loose, guards the cumulative-weight logic).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS + eslint. **Step 5: commit** `feat(map-gen): terrain pass`.

---

### Task 5: Water and road pass

**Files:** Create `passes/water-road.ts`; Test `__tests__/water-road.test.ts`.

**Interfaces:** `export const waterRoadPass: Pass` (no-op for `p.water`/`p.road` false). Adds cells to `d.keepClear`.

Decisions:
- **Water** (`p.water`): `rnd() < 0.5` → *lake*: ellipse centre uniformly in the inner 60 % of the map, radii 15–30 % of each side, edge perturbed by noise (`dist + (n - 0.5) * 0.35 < 1`); else *river*: starts at a random point of a random edge, walks to the opposite edge with a per-step lateral drift in `{-1,0,0,+1}`, width 2–3 cells. Cells at distance ≤ 1 from the water body boundary get `water.shallow`, the interior `water.deep` (lake) / the river centre line `water.deep` with ±1 shallow. All water cells go to `keepClear`.
- **Road** (`p.road`): from a random point on one of the two long-side ends to the opposite end (cols ≥ rows → left→right, else top→bottom), per-step drift like the river but biased back towards the straight line, width 2, `roadFamily` via the first code of `floorCodes(roadFamily)`. Road is drawn **after** water and overrides it; a road cell that was `water.deep` becomes `water.shallow` (a ford) — never deep under the road. Road cells go to `keepClear`.
- Everything clamped to the map; no `NaN`.

- [ ] **Step 1: failing tests.** 30×30 forest: `water:false, road:false` → draft untouched, `keepClear` empty; `water:true` → some deep and some shallow codes present, all water cells in `keepClear`; `road:true` → there is a 4-connected path of road cells from the left edge to the right edge (BFS inside the test); no road cell carries a deep-water code; 60×4 map → road path spans columns 0…59 and every touched cell is in bounds; 4×4 map with water+road does not throw; same seed twice → identical `floor`/`keepClear`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS + eslint. **Step 5: commit** `feat(map-gen): water and road pass`.

---

### Task 6: Scatter pass

**Files:** Create `passes/scatter.ts`; Test `__tests__/scatter.test.ts`.

**Interfaces:** `export const scatterPass: Pass`. Consumes `makeStamp`, `footprintKeys`, `stampDef`, `makeNoise`, `MAP_ART_LIMITS.stamps`.

Algorithm:
1. `free` = in-bounds cells not in `keepClear`; `target = round(free.size * b.baseCover * b.densityFactor[p.density])`, capped at `MAP_ART_LIMITS.stamps`.
2. `clump = makeNoise(seedFrom(rnd))`. Attempts loop (max `target * 12`, then stop — this bound is what guarantees termination when almost no cells are free): pick a random cell `(x,y)`; accept with probability `clump(x,y) ** 1.5` (clumps = natural groves); choose a pool entry by weight; `keys = footprintKeys(def,x,y)`; reject if any key is out of bounds, in `keepClear`, or already `occupied`; otherwise add stamp (`id: gen-${n}`, `rot` = random of 0/90/180/270, `flip` = `rnd() < 0.5`), add `keys` to `occupied`.
3. Stop when `stamps.length >= target`.

- [ ] **Step 1: failing tests.** No two stamps share a footprint cell; no stamp footprint touches `keepClear` or leaves the map; stamp count ≤ target and ≤ 2000; `dense` yields more stamps than `sparse` on the same seed (average over 10 seeds); a draft with all cells in `keepClear` → 0 stamps and the pass returns (no hang); same seed → identical stamps (ids `gen-0…`); every stamp asset is in the biome pool; **consistency:** `stampCells(d.stamps, dims).blocked` equals the union of the generator's own footprints.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS + eslint. **Step 5: commit** `feat(map-gen): scatter pass`.

---

### Task 7: Connectivity pass

**Files:** Create `passes/connectivity.ts`; Test `__tests__/connectivity.test.ts`.

**Interfaces:** `export const connectivityPass: Pass`; `export function passableComponents(d: GenDraft, blocked: ReadonlySet<string>): string[][]` (exported for tests and plan 2).

Why non-trivial: trees/boulders can wall off pockets. Truth for «blocked» is the engine's own `stampCells(d.stamps, dims).blocked` (floors never block). Algorithm (full code in the task, ~50 lines):

```ts
export function connectivityPass(d, _p, _b, _rnd) {
    const dims = { cols: d.cols, rows: d.rows, gridType: 'square' as const };
    for (let round = 0; round < 24; round++) {
        const perStamp = d.stamps.map((s) => stampCells([s], dims).blocked);
        const blocked = new Set(perStamp.flatMap((set) => [...set]));
        const comps = passableComponents(d, blocked);
        if (comps.length <= 1) return;
        const owner = new Map<string, number>();      // passable cell -> component index
        comps.forEach((c, i) => c.forEach((k) => owner.set(k, i)));
        const main = comps.reduce((m, c, i) => (c.length > comps[m].length ? i : m), 0);
        const drop = new Set<number>();
        // tier 1: a stamp whose blocked cells touch >= 2 different components separates them
        perStamp.forEach((cells, si) => {
            const touched = new Set<number>();
            for (const k of cells) for (const n of orthoKeys(k, d)) { const o = owner.get(n); if (o !== undefined) touched.add(o); }
            if (touched.size >= 2) drop.add(si);
        });
        // tier 2 (nothing separates directly, e.g. a 2-thick wall): drop every stamp touching a non-main component
        if (drop.size === 0) perStamp.forEach((cells, si) => { for (const k of cells) for (const n of orthoKeys(k, d)) { const o = owner.get(n); if (o !== undefined && o !== main) { drop.add(si); return; } } });
        d.stamps = d.stamps.filter((_, si) => !drop.has(si));
    }
    d.stamps = [];   // guaranteed fallback: with no stamps the map is one region
}
```
(`orthoKeys(k, d)` = in-bounds orthogonal neighbour keys of cell key `k`; `passableComponents` = BFS over in-bounds cells not in `blocked`, orthogonal steps, returns components as key arrays.) Tier 2 always makes progress because a non-main component has at least one blocked neighbour or touches the map edge only — if neither (a component bounded only by the map edge) it would be the whole map, i.e. not a separate component.

- [ ] **Step 1: failing tests.** Hand-built 10×10 draft: ring of 1×1 `boulder` stamps around cell (5,5) → after the pass `passableComponents` has length 1 and the ring lost at least one stamp; a stamp that does not separate anything is **kept** (count unchanged on an already-connected draft); a 2-thick ring (tier 2) still ends connected; empty draft → untouched; property test: for each biome × density × 25 seeds on 24×24 after terrain+water-road+scatter+connectivity → exactly one passable component; the pass never *adds* stamps (`after ⊆ before` by id); dense forest keeps ≥ 40 % of the scattered stamps on average over 25 seeds (guards «removes everything»).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS + eslint. **Step 5: commit** `feat(map-gen): connectivity pass`.

---

### Task 8: Light pass

**Files:** Create `passes/light.ts`; Test `__tests__/light.test.ts`.

**Interfaces:** `export const lightPass: Pass`; `export function ambientFor(p: GenParams, b: BiomeDef): MapArtScene['ambient']`; `export const STAMP_LAMPS: Record<string, { radius: number; color: string; intensity: number; always: boolean }>`.

Decisions: thresholds come from `ART_AMBIENT_THRESHOLDS` in `lib/utils/battle/map-art/dynamic-light.ts` (`darkness > 0.66` → darkness, `> 0.15` → dim) — use darkness `day 0`, `dusk 0.4`, `night 0.75` so the three values land on none / dim / darkness. Tint = `AMBIENT_TINTS` colour for id `b.ambientTint[timeOfDay] ?? (dusk ? 'dusk' : night ? 'night' : 'none')`. Lamps: `STAMP_LAMPS = { campfire: { radius: unitOf(5), color: '#ff6a3d', intensity: 0.9, always: true }, brazier: {...always: false} }` (plan 2 adds sites that place these stamps; in plan 1 the table is exercised by a synthetic draft). A lamp is added for each stamp whose id is in the table when `always || timeOfDay !== 'day'`, at the stamp centre, id `gen-light-${n}`, capped at `MAP_ART_LIMITS.lights`.

- [ ] **Step 1: failing tests.** `ambientFor` day → `{tint:'#000000', darkness:0}`; night forest → darkness `0.75` and the night tint; swamp dusk uses the swamp tint; `ART_AMBIENT_THRESHOLDS` classification of the three darkness values is none/dim/darkness (import the existing classifier `ambientLevelOf`); synthetic draft with a `campfire` stamp → exactly 1 lamp at its centre at day; a `brazier` → lamp at dusk, none at day; 100 campfires → lights capped at 64.
- [ ] **Step 2:** FAIL. **Step 3:** implement (the pass fills `d.lights`; `generate.ts` calls `ambientFor` separately). **Step 4:** PASS + eslint. **Step 5: commit** `feat(map-gen): light pass and ambient`.

---

### Task 9: `generateOpenMap`, barrel, property tests, preview script

**Files:** Create `generate.ts`, `index.ts`, `scripts/map-gen-preview.ts`; Modify `lib/utils/battle/map-art/index.ts` (add `export * from './generate';`); Test `__tests__/generate.test.ts`.

**Interfaces — Produces:** `export function generateOpenMap(params: GenParams, dims: MapDims): MapArtScene`.

Steps inside: `rnd = mulberry32(params.seed >>> 0)`; `d = createDraft(dims)`; run passes in order terrain → waterRoad → scatter → connectivity → light; assign `z` after connectivity (sort stamps by `y` then `x`, `z = index + 1`); `draftToScene(d, ambientFor(...))`; return `clipScene(scene, dims)`. Throws `Error('invalid gen params')` if `validateGenParams` is non-empty (callers validate first; the throw guards programmer error). `site` is ignored in plan 1 (documented in a one-line comment).

`scripts/map-gen-preview.ts` (tsx): args `biome seed cols rows [water] [road] [density] [time]` → prints an ASCII map (`.` free, `T` tree stamps, `#` other blocking stamp, `~` water, `=` road, `*` light) and counts; used to tune the Task 3 weights by eye. Not shipped to the app.

- [ ] **Step 1: failing tests.** Determinism: same `(params,dims)` → `toEqual` scenes (all biomes); different seeds → different `floors` or `stamps`; sweep biome(4) × density(3) × water/road(4) × 10 seeds on 24×24: `clipScene(scene,dims) === scene`, `stamps ≤ 2000`, `lights ≤ 64`, one passable component (via `deriveMechanics` blocked → `passableComponents`), every stamp asset exists (`isStampId`), every floor code satisfies `isFloorCode`, `JSON.stringify(scene).length < MAP_ART_LIMITS.bodyBytes`; z values unique; seeds `0`, `4294967295`, `-1`, `1.5` produce valid scenes without `NaN` (`JSON.stringify` has no `null` coordinates; check `Number.isFinite` on all stamp x/y); 4×4 and 60×4 and 4×60 maps valid; 60×60 dense+water+road finishes in < 1000 ms (`performance.now()` around one call) and keeps ≤ 2000 stamps; invalid params throw.
- [ ] **Step 2:** FAIL. **Step 3:** implement `generate.ts`, `index.ts`, barrel line, preview script. **Step 4:** PASS; run the preview for each biome with `water road dense night` at 40×30 and adjust `biomes.ts` weights/`baseCover` if the picture is clearly wrong (forest too empty, meadow too dense, road absent…) — keep the Task 3 tests green. **Step 5:** `pnpm exec eslint --fix` over `lib/utils/battle/map-art/generate scripts/map-gen-preview.ts`, `pnpm cycles`, `pnpm test:related lib/utils/battle/map-art/generate/generate.ts lib/utils/battle/map-art/index.ts`. **Step 6: commit** `feat(map-gen): generateOpenMap orchestration`.

---

### Task 10: Docs

**Files:** Modify `docs/architecture/map-modes.md` (the «Режим Арт» section, near the `MapArtScene` paragraph), `docs/STATUS.md`.

- [ ] **Step 1:** add a short paragraph (Ukrainian, matching the doc): генератор відкритої місцевості, `lib/utils/battle/map-art/generate/`, контракт `generateOpenMap`, конвеєр проходів, біом = таблиця, детермінізм, лише квадратна сітка, плани 2–3 ще попереду.
- [ ] **Step 2:** `docs/STATUS.md`: line under map-look-light stage B: plan 1 done (core + 4 biomes), plans 2 (sites), 3 (UI) next; spec path.
- [ ] **Step 3: commit** `docs(map-gen): architecture note and status for generator core`.

---

## Self-Review

- **Spec coverage (plan 1 scope):** contract and determinism → T1/T9; passes 1,2,4,5,6 → T4–T8 (pass «site» is plan 2); biome table → T3; limits via `clipScene`/`MAP_ART_LIMITS` → T6/T9; connectivity → T7; ambient and lamps → T8; docs → T10. Not here by design: `site` (plan 2), hook/panel/entries/i18n/whats-new (plan 3).
- **Placeholder scan:** table values are explicit starting points with a tuning step (T9) and tests that bound them; no TBD.
- **Type consistency:** `Pass`, `GenDraft` (`cols/rows/floor/stamps/lights/keepClear`), `BiomeDef` fields, `floorCodes`, `makeStamp/footprintKeys`, `passableComponents`, `ambientFor`, `STAMP_LAMPS` are used with the same names across tasks.
- **Open for plan 2:** connectivity must also treat `walls`/`openings` (doors passable) once sites add them — `passableComponents` takes `blocked` as a parameter so plan 2 can extend it without touching the callers.
