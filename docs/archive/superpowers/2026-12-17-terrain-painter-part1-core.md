# Terrain painter — частина 1: ядро. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Спільний рушій terrain painter: формат сцени, таблиця й API, каталог матеріалів, маскові пензлі з undo, WebGL2-рендерер, запікання й збереження — без прив'язки до конкретного режиму.

**Architecture:** Чисте ядро в `lib/utils/terrain/` (сцена, маски як `Uint8ClampedArray`, пензлі, покриття, механіка) тестується в node. WebGL2 композитор і запікання — `lib/utils/canvas/terrain/`. Сервер — `lib/server/terrain/` за протоколом `battle_map_art` (оптимістичний `sceneVersion`). Клієнт — `lib/api/terrain.ts` → `lib/hooks/terrain/` → `components/terrain/editor/` (загальна оболонка редактора, яку монтують частини 2–4).

**Tech Stack:** TypeScript strict, WebGL2 (без нових залежностей), Prisma 6 + Postgres, Zod, TanStack Query, next-intl, Vitest.

**Spec:** `docs/archive/superpowers/2026-12-17-terrain-painter-design.md`

## Global Constraints

- Нові залежності не додаються (WebGL2 вручну; `three` не тягнути в редактор).
- Міграція expand-only; `CREATE TABLE` + `ENABLE ROW LEVEL SECURITY`; CHECK «рівно один з `world_map_id`/`battle_map_id`».
- ≤ 16 матеріалів на сцену; матеріал `i` → маска `⌊i/4⌋`, канал `i % 4`; ≤ 4 PNG-маски.
- Маски: світ/локація ~1024 px по довшій стороні; бій 16 px/клітинку.
- Ліміти запікання світу: `WORLD_MAP_MAX_EDGE_PX` 4096, `WORLD_MAP_MAX_PIXELS` 16 Мпкс, `MAX_WORLD_MAP_BYTES` 20 МБ; ступені 4096 → 3072 → 2048.
- Механіка бою: покриття > 50% → прапорці матеріалу; рівно 50% / нема більшості → `base`; `cellOverrides` мають пріоритет; похідні клітинки — `origin: 'art'`.
- Помилки API — `{ error, issues? }` з `lib/constants/api-errors.ts`; роут тонкий (`parseBody`, `requireDM`/`withDM`, `loadOwned`).
- `lib/utils` не імпортує `lib/server`; компоненти не імпортують `@/lib/api/*`; query keys — фабрика `terrainKeys`.
- Тексти лише через i18n (`messages/{uk,en}/terrain.json`), кирилиця в коді заборонена; коментарі англійською, мінімальні.
- Без WebGL2 редактор показує повідомлення, перегляд (WebP) працює.

## Review Focus

1. **Конфлікт двох вкладок** — друга збереження зі старим `expectedSceneVersion` має отримати 409, а не тихо перезаписати сцену (задача 6, тест «stale version → 409»).
2. **Запікання застарілої версії** — `bake` з `sceneVersion` меншою за поточну ігнорується (200 `{ stale: true }`), картинка не відкочується (задача 6).
3. **Порожня/нова сцена без масок** (`masks: []`) — рендер і покриття працюють від `base` (задачі 3, 8: тест «no masks → base everywhere»).
4. **Пензель біля краю полотна і великий радіус** — без виходу за межі масиву й без `NaN` (задача 3: тест «dab clipped at edges»).
5. **Undo після переповнення стеку пам'яті** — найстаріші кроки відкидаються, поточний стан не псується (задача 4: тест «budget evicts oldest»).

---

## Файлова структура

