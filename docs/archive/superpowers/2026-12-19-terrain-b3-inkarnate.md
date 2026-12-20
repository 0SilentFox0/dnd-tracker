# Terrain B3 — вигляд світу «Inkarnate: килими штампів»: план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development (Sonnet-виконавці; браузерні цикли — один агент із власним циклом «правка → білд → браузер»). Steps use `- [ ]`.

**Goal:** мальований вигляд світу наближається до `ref-inkarnate-arturia.webp`: ліс і гори — щільні килими штампів у painter's order, олива-хакі ґрунт, білий сніг, дюни в пустелі, тонкий пляж, піна й контурні лінії біля берега, генератор ставить кластери поселень.

**Spec:** `docs/archive/superpowers/2026-12-19-terrain-look-inkarnate-design.md` (питання власнику — вгорі). База: B2 (`2026-12-18-terrain-atlas-look-design.md`, план `2026-12-18-terrain-rework-b2-atlas.md`), ledger `.superpowers/sdd/2026-12-18-terrain-rework-b2-atlas/` (продовжувати `progress.md`), `docs/architecture/terrain.md`.

**Порядок:** 1 → 2 → 3 → 4 → 5 → 6 → **7 (браузер 1)** → 8 → **9 (браузер 2)** → 10. Пакетування (правило економії): 2+3 одна диспатч-задача, 5+6 одна.

## Global Constraints

- Правила `common-rules.md` з ledger-теки B2 діють повністю (чужі незакомічені файли stampgen-сесії: `lib/constants/terrain/stamps*.ts`, `public/assets/terrain/stamps/*`, `scripts/terrain/*` (крім нової теки `scripts/terrain/look/`), `components/world/*`, `world-atlas.css`; ключі в `messages/*/terrain.json` — лише через staged-blob).
- Числа — лише в `lib/constants/terrain/atlas.ts` (`atlasDefines()`); палітра світла; **`PAL_SEA_*` і `ATLAS_SEA_GRADE` = 772eead98**, доки власник не відповів «так» на питання 1 спеки; `DEFAULT_LIFT = 0`.
- «Схема» (`stampLook: 'schematic'`), бій, локація — без змін (їхні тести зелені без правок). Килим — для `painted` в обох стилях.
- Нові категорії каталогу — лише через `has(catalog, cat)`; тести — на фікстурному каталозі (не імпортувати `STAMP_DATA` у нових тестах).
- Файли ≤ 500 рядків; `@/` імпорти; коментарі англійською, лише «чому».
- Тести: лише свої файли (`pnpm test:run <files>`), один процес; генераторні тести — окремо (під навантаженням падають на тайм-ауті). Повний `pnpm test:run` — раз у кінці епіка (після плану C).
- Білд/сервер/браузер — лише в задачах 7 і 9 (≤ 3 білди кожна). Сервер :3000 може бути зайнятий іншим агентом — контролер узгоджує.
- Тестова карта — «Test world D (Arturia)» `cmxtki7or0003eywci68rrum8` (Save дозволено, це тестова мапа). На «Асхан» — лише генерація + **Cancel**.
- Нічого не пушити; коміти в `feat/terrain-painter`, трейлер `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Рішення (зафіксовані)

1. Крони-регіон B2 прибирається повністю (не пресет).
2. Розмір килима / `√worldScale`; ліміт 30 000 автоштампів з адаптивною клітинкою.
3. Розчистка навколо символів — у `buildStampBatch`, не в розсипі (розсип не перераховується на зміну штампів).
4. Поселення генератора — звичайні `scene.stamps`, без підписів.
5. Рельєф лишається тихим; пляж — за `dpx`, не за висотою.

## Review Focus

1. Старі збережені світи (`painted`) відкриваються з килимом без падінь; `schematic` — той самий список автоштампів, що до B3 (тест-снапшот кількості й перших 20 елементів).
2. Порожня маска / суцільний ліс 1024² / ×4 світ — без NaN, ліміт тримається, розсип детермінований (той самий seed → той самий масив).
3. Пакування атласу: зменшені записи малюються в натуральному розмірі; ручний штамп тієї ж категорії — повна роздільність.
4. Палітра моря незмінна (тест).

---

### Task 1: Інструмент порівняння вигляду

**Files:** Create `scripts/terrain/look/compare.py` (+ `scripts/terrain/look/README.md` ≤ 15 рядків), основа — `.superpowers/sdd/2026-12-18-terrain-rework-b2-atlas/tools/comp.py`; базова запечена D до B3 — `tools/art_baked.webp`.

```
python3 -I scripts/terrain/look/compare.py --ref <ref> --ours <baked.webp> --crop 56,911 --out <dir> --tag B3-<n>
  → stdout JSON {land:{V,S,Vstd,RB,Vp10,Vp90,land_frac}, regions:{forest,snow,desert,sea,faewood}:{V,S,RB}, beach:{ref_px,ours_px}}
  → <dir>/<tag>-compare.jpg (ref | ours), <dir>/<tag>-crops.jpg (4 регіони ×3, ref над ours)
