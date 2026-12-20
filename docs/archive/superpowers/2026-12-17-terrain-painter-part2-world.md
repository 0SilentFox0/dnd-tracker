# Terrain painter — частина 2: світ. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ДМ малює або генерує карту світу в редакторі terrain painter; запечена WebP стає картинкою `WorldMap`, вода анімується поверх у перегляді.

**Architecture:** Монтує `TerrainEditor` ядра в редакторі світу з режимними інструментами (лінії, підписи, ефекти) і генератором `lib/utils/terrain/generate/world/`. Перегляд (ДМ і гравці) бере `anim_url` і накладає `AnimatedFloorCanvas`-подібний шар над картинкою.

**Tech Stack:** як у частині 1.

**Spec:** `docs/archive/superpowers/2026-12-17-terrain-painter-design.md`; ядро — `…/plans/2026-12-17-terrain-painter-part1-core.md` (сигнатури звідти).

## Global Constraints

- Worktree `../dnd-tracker-terrain-world`, гілка `feat/terrain-world` від `feat/terrain-painter` після злиття ядра. Файли ядра не змінювати (див. README планів).
- Свої межі: `lib/constants/terrain/materials/world.ts`, `lib/utils/terrain/generate/world/`, `lib/utils/terrain/paths/`, `components/terrain/world/`, `terrain.world.*` у `messages/*/terrain.json`.
- Маркери/зони/туман/шари не змінюються; aspect карти зберігається при повторному запіканні.
- Генератор: алгоритми з MIT-джерел (Azgaar, mewo2); Watabou (GPL) — лише ідеї.
- Різноманітність: N = 20 seed-ів, ≥ 95% пар з різницею структурних метрик ≥ порогу.
- Гравцям — лише запечена WebP + `anim_url` (≤ 512 px); маски — тільки редактор ДМ.
- Запис у `lib/onboarding/whats-new.ts` + `whatsNew.<id>` в обох мовах; help-стаття для нового екрана.

## Review Focus

1. **Карта з маркерами, перемальована з іншими пропорціями генератора** — генератор/редактор мусить брати aspect наявної `WorldMap`, маркери не зсуваються (Task 5: тест «aspect preserved for existing map»).
2. **Перше збереження нової карти обірвалось після створення `WorldMap`, до PUT сцени** — повторне збереження не створює другу карту (Task 5: тест ідемпотентності за `mapId` у стані редактора).
3. **Однаковий вигляд різних seed-ів** (поточна проблема бойових генераторів) — тест різноманітності (Task 3).
4. **Ріка, що тече вгору/обривається в суші** — кожна ріка закінчується в морі, озері або іншій ріці; висота монотонно не росте (Task 3).
5. **Гравець на слабкому пристрої / без WebGL2** — анімація просто не показується, картинка видна (Task 6: тест «no webgl → static image»).

---

### Task 1: Набір матеріалів світу

**Files:** Create `lib/constants/terrain/materials/world.ts`; Modify `lib/constants/terrain/index.ts` (+1 рядок імпорту); Test `lib/constants/terrain/__tests__/world-materials.test.ts`.

- Матеріали: `ocean`, `sea-shallow`, `lake`, `land`, `grass`, `forest-floor`, `desert`, `savanna`, `tundra`, `snow`, `swamp`, `jungle`, `volcanic`, `mountain-rock` — обидва `look` (текстури з частини 5 або наявні `public/assets/textures`), `ocean`/`lake` — `anim`, `edge: 'coast'`.
- [ ] Тести: усі в `materialsFor('world')`; текстури існують; `ocean.anim` задано. FAIL → реалізація → PASS → `git commit -m "feat(terrain-world): world material set"`.

### Task 2: Лінії (ріки, дороги), підписи, ефекти

**Files:** Create `lib/utils/terrain/paths/{spline,rasterize}.ts`, `lib/utils/terrain/labels.ts`, `components/terrain/world/{PathTool,LabelTool,FxTool}.ts(x)`; Test `lib/utils/terrain/paths/__tests__/*.test.ts`.

**Interfaces:**
- `catmullRom(pts, segments): [number, number][]`; `rasterizePath(set, materialIndex, path: TerrainPath, opts: { taper?: boolean }): DirtyRect` — ріка пише маску `lake`/`ocean`-води з шириною, що росте від витоку до гирла (`taper`); дорога — без маски, малюється в шейдері як штрих (`paths[]`).
- `LabelTool` — клік → поле вводу → `labels[]`; `FxTool` — пензель у fx-маску (`fx[]` з `mask/channel`).
- Інструменти реєструються через `extraTools: TerrainToolDef[]` ядра (`R` ріка, `D` дорога, `T` текст, `F` ефект).
- [ ] Тести: `catmullRom` проходить через контрольні точки; `rasterizePath` з `taper` — ширина на кінці > на початку; шлях поза полотном обрізається; підпис з порожнім текстом не додається. Commit `feat(terrain-world): paths, labels and fx tools`.

### Task 3: Генератор світу