| Файл | Відповідальність |
|---|---|
| `types/terrain.ts` | `TerrainScene`, `MaterialId`, `StampPlacement`, `TerrainPath`, `TerrainLabel`, `TerrainFx`, `Building`, `BattleTerrain`, `TerrainArtRecord` |
| `lib/schemas/terrain.ts` | Zod-схеми сцени й тіл API, `TERRAIN_LIMITS` |
| `lib/utils/terrain/scene.ts` | `migrateTerrainScene`, `emptyScene`, `materialSlot` |
| `lib/constants/terrain/types.ts`, `index.ts`, `materials/core.ts` | `TerrainMaterial`, реєстр `TERRAIN_MATERIALS` (злиття наборів), базові матеріали |
| `lib/constants/terrain/stamps.ts` | типи штампів + `STAMP_CATALOG` з маніфесту (порожній до частини 5) |
| `lib/utils/terrain/mask/{layers,brush,tiles,coverage}.ts` | маски в пам'яті, мазок, дифи тайлів, покриття по клітинках |
| `lib/utils/terrain/history.ts` | undo/redo стек з бюджетом пам'яті |
| `lib/utils/terrain/stamps.ts` | розсип штампів пензлем (seeded jitter, колізії) |
| `lib/utils/terrain/mechanics.ts` | `deriveTerrainMechanics` |
| `lib/utils/terrain/bake-size.ts` | вибір роздільності запікання зі ступенями |
| `lib/utils/canvas/terrain/{gl,shaders,renderer,bake,png}.ts` | WebGL2 контекст, шейдери, композитор, запікання WebP, кодування масок у PNG |
| `prisma/schema/core.prisma`, `prisma/migrations/20270114000000_terrain_art/` | модель `TerrainArt` |
| `lib/server/terrain/{art-service,world,battle}.ts` | збереження/запікання, прив'язка до `WorldMap` і `BattleMap` |
| `app/api/campaigns/[id]/world/maps/[mapId]/terrain/{route,bake/route}.ts`, `app/api/campaigns/[id]/maps/[mapId]/terrain/{route,bake/route}.ts` | тонкі роути |
| `lib/api/terrain.ts`, `lib/hooks/terrain/{keys,useTerrainScene,useTerrainSave,useTerrainBake,useTerrainEditor,index}.ts` | клієнт |
| `components/terrain/editor/{TerrainEditor,TerrainToolbar,MaterialPalette,BrushOptions,NoWebgl}.tsx` | загальна оболонка |
| `messages/{uk,en}/terrain.json`, `lib/i18n/config.ts` | тексти, namespace `terrain` |
| `docs/architecture/terrain.md`, `docs/architecture/README.md`, `docs/STATUS.md` | документація |

---

### Task 1: Формат сцени, схема, міграція версій

**Files:**
- Create: `types/terrain.ts`, `lib/schemas/terrain.ts`, `lib/utils/terrain/scene.ts`
- Test: `lib/utils/terrain/__tests__/scene.test.ts`, `lib/schemas/__tests__/terrain.test.ts`

**Interfaces:**
- Produces:
  - `type TerrainMode = 'world' | 'location' | 'battle'`; `type TerrainStyle = 'color' | 'ink'`; `type MaterialId = string`.
  - `interface TerrainScene` — точно як у spec §2 (`v: 1`, `mode`, `size`, `style`, `seed`, `base`, `materials`, `masks`, `stamps`, `paths`, `labels`, `fx`, `buildings?`, `battle?`). `battle.walls/openings/lights/ambient` — типи з `MapArtScene` (`types/battle-map.ts:55`), `battle.cellOverrides: Record<string, MaterialId | 'none'>`.
  - `interface Building { id: string; x: number; y: number; w: number; h: number; r: number; shape: 'rect' | 'L' | 'round'; roof: MaterialId; floors?: 1 | 2 | 3; kind?: 'house' | 'hall' | 'tower' | 'temple' | 'dock' | 'wall-tower' }` (використовує частина 4).
  - `interface TerrainArtRecord { scene: TerrainScene | null; sceneVersion: number; bakedUrl: string | null; bakedSceneVersion: number | null; animUrl: string | null }`.
  - `terrainSceneSchema`, `terrainSaveSchema` (`{ scene, expectedSceneVersion }`), `terrainBakeSchema` (`{ sceneVersion, bakedUrl, animUrl?, width, height }`), `TERRAIN_LIMITS = { materials: 16, masks: 4, stamps: 20000, paths: 2000, labels: 500, maskEdge: 2048 }`.
  - `migrateTerrainScene(raw: unknown): TerrainScene` (кидає `ZodError` на невалідне); `emptyScene(mode, size, style, seed, base): TerrainScene`; `materialSlot(index: number): { mask: number; channel: 0|1|2|3 }`.