```
- Регіони — прямокутники в координатах еталона 1080×810: forest (420,220,520,300), snow (230,200,330,300), desert (680,180,780,260), sea (20,450,120,550), faewood (350,600,450,650).
- Ширина пляжу: маска «пляж» (H 30–55°, S .25–.65, V > .55) ∩ 2-px сусідство моря; ширина = площа пляжу / довжина межі суша-море (пікселі межі).
- [ ] Тест: `compare.py --ref X --ours X` → усі дельти 0; на `tools/art_baked.webp` — числа збігаються з таблицею `recreate-report.md` (±.005). Без pytest — `python3 -I scripts/terrain/look/compare.py --self-test`.
- [ ] Commit `chore(terrain): look compare script for the Inkarnate loop`.

### Task 2: Ядро килима (чиста функція)

**Files:** Create `lib/utils/terrain/world/carpet.ts`; Modify `lib/constants/terrain/atlas.ts` (`ATLAS_CARPET`); Test `lib/utils/terrain/world/__tests__/carpet.test.ts`.

```ts
export interface CarpetLayer {
    field: Float32Array;            // blurred density in [0,1], mask resolution
    w: number; h: number;           // mask size
    cell: { x: number; y: number }; // scene px, already / sqrt(worldScale)
    lo: number; hi: number;         // acceptance ramp (core = 1 above hi)
    size: { edge: number; core: number; jitter: number };
    clusterK: number;               // 0 = no edge clumping
    salt: number;                   // per-layer seed salt
}
export interface CarpetPoint { x: number; y: number; s: number; f: 0 | 1; d: number; roll: number }
export function carpetScatter(layer: CarpetLayer, scene: { w: number; h: number }, seed: number): CarpetPoint[];
export function carpetBudget(layers: CarpetLayer[], scene: { w: number; h: number }, max: number): number; // cell multiplier >= 1
export const ATLAS_CARPET = { overlapX: .55, overlapY: .3, jitter: .35, forest: { lo: .35, hi: .6 }, mount: { lo: .3, hi: .55 },
  treeSize: { edge: .8, core: 1, jitter: .15 }, mountSize: { edge: .75, core: 1.05, jitter: .2 }, clusterK: .6, clusterCells: 3,
  maxStamps: 30000, scale: .65 } as const; // scale: tree ≈1 % of the long side like the ref