**Files:** Create `lib/utils/terrain/generate/world/{params,heightmap,climate,biomes,rivers,stamps,index}.ts`; Test `lib/utils/terrain/generate/world/__tests__/{determinism,variety,rivers}.test.ts`.

**Interfaces:**
- `randomWorldParams(seed): WorldParams` — рандомізує **усе структурне**: частка суші 0.25–0.7, кількість континентів 1–6 або архіпелаг, октави 3–7, persistence 0.4–0.65, тип рельєфу (континент/острови/пангея/розлом), широта екватора, кількість рік 3–30, увімкнення вулканів/льодовиків.
- `generateWorld({ seed, size, style, params? }): { scene: TerrainScene; masks: MaskSet }` — висоти (fBm + маска континентів) → вологість (вітер + відстань до моря) → біоми (таблиця Віттекера, **без rank-transform**: пропорції визначає рельєф і клімат) → ріки (спуск по висоті з витоків у горах до моря/озера, злиття) → штампи (гори з висоти, ліси з біомів, щільність з params) через `scatterStamps`.
- `structuralMetrics(scene, masks): number[]` — частки матеріалів, кількість штампів по категоріях, кількість/сумарна довжина рік, кількість суходолів, частка берегової лінії.
- [ ] Тести: однаковий seed → байтово однакові маски; 20 seed-ів → ≥ 95% пар з евклідовою відстанню нормалізованих метрик ≥ 0.15; кожна ріка закінчується у воді, висота вздовж ріки не зростає; генерація 1024² < 3 с у node. Commit `feat(terrain-world): world generator with structural variety`.

### Task 4: Анімований шар води в перегляді

**Files:** Create `components/terrain/world/AnimatedWaterLayer.tsx`, `lib/hooks/terrain/useAnimMask.ts`; Modify компонент перегляду карти світу (`components/world/map/…` — місце, де рендериться `imageUrl`; знайти `grep -rn "imageUrl" components/world/map`); Test `components/terrain/world/__tests__/AnimatedWaterLayer.test.tsx`.

- Переюз `createAnimatedFloorRenderer` (`components/battle/map/art/animated-floor-renderer.ts`): `mask` = `anim_url`, `texture` = текстура води стилю; вмикається лише якщо `terrain.animUrl` є; поважає `prefers-reduced-motion`.
- `GET world/view` (через `buildWorldView`) додає `animUrl` карти — дані лише публічні, без масок.
- [ ] Тести: без `animUrl` нічого не рендерить; `getContext('webgl2')` → `null` → нічого, картинка лишається; reduced motion → статичний кадр. Commit `feat(terrain-world): animated water overlay`.

### Task 5: Точки входу в редакторі світу

**Files:** Create `components/terrain/world/{WorldTerrainEditor,GenerateWorldDialog}.tsx`, `lib/hooks/terrain/useWorldTerrainFlow.ts`; Modify `components/world/editor/maps/NewWorldMapDialog.tsx`, `components/world/editor/maps/WorldMapSettings.tsx` (кнопки «Намалювати» / «Згенерувати» поруч із «Завантажити зображення»); Test `lib/hooks/terrain/__tests__/useWorldTerrainFlow.test.tsx`, `components/terrain/world/__tests__/GenerateWorldDialog.test.tsx`.

**Interfaces:**
- `useWorldTerrainFlow({ campaignId, mapId?: string, parentMarkerId?: string })` → `{ open(kind: 'paint' | 'generate'), editorProps, saving }`; нова карта: перше збереження → `bake` → `createWorldMap({ imageUrl, width, height, name })` (наявний `lib/api/world.ts`) → `putTerrainScene` → `postTerrainBake`; `mapId` зберігається в стані, повторне збереження йде в PUT.
- Наявна карта: розмір масок = aspect `WorldMap.width/height`, довша сторона 1024.
- `GenerateWorldDialog`: seed (кнопка «🎲»), стиль, «Ще варіант», превʼю 256 px (генерація у `requestIdleCallback`/воркері), «Відкрити в редакторі».
- [ ] Тести: aspect наявної карти 3:2 → маски 1024×683; повторне збереження нової карти не викликає `createWorldMap` вдруге; «Ще варіант» змінює seed. Commit `feat(terrain-world): paint and generate entry points`.

### Task 6: What's new, help, документація, live

- [ ] `lib/onboarding/whats-new.ts` + `messages/*/whatsNew.json`; help-стаття «Малювання карти світу».
- [ ] `docs/architecture/terrain.md` (розділ «Світ»), `docs/architecture/world-map.md` (посилання), `docs/STATUS.md`.
- [ ] `pnpm cycles`, `pnpm lint:dirs --changed feat/terrain-painter`, `tsc`, повний `pnpm test:run` (один раз).
- [ ] `/simplify` (1 агент), фінальний рев'ю (Opus).
- [ ] Live (Sonnet, `next start`, після «так» власника на preview): намалювати карту з нуля, згенерувати 3 різні seed-и, зберегти, побачити як гравець (тестовий акаунт), анімація води, маркери на місці після перезапікання; скриншоти обох стилів.
- [ ] Злиття в `feat/terrain-painter`, `git worktree remove`.