- [ ] **Step 1: Тести** — `emptyScene` проходить схему; `materialSlot(0)={0,0}`, `(5)={1,1}`, `(15)={3,3}`, `(16)` кидає; схема відкидає 17 матеріалів, 5 масок, дубль матеріалу, `battle` у `mode: 'world'`, `mode: 'battle'` без `battle`, `size` ≤ 0 або > `maskEdge`; `migrateTerrainScene` повертає v1 як є, відкидає `v: 2`.
- [ ] **Step 2:** `pnpm test:run lib/utils/terrain/__tests__/scene.test.ts lib/schemas/__tests__/terrain.test.ts` → FAIL.
- [ ] **Step 3:** Реалізація (`superRefine` для крос-полів mode/battle; унікальність `materials`).
- [ ] **Step 4:** Тести → PASS; `pnpm exec eslint --fix` по файлах.
- [ ] **Step 5:** `git commit -m "feat(terrain): scene format, schema and version migration"`

### Task 2: Каталог матеріалів і штампів (каркас + контракт маніфесту)

**Files:**
- Create: `lib/constants/terrain/types.ts`, `lib/constants/terrain/materials/core.ts`, `lib/constants/terrain/index.ts`, `lib/constants/terrain/stamps.ts`, `lib/constants/terrain/stamps-data.ts` (згенерований, порожній `{}`), `public/assets/terrain/stamps/manifest.json` (`{ "version": 1, "styles": {} }`)
- Test: `lib/constants/terrain/__tests__/catalog.test.ts`

**Interfaces:**
- Consumes: `MaterialAnimation` з `lib/constants/map-art/materials.ts`, `TerrainDamage` з `types/battle-grid.ts`.
- Produces:
  - `interface MaterialLook { texture: string; palette: [string, string, string]; edge: 'coast' | 'soft' | 'rock' | 'none'; shadow?: number }`
  - `interface TerrainMaterial { id; modes: TerrainMode[]; look: { color: MaterialLook; ink: MaterialLook }; anim?: MaterialAnimation; battle?: { blocks?: true; blocksSight?: true; difficult?: true; obscured?: true; cover?: 'half'|'threeQuarters'; damage?: TerrainDamage } }`
  - `TERRAIN_MATERIALS: Readonly<Record<MaterialId, TerrainMaterial>>` = злиття `materials/core.ts` (+ пізніше `world.ts`/`location.ts`/`battle.ts`, кожен додає рядок імпорту в `index.ts`); `materialsFor(mode): TerrainMaterial[]`; `getMaterial(id): TerrainMaterial` (кидає на невідомий).
  - Ядро: `grass`, `dirt`, `stone`, `water` (`anim`, `edge: 'coast'`), `deep-water` (`battle.blocks`) — текстури з наявних `public/assets/textures`.
  - **Контракт маніфесту (для частини 5):** `{ version: 1, styles: { color|ink: { [category]: { variants: string[] /* шляхи від public/ */, baseScale: number, footprint: number /* частка ширини, 0..1 */ } } } }`. `StampType = string` (категорія). `STAMP_CATALOG` читає `stamps-data.ts`; `stampVariants(style, type): string[]` (порожньо → `[]`, не кидає).
- [ ] **Step 1: Тести** — id унікальні між наборами (злиття кидає на дубль); кожен матеріал має обидва `look`; `texture` існує на диску (`fs.existsSync(path.join('public', texture))`); `materialsFor('battle')` містить лише матеріали з `'battle'` у `modes`; `stampVariants('color','mountain')` на порожньому каталозі → `[]`; `stamps-data.ts` проходить Zod-схему маніфесту.
- [ ] **Step 2–4:** FAIL → реалізація → PASS.
- [ ] **Step 5:** `git commit -m "feat(terrain): material and stamp catalog skeleton"`

### Task 3: Маски в пам'яті, мазок пензля, покриття

**Files:**
- Create: `lib/utils/terrain/mask/layers.ts`, `brush.ts`, `coverage.ts`
- Test: `lib/utils/terrain/mask/__tests__/{brush,coverage}.test.ts`