```
- Гекс-сітка: рядок `gy` зсунутий на `.5·cell.x` при непарному `gy`; RNG — `mulberry32(hash(gx, gy, salt, seed))` (як у `scat`). Кластер — value-noise на решітці `clusterCells` клітинок з того ж хешу, діє лише при `d < hi`.
- [ ] Failing tests: (a) поле 1 на 200×200 клітинок → немає порожньої клітинки 2×2 у середині (дірок нема), кількість ≈ площа/(cx·cy) ±10 %; (b) поле 0 → `[]`; (c) детермінізм — однаковий seed → `toEqual`, інший seed → інший; (d) розмір у ядрі > на краю (середні); (e) `clusterK = 0` vs `.6` на смузі краю: дисперсія кількості по блоках 4×4 зростає; (f) `carpetBudget` повертає 1 під лімітом і `√(n/max)` (±5 %) над ним; (g) поле 1×N / NaN-вільне.
- [ ] FAIL → implement → PASS; eslint; commit `feat(terrain): carpet scatter core for the Inkarnate look`.

### Task 3: Набори штампів за біомом

**Files:** Create `lib/utils/terrain/world/carpet-sets.ts`; Modify `lib/utils/terrain/world/painted-pick.ts` (перейменування M6: `WM_CATEGORIES` → `WM_NATURE_CATEGORIES`, оновити імпорт у `lib/utils/canvas/terrain/assets.ts`; прибрати коментарі-повтори M13 у цьому файлі); Test `__tests__/carpet-sets.test.ts`.

```ts
export type CarpetKind = 'forest' | 'mount' | 'hills' | 'snow' | 'desert' | 'badlands' | 'grass' | 'crystal';
export interface CarpetCtx { kind: CarpetKind; roll: number; snow: number; desert: number; weights: BiomeSample['weights'] }
export const CARPET_SETS: Record<CarpetKind, { density: number; pick: (c: CarpetCtx) => Array<[string, number]> }>;
export function pickCarpetCategory(ctx: CarpetCtx, catalog: Catalog): string | null; // weighted by roll; missing → fallback chain → WM twin → null
export const CARPET_CATEGORIES: readonly string[]; // everything the table can return (for loadTerrainAssets)
```
- Таблиця — як у спеці, розділ 2 (щільності й ваги в `ATLAS_CARPET.sets`, а не в коді). Сніг у горах → `mountain-snow` за маскою `snow > SNOW_LEVEL` (не за висотою).
- [ ] Failing tests на фікстурі: сніг+ліс → `pine-snow`, без `pine-snow` → `pine`; джунглі без `jungle-tree` → `palm`, без обох → `tree`; пустеля → `dune`/`rock`/`cactus` за `roll`, порожній каталог → `null`; `wm-tree-broadleaf` у каталозі → використовується замість `tree`; `tree-top`/`bush-top` ніколи не повертаються.
- [ ] Commit `feat(terrain): biome stamp sets for carpets`.

### Task 4: Розсип килимів у `scatterAutoStamps`

**Files:** Modify `lib/utils/terrain/world/auto-stamps.ts` (гілка `painted`: шари forest / mount / hills-fringe / фон біомів через `carpetScatter` + `pickCarpetCategory`; видалити `ridges()`, `hills()`, перевірку `FOREST_EDGE`; `AutoStamp.f?: 0|1`), `lib/utils/canvas/terrain/world/auto-entries.ts` (розмір `/√worldScale` для килима, `f`), `lib/utils/canvas/terrain/renderer.ts` (≤ 4 рядки: `performance.mark/measure('terrain:scatter')` навколо розсипу в `settle`), `lib/utils/canvas/terrain/assets.ts` (вантажити `CARPET_CATEGORIES`); прибрати `ridgePeaks` з `relief.ts`, якщо споживачів не лишилось. Test `__tests__/auto-stamps.test.ts`, `auto-entries.test.ts`.
- Шари: ліс = розмита `forest`; гори = розмита `mount`; край гір = `hills ∨ (mount ∈ (.15,.35))` → `hill`; фон = розмиті біоми з `createBiomeSampler`, мінус ліс/гори (`max(0, biome − forest − mount)`), щільність із `CARPET_SETS`. Кандидат на суші лише при `land ≥ .64` (як зараз). Бюджет: `carpetBudget` над усіма шарами до розсипу.
- [ ] Failing tests: (a) `schematic` — результат ідентичний до B3 (знімок кількості й перших 20 елементів, записаний **до** зміни); (b) painted, суцільний ліс 512² → ≥ 90 % клітинок 3×3 ядра мають дерево, відсортовано за `y`; (c) гори-смуга → усі категорії `mountain*`, `hill` лише в смузі краю; (d) сніг без лісу → лише `pine-snow`, щільність < 40 % лісової; (e) ×4 світ, суцільна суша-ліс → ≤ `maxStamps`; (f) розмір автоштампу на ×4 = на ×1 / 2 (√4).
- [ ] Commit `feat(terrain): forest, mountain and biome carpets in the painted look`.

### Task 5: Пакет штампів — розчистка, мініфікація, морські символи

**Files:** Modify `lib/utils/canvas/terrain/stamp-batch.ts` (`clearAroundSymbols`, пакування auto-only записів ≤ 160 px з натуральним `w/h` у записі, відступ 8, `f` для авто), `lib/utils/canvas/terrain/renderer.ts` (`uploadImage(gl, atlasTex, …, { premultiply: true, mipmap: true })`, `createTexture({ mipmap: true })`, `TEXTURE_MAX_LEVEL 3` — ≤ 4 рядки), тон ручних штампів: `STAMP_LAND_TINT` лише якщо категорія не в `SEA_STAMP_CATEGORIES`. Test `__tests__/stamp-batch.test.ts`.

```ts
export function clearAroundSymbols(auto: AutoStampEntry[], stamps: TerrainStamp[], style: TerrainStyle, k = ATLAS_CARPET.clearK): AutoStampEntry[]; // clearK ≈ 1.1; grid hash, O(n)
```
- Неочевидне: `AtlasEntry` отримує `nw/nh` (натуральний розмір) окремо від прямокутника в атласі; `stampDrawSize` читає `nw/nh`. Ручний штамп і автоштамп однієї категорії → запис повного розміру (один на ім'я).
- [ ] Failing tests: дерево з основою в footprint замку — видалене, за межею ×1.2 — лишилось; морський `ship` → `grade 0`, замок → `STAMP_LAND_TINT`; повний набір `CARPET_CATEGORIES` (фікстура розмірів 256²×6 варіантів) → висота атласу ≤ 2048; розмір малювання зменшеного запису = натуральному.
- [ ] Commit `feat(terrain): carpet clearance, mipmapped stamp atlas, untinted sea symbols`.

### Task 6: Ґрунт і градація; прибрати крони

**Files:** Modify `lib/constants/terrain/atlas.ts` (`PAL_GRASS`, нове `PAL_FOREST_FLOOR`, `ATLAS_BIOME_MIX = { snow: .95, forestFloor: .6, desert: .94 }`, `ATLAS_SHADE.lo/hi/cast` .88/1.12/.05, `STAMP_GRADE.desat` .2; видалити `ATLAS_CANOPY`, `FOREST_EDGE`, `RELIEF.canopy`, масив `ATLAS_MASSIF` (M5); `SNOW_LINE` у `atlasDefines()` (M4)), `atlas-glsl.ts` (`atlasLand`: снігова сила з `ATLAS_BIOME_MIX`, підстилка лісу, без `canopy()`, без масиву, `snowLine` з define), `shaders.ts` (без `GLSL_CANOPY`), `relief-glsl.ts` (без доданку крон); Delete `canopy-glsl.ts` (+ тест). Test `__tests__/shaders.test.ts`, `glsl-symbols`, `atlas-light`.
- [ ] Failing tests: `WORLD_FS` не містить `canopy(` / `CANOPY_`; містить `PAL_FOREST_FLOOR`, `BIOME_MIX_SNOW`, `SNOW_LINE_HEIGHT`; немає невизначених символів (існуючий glsl-symbols тест); `PAL_SEA_DEEP/SHALLOW` і `ATLAS_SEA_GRADE` дорівнюють значенням 772eead98 (літерали в тесті).
- [ ] Commit `feat(terrain): olive ground, white snow and forest floor; drop the canopy region`.

> Задачі 5+6 — одна диспатч-задача (різні файли, обидві потрібні до першого білду).

### Task 7: Браузерний цикл 1 — килими й ґрунт (≤ 3 білди)

Один Sonnet-агент із власним циклом. Перед білдом — `pnpm exec tsc --noEmit` (8 ГБ) лише якщо білд падає.
- Відкрити D у редакторі (Draw) і DM-перегляді; скріни `steps/B3-7-{fit,forest,snow,mount,desert}.jpg` поруч з еталоном; Save D → `compare.py` на запеченому (`--tag B3-7-<n>`).
- Тюнінг лише в `atlas.ts` (`ATLAS_CARPET`, `CARPET_SETS` щільності, палітра суші). Цілі: розділ 3 спеки (V/S/R−B ±.04; ліс V .2–.28; сніг V ≥ .65, S ≤ .12); ліс/гори читаються масами окремих штампів, без мерехтіння при панорамуванні на «вписати».
- Перф: `performance.getEntriesByName('terrain:scatter')`, кількість автоштампів, висота атласу, кадр rAF (сер./p95), час Save.
- Звіт `browser-b3-1-report.md` (числа до/після кожного білду, що змінено, відкрите). Commit `tune(terrain): carpet density and ground after browser loop 1`.

### Task 8: Берег, піна, пляж + поселення генератора

**Files (берег):** `atlas.ts` (`ATLAS_COAST = { beachPx: 3, beachSoft: 1, inkPx: .8, ink: .5, foamPx: 2, foam: .45, rippleLevels: [.42, .34, .27], rippleW: .9, rippleFade: .55 }`, `ATLAS_SEA_INKARNATE = { seaDeep: [.24,.32,.34], seaShallow: [.36,.45,.45] }` — **не підключена**, для питання 1), `atlas-glsl.ts`: пляж за `dpx`, прибрати висотний пляж і `inner·.15`; у `atlasWater` — піна й контурні лінії:
```glsl
// ripples: isolines of the blurred land field (fl4.g = wm), AA by fwidth; fade by index
float rp=0.;for(int i=0;i<3;i++){float lv=COAST_RIPPLE_LEVELS[i];float d=abs(wm-lv)/max(fwidth(wm),1e-4);
 rp=max(rp,(1.-smoothstep(0.,COAST_RIPPLE_W*uPxScale,d))*pow(COAST_RIPPLE_FADE,float(i)));}
water=mix(water,WAVE_COLOR,rp*(1.-land));
```
(масиви в define — `const float[3]`, згенерований `atlasDefines()`).
**Files (поселення):** Create `lib/utils/terrain/generate/world/settlements.ts`; Modify `params.ts` (`settlements: boolean`, типово `true`; старі збережені params без поля = `true`), `generate/world/index.ts` (дописати до `scene.stamps`), `components/terrain/world/GenerateWorldDialog.tsx` (чекбокс як «Хмари»), ключі `terrain.generate.settlements` в `messages/{uk,en}/terrain.json` (staged-blob).
```ts
export function placeSettlements(input: { grid: Grid; heights: Float32Array; moisture: Float32Array; rivers: Uint8Array | Float32Array;
  size: { w: number; h: number }; style: TerrainStyle; seed: number; worldScale: number; masks: MaskSet }): TerrainStamp[];
export const SETTLEMENTS = { perRefPx2: 1 / (140 * 140), minDistRef: 70, mix: { village: .55, town: .2, tower: .1, castle: .07, city: .05, ruins: .03 },
  satellites: [0, 2], satelliteScale: .6, satelliteReach: 1.2 } as const; // lives in settlements.ts, next to the generator (not a look number)
```
- [ ] Failing tests: пляж — рядкові (`COAST_BEACH_PX`, немає `smoothstep(.03,.06,ht)`), `PAL_SEA_*` незмінні; поселення — детермінізм; усі на суші (`rawLandAt ≥ .5`), не в ядрі гір/снігу; мін. відстань між центрами ≥ `minDistRef`; кількість ∝ площі суші (±25 %); `settlements:false` → 0; категорії через `symbolFor`; діалог: чекбокс змінює params (happy-dom).
- [ ] Commits `feat(terrain): thin beach, foam rim and coast ripples` і `feat(terrain): generator places settlement clusters`.

### Task 9: Браузерний цикл 2 — берег, пустеля, поселення, перф (≤ 3 білди)

- D: скріни `steps/B3-9-{fit,coast,desert,snow}.jpg`, `compare.py --tag B3-9-<n>` (ширина пляжу ≤ 1,5× еталона); одна сторінка пергаменту (`ink`) з килимом — `B3-9-ink.jpg`.
- Генератор на «Асхан»: seed 4242, «Континент», ×3 — поселення-кластери видно, редагуються (перетягнути/видалити одне) — потім **Cancel**. Скрін `B3-9-gen.jpg`.
- Якщо власник відповів «так» на питання 1 — підключити `ATLAS_SEA_INKARNATE` у тому ж циклі (один білд) і повторити `compare.py`.
- Перф проти бюджету спеки (розсип, кількість, атлас, кадр, запікання). Запечене D = редактор (порівняти кропи). Звіт `browser-b3-2-report.md`; commit `tune(terrain): coast and settlements after browser loop 2`.

### Task 10: Документи й завершення

**Files:** `docs/architecture/terrain.md` (розділ «Світ: вигляд Inkarnate (B3)» замість абзаців про крони/акценти; прибрати згадку `createFxTool` у рядку 136), `docs/STATUS.md`, handoff `docs/superpowers/plans/HANDOFF-terrain-rework-b2.md` (стан B3).
- [ ] `pnpm exec tsc --noEmit` (8 ГБ), `pnpm cycles`, `pnpm test:related` на зачеплених файлах (генераторні — окремо), eslint на зачеплених.
- [ ] Commit `docs(terrain): B3 Inkarnate look`. Далі — фінальне Opus-рев'ю B+B2+B3 разом (одне), потім план C.

## Критерій завершення епіка (власник, 2026-12-19)
Світові карти завершено лише коли «Асхан» перемальовано й він ідентичний `terrain-src/audit-2026-12-18/ref-ashan.webp` — див. `HANDOFF-terrain-rework-b2.md`, розділ «Критерій завершення епіка світових карт». B3 не закриває епік; останній крок епіка — перемалювання Асхана (з бекапом сцени).