**Interfaces:**
- Produces:
  - `interface MaskSet { w: number; h: number; data: Uint8ClampedArray[] /* RGBA, length w*h*4 кожен */ }`; `createMaskSet(w, h, count): MaskSet`; `readCoverage(set, materialIndex, x, y): number` (0..255).
  - `interface Dab { x: number; y: number; radius: number; softness: number /*0..1*/; strength: number /*0..1*/ }`
  - `paintDab(set, materialIndex, dab, mode: 'paint' | 'erase'): DirtyRect` — `paint` піднімає канал матеріалу, інші канали не чіпає (накладання вирішує z-порядок = порядок у `materials`, вищий перекриває нижчий при композитингу); `erase` опускає канал. Повертає `DirtyRect { x0, y0, x1, y1 }` (обрізаний до полотна; порожній → `null`).
  - `strokeDabs(from: {x,y}, to: {x,y}, dab, spacing = 0.25): Dab[]` — інтерполяція з кроком `radius*spacing`.
  - `cellCoverage(set, materialCount, cols, rows, cellPx): Float32Array` — `[cell * materialCount + m]` = середнє покриття 0..1.
  - `dominantMaterial(cov, cell, materialCount): number | null` — індекс з покриттям **> 0.5** з урахуванням z-порядку (верхній з видимим альфа-покриттям), інакше `null` (→ `base`).
- [ ] **Step 1: Тести** — мазок у центрі: центр 255 при `softness 0`, спадання на краю при `softness 1`; **мазок на краю/за межами полотна** не кидає, `DirtyRect` обрізаний, `null` повністю поза; радіус 5000 на 64×64 не кидає; `erase` до 0 не йде в мінус; `strokeDabs` між двома точками дає рівномірні кроки; **порожній `MaskSet` (0 масок) → `dominantMaterial` = `null` скрізь**; рівно 50% → `null`; 51% → індекс; два матеріали по 60% (накладені) → верхній за z.
- [ ] **Step 2–4:** FAIL → реалізація → PASS.
- [ ] **Step 5:** `git commit -m "feat(terrain): mask set, brush dabs and cell coverage"`

### Task 4: Undo/redo по тайлах і розсип штампів

**Files:**
- Create: `lib/utils/terrain/mask/tiles.ts`, `lib/utils/terrain/history.ts`, `lib/utils/terrain/stamps.ts`
- Test: `lib/utils/terrain/__tests__/{history,stamps}.test.ts`

**Interfaces:**
- Consumes: `MaskSet`, `DirtyRect` (Task 3); `seedFrom` (`lib/utils/common/rng`); `stampVariants` (Task 2).
- Produces:
  - `TILE = 64`; `snapshotTiles(set, rect): TilePatch` (`{ mask, tx, ty, before: Uint8ClampedArray }[]`); `finishPatch(set, patch): TileDiff` (додає `after`); `applyDiff(set, diff, dir: 'undo' | 'redo')`.
  - `type HistoryEntry = { kind: 'mask'; diff: TileDiff } | { kind: 'scene'; before: Partial<TerrainScene>; after: Partial<TerrainScene> }`.
  - `createHistory(budgetBytes = 64 * 2**20)`: `{ push(e), undo(): HistoryEntry | null, redo(): HistoryEntry | null, canUndo, canRedo, bytes }`; push після undo обрізає redo-гілку; перевищення бюджету **відкидає найстаріші** записи.
  - `scatterStamps(input: { style; type: StampType; center: {x,y}; radius; density; existing: StampPlacement[]; seed: number; minGap: number }): StampPlacement[]` — варіант `v` випадковий з `stampVariants`, джитер `s` ±20%, `f` 50%, `hue` ±8; відкидає точки ближче за `minGap * footprint` до наявних.
- [ ] **Step 1: Тести** — мазок → undo повертає байти до початку, redo — назад; дві маски в одному записі; **бюджет: push записів понад бюджет → `bytes` ≤ бюджету, найстаріший недоступний для undo, поточна маска незмінна**; push після undo очищає redo; `scatterStamps` детермінований за seed, жодна пара не ближче за `minGap`, порожній каталог → `[]`.
- [ ] **Step 2–4:** FAIL → реалізація → PASS.
- [ ] **Step 5:** `git commit -m "feat(terrain): tile-diff undo history and stamp scatter"`

### Task 5: Механіка бою з масок

**Files:**
- Create: `lib/utils/terrain/mechanics.ts`
- Modify: `types/battle-grid.ts:201` (`TerrainKind` + `'feature'`), `types/battle-grid.ts:320` (`TerrainCell.origin?: 'art'`), споживачі `kind ===` (знайти: `grep -rn "kind === '\(hazard\|barrier\|wall\|difficult\)'" lib components --include='*.ts' --include='*.tsx'`, ~10 місць)
- Test: `lib/utils/terrain/__tests__/mechanics.test.ts`

**Interfaces:**
- Consumes: `cellCoverage`, `dominantMaterial` (Task 3); `getMaterial` (Task 2); `deriveMechanics`, `DerivedMechanics` (`lib/utils/battle/map-art/derive.ts`); `difficultSet` (`lib/utils/battle/grid/geometry.ts:183`).
- Produces:
  - `deriveTerrainMechanics(input: { scene: TerrainScene /* mode 'battle' */; coverage: Float32Array; prevTerrain?: Record<string, TerrainCell> }): DerivedMechanics & { terrain: Record<string, TerrainCell> }`
  - Правила: для кожної клітинки — `cellOverrides[key]` (`'none'` → нічого) інакше `dominantMaterial` інакше `base`; `battle.blocks` → `blocked`, `blocksSight` → `sightBlocked`; `difficult` → `{ kind: 'difficult', difficult: true }`; `damage` → `{ kind: 'hazard', damage }`; лише `obscured`/`cover` → `{ kind: 'feature', … }`; усі похідні — `origin: 'art'`. Стіни/двері/ґрати/штампи — з `deriveMechanics(mapArtView(scene), dims)`, `blocked`/`sightBlocked` об'єднуються й сортуються. З `prevTerrain` зберігаються клітинки без `origin: 'art'`.
  - `'feature'` не змінює рух/видимість: перевірити кожен знайдений `kind ===`-споживач, що `'feature'` не потрапляє в гілки `wall`/`barrier`/`hazard`; легенди/тултіпи показують `obscured`/`cover`.
- [ ] **Step 1: Тести** — 51% `deep-water` → клітинка в `blocked`; 50% → `base`; override `'none'` поверх `deep-water` → не `blocked`; override `stone` поверх `grass`; difficult-матеріал → ключ є в `difficultSet({ terrain })`; `prevTerrain` з ручною клітинкою (без `origin`) зберігається, стара `origin:'art'` видаляється; стіни зі сцени присутні в `walls`; `'feature'`-клітинка відсутня в `impassable`.
- [ ] **Step 2–4:** FAIL → реалізація → PASS; `pnpm test:related types/battle-grid.ts lib/utils/battle/grid/geometry.ts`.
- [ ] **Step 5:** `git commit -m "feat(terrain): derive battle mechanics from material masks"`

### Task 6: Таблиця `terrain_art`, сервіс і API

**Files:**
- Modify: `prisma/schema/core.prisma` (модель `TerrainArt`, зворотні зв'язки `WorldMap.terrain TerrainArt?`, `BattleMap.terrain TerrainArt?`)
- Create: `prisma/migrations/20270114000000_terrain_art/migration.sql`, `lib/server/terrain/{art-service,world,battle}.ts`, роути з таблиці файлів, `lib/constants/api-errors.ts` (+ `TERRAIN_CONFLICT`), `messages/*/errors.json`
- Test: `lib/server/terrain/__tests__/art-service.test.ts`, `app/api/campaigns/[id]/world/maps/[mapId]/terrain/__tests__/route.test.ts`, `app/api/campaigns/[id]/maps/[mapId]/terrain/__tests__/route.test.ts`

**Interfaces:**
- Consumes: Task 1 схеми; `saveMapTx`, `lockMapRow`, `getMapMeta`, `campaignMapMaxSide` (`lib/server/battle-maps/…`); `ownedMap`, `withDM` (`lib/server/world/map-handlers.ts`); подія оновлення карти з `lib/server/world/world-events.ts`; `removeUnreferencedBackgrounds`.
- Produces:
  - SQL: `CREATE TABLE "terrain_art" (id text PK, world_map_id text UNIQUE REFERENCES world_maps(id) ON DELETE CASCADE, battle_map_id text UNIQUE REFERENCES battle_maps(id) ON DELETE CASCADE, scene jsonb NOT NULL, scene_version int NOT NULL DEFAULT 1, baked_url text, baked_scene_version int, anim_url text, updated_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT terrain_art_one_owner CHECK ((world_map_id IS NULL) <> (battle_map_id IS NULL)))` + `ENABLE ROW LEVEL SECURITY`.
  - `type TerrainOwner = { worldMapId: string } | { battleMapId: string }`
  - `getTerrain(owner): Promise<TerrainArtRecord>` (нема рядка → `{ scene: null, sceneVersion: 0, … }`)
  - `saveTerrain(owner, { scene, expectedSceneVersion }, tx?)`: `Promise<TerrainArtRecord>` — `SELECT … FOR UPDATE`, версія ≠ очікуваної → `ContentError(TERRAIN_CONFLICT, 409)`; інкремент `sceneVersion`; видаляє маски попередньої версії, яких нема в новій.
  - `bakeTerrain(owner, { sceneVersion, bakedUrl, animUrl, width, height })`: `Promise<{ stale: boolean; record }>` — `sceneVersion < current` → `{ stale: true }` без змін; інакше пише `baked*`, `animUrl`, і **world**: `WorldMap.imageUrl/width/height` в тій самій транзакції + подія Pusher; **battle**: фон карти (`background`, `artBaked`) через `saveMapTx`.
  - Battle `PUT` тіло: `{ scene, expectedSceneVersion, save: BattleMapSaveInput }` — `saveTerrain` + `saveMapTx(tx, mapId, save)` в одній транзакції (механіку обчислює клієнт, Task 9).
  - Роути: `GET|PUT …/terrain`, `POST …/terrain/bake` — `requireDM`, `loadOwned`, `parseBody`, `privateJson`; GET з `weakEtag(id, 'terrain', sceneVersion)` як у `maps/[mapId]/art/route.ts`.
- [ ] **Step 1: Тести** — (сервіс, реальна тестова БД як у `art-service.test.ts`) створення першої сцени з `expectedSceneVersion: 0`; **stale version → 409**; `bake` з поточною версією оновлює `WorldMap.imageUrl`; **`bake` старої версії → `stale: true`, imageUrl незмінний**; CHECK: вставка з обома FK падає; каскад: видалення `WorldMap` видаляє рядок; роути: гравець → 403, карта іншої кампанії → 404, кривий JSON → 400.
- [ ] **Step 2:** `pnpm exec prisma migrate dev --name terrain_art` (перейменувати теку на `20270114000000_terrain_art`, додати CHECK і RLS вручну), `pnpm exec prisma generate`.
- [ ] **Step 3–4:** FAIL → реалізація → PASS.
- [ ] **Step 5:** `git commit -m "feat(terrain): terrain_art table, service and routes"`

### Task 7: WebGL2-композитор (рендер у редакторі)

**Files:**
- Create: `lib/utils/canvas/terrain/{gl,shaders,renderer,uniforms}.ts`
- Test: `lib/utils/canvas/terrain/__tests__/uniforms.test.ts`

**Interfaces:**
- Consumes: `TERRAIN_MATERIALS`, `materialSlot`, `MaskSet`.
- Produces:
  - `buildLayerUniforms(scene): LayerUniforms` (чиста: для кожного матеріалу — `{ maskUnit, channel, textureKey, palette: Float32Array(9), edge: 0..3, shadow, z }`, стиль `color|ink` обирає `look`) — тестується в node.
  - `createTerrainRenderer(canvas: HTMLCanvasElement): TerrainRenderer | null` (`null` без WebGL2): `{ setScene(scene, textures: Map<string, TexImageSource>), uploadMasks(set, dirty?: DirtyRect), setStamps(stamps, images), draw(view: { x, y, zoom }), setBuildings(instances: Float32Array, roofs: Map<MaterialId, TexImageSource>) /* no-op без будівель; дані готує частина 4 */, readPixels(w, h): ImageData, dispose() }`.
  - Шейдер (порт з `docs/research/terrain-painter-spike/index.html`): `base` + шари за z; м'який край — `smoothstep` по покриттю; `edge: 'coast'` → смуга мілини + піна по градієнту маски; `rock` → темна обвідка; тінь — зсунутий семпл маски; `ink`-стиль — пергамент + штрихування + чорнильна обвідка. Штампи — інстансовані квади після шарів, відсортовані за `y`.
  - `uploadMasks` з `dirty` оновлює лише `texSubImage2D` прямокутника.
- [ ] **Step 1: Тести** (лише `uniforms`) — порядок z відповідає `materials`; `ink` бере `look.ink`; матеріал №5 → `maskUnit 1, channel 1`; **`masks: []` → лише base, без шарів**.
- [ ] **Step 2–4:** FAIL → реалізація → PASS. Вигляд перевіряється наживо в частині 2 (перший режим, що монтує редактор).
- [ ] **Step 5:** `git commit -m "feat(terrain): WebGL2 mask compositor"`

### Task 8: Запікання і кодування масок

**Files:**
- Create: `lib/utils/terrain/bake-size.ts`, `lib/utils/canvas/terrain/{bake,png}.ts`
- Test: `lib/utils/terrain/__tests__/bake-size.test.ts`, `lib/utils/canvas/terrain/__tests__/png.test.ts` (`// @vitest-environment happy-dom` лише якщо потрібен DOM; хеш — чиста функція)

**Interfaces:**
- Consumes: `WORLD_MAP_MAX_EDGE_PX`, `WORLD_MAP_MAX_PIXELS`, `MAX_WORLD_MAP_BYTES`, `WORLD_MAP_UPLOAD_QUALITY` (`lib/constants/world.ts`); бойовий `bake-size.ts` (`lib/utils/battle/map-art/bake-size.ts`) для режиму `battle`.
- Produces:
  - `bakeSteps(mode, size: {w,h}, battle?: {cols, rows}): {w: number; h: number}[]` — для world/location: зберігає aspect, перший крок ≤ 4096 по довшій і ≤ 16 Мпкс, далі 3072, 2048; battle — розміри з наявного `bake-size`.
  - `bakeTerrain({ renderer, scene, masks, steps }): Promise<{ blob: Blob; w; h; step: number }>` — рендерить у offscreen, `convertToBlob({ type: 'image/webp', quality })`, якщо `blob.size > MAX_WORLD_MAP_BYTES` → наступний крок; вичерпано → кидає `TerrainBakeTooLarge`.
  - `bakeAnimMask(scene, set): Promise<Blob | null>` — ≤ 512 px одноканальна маска анімованих матеріалів; нема анімованих → `null`.
  - `encodeMaskPng(data, w, h): Promise<Blob>`; `maskKey(data): Promise<string>` (SHA-256 hex) — контент-адресне ім'я `terrain/<owner>/<hash>.png`.
- [ ] **Step 1: Тести** — 8000×2000 → перший крок 4096×1024, aspect збережено; 4096×4096 → обмежено 16 Мпкс (≤ 4000×4000); кроки строго спадають; battle 40×30 клітинок → збігається з `bake-size`; `maskKey` однаковий для однакових байтів і різний для різних.
- [ ] **Step 2–4:** FAIL → реалізація → PASS.
- [ ] **Step 5:** `git commit -m "feat(terrain): bake sizing, WebP bake and mask encoding"`

### Task 9: Клієнтський API, хуки збереження і запікання

**Files:**
- Create: `lib/api/terrain.ts`, `lib/hooks/terrain/{keys,useTerrainScene,useTerrainSave,useTerrainBake,index}.ts`, `types/terrain.ts` (+ `TerrainOwnerRef`)
- Test: `lib/hooks/terrain/__tests__/{useTerrainSave,useTerrainBake}.test.tsx` (`// @vitest-environment happy-dom`)

**Interfaces:**
- Consumes: Task 6 роути; Task 8 `bakeTerrain`, `encodeMaskPng`, `maskKey`; аплоад — `issueWorldUploadHandler`-клієнт (наявний у `lib/api/world*`) для world/location і `uploadBattleMapBackground` (`lib/api/battle-map-background`) для battle; `deriveTerrainMechanics` + `composeArtSave` (`lib/utils/battle/map-art/compose.ts`) для battle `save`.
- Produces:
  - `type TerrainOwnerRef = { kind: 'world'; campaignId; mapId } | { kind: 'battle'; campaignId; mapId }`
  - `terrainKeys.scene(ref)`; `getTerrainScene(ref)`, `putTerrainScene(ref, body)`, `postTerrainBake(ref, body)`.
  - `useTerrainScene(ref)` → `{ record, isLoading }`.
  - `useTerrainSave(ref)` → `{ save(input: { scene; masks: MaskSet; dirtyMasks: Set<number>; battleSave?: BattleMapSaveInput }): Promise<TerrainArtRecord>, saving, conflict }` — аплоадить лише змінені маски (за `maskKey`), пише сцену; 409 → `conflict = true` (UI пропонує «Перезавантажити»).
  - `useTerrainBake(ref)` → `{ bake(record, renderer): Promise<void>, phase: 'idle'|'baking'|'uploading'|'error', retry }` — помилка не скидає сцену; `stale` від сервера тихо ігнорується.
- [ ] **Step 1: Тести** (мок `lib/api/terrain` — файл іде в `isolated`) — незмінна маска не аплоадиться повторно; 409 → `conflict`; помилка аплоаду WebP → `phase 'error'`, `retry` повторює лише запікання; `stale: true` не показує помилку.
- [ ] **Step 2–4:** FAIL → реалізація → PASS.
- [ ] **Step 5:** `git commit -m "feat(terrain): client api, save and bake hooks"`

### Task 10: Оболонка редактора й i18n

**Files:**
- Create: `lib/hooks/terrain/useTerrainEditor.ts`, `components/terrain/editor/{TerrainEditor,TerrainToolbar,MaterialPalette,BrushOptions,NoWebgl}.tsx`, `messages/{uk,en}/terrain.json`
- Modify: `lib/i18n/config.ts` (`NAMESPACES` + `terrain`), пакет скоупу маршруту для `world` і `maps` (див. `docs/architecture/i18n.md` «Скоупи за маршрутом»)
- Test: `lib/hooks/terrain/__tests__/useTerrainEditor.test.tsx`, `components/terrain/editor/__tests__/TerrainEditor.test.tsx`

**Interfaces:**
- Consumes: Tasks 3, 4, 7, 9; `ToolTile` (`components/battle/dm/tools/ToolTile.tsx`) для кнопок інструментів.
- Produces:
  - `useTerrainEditor({ scene, masks, mode })` → `{ tool, setTool, brush: { size, softness, density }, setBrush, material, setMaterial, stampType, setStampType, pointer: { down, move, up }, undo, redo, canUndo, canRedo, dirty, sceneDraft, maskSet, dirtyMasks }`; інструменти ядра: `'material' | 'stamp' | 'eraser'`; режими реєструють додаткові через `extraTools: TerrainToolDef[]` (`{ id; icon; hotkey; labelKey; onPointer }`).
  - `<TerrainEditor ref mode initialScene toolbarExtras? panels? onClose />` — повноекранний; без WebGL2 рендерить `<NoWebgl />`; кнопки «Зберегти» (save → bake), «Скасувати»; хоткеї Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, `B`/`S`/`E`, `[`/`]` — розмір.
  - Тексти `terrain.editor.*`, `terrain.tools.*`, `terrain.materials.<id>`, `terrain.errors.*` (uk/en).
- [ ] **Step 1: Тести** — хук: pointer down/move/up з `material` змінює маску й додає 1 запис history; undo повертає; `stamp` додає штампи в `sceneDraft`; `eraser` опускає канал; компонент: без WebGL2 (`getContext` → `null`) показує `NoWebgl`; хоткей Cmd+Z викликає undo; тексти через ключі (`enableRealIntl()` для одного тесту з реальним uk).
- [ ] **Step 2–4:** FAIL → реалізація → PASS.
- [ ] **Step 5:** `git commit -m "feat(terrain): editor shell, tools and i18n"`

### Task 11: Документація і закриття частини

**Files:**
- Create: `docs/architecture/terrain.md` (формат, таблиця, протокол збереження/запікання, механіка, межі файлів для частин 2–5)
- Modify: `docs/architecture/README.md` (рядок індексу), `docs/STATUS.md`, `CLAUDE.md` (рядок у «Subsystems»: «Terrain: сцену пише лише `saveTerrain`; механіка бою з масок лише через `deriveTerrainMechanics`; маски не віддаються гравцям»)

- [ ] **Step 1:** `pnpm cycles`, `pnpm lint:dirs --changed main`, `pnpm exec tsc --noEmit`.
- [ ] **Step 2:** Повний `pnpm test:run` (один раз; перевір `ps`, що нічого важкого не біжить).
- [ ] **Step 3:** `/simplify` (1 агент) на диффі частини.
- [ ] **Step 4:** Фінальний рев'ю (Opus) диффу `main...feat/terrain-painter`.
- [ ] **Step 5:** `git commit -m "docs(terrain): architecture doc and status"`; live-перевірки рендеру — у частині 2 (перший режим, що монтує редактор).
