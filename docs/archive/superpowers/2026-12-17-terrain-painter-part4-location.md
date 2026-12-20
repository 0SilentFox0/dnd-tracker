# Terrain painter — частина 4: локації. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Вкладені карти (локації) малюються й генеруються як поселення: дороги, ділянки, будівлі з дахами, причали, вода.

**Architecture:** Той самий потік, що у світу (`useWorldTerrainFlow` з `parentMarkerId`), плюс пензель будівель (`buildings[]`, рендер у композиторі ядра як дахи з текстурами) і генератор `lib/utils/terrain/generate/location/` (дороги → ділянки → будівлі). Прототип — `docs/research/terrain-painter-spike/location.html` (v2).

**Tech Stack:** як у частині 1.

**Spec:** `docs/archive/superpowers/2026-12-17-terrain-painter-design.md`; ядро — план частини 1; потік світу — план частини 2 Task 5.

## Global Constraints

- Worktree `../dnd-tracker-terrain-location`, гілка `feat/terrain-location` від `feat/terrain-painter` після злиття ядра. Якщо частина 2 ще не злита — `rasterizePath`/`catmullRom` і `useWorldTerrainFlow` беруться **cherry-pick** відповідних комітів частини 2, а не пишуться вдруге.
- Свої межі: `lib/constants/terrain/materials/location.ts`, `lib/utils/terrain/buildings/`, `lib/utils/terrain/generate/location/`, `components/terrain/location/`, `terrain.location.*`.
- `Building` (тип ядра): `{ id; x; y; w; h; r; shape: 'rect' | 'L' | 'round'; roof: MaterialId; floors?: 1 | 2 | 3; kind?: 'house' | 'hall' | 'tower' | 'temple' | 'dock' | 'wall-tower' }` — визначений у ядрі (частина 1, Task 1).
- Різноманітність: N = 20 seed-ів, ≥ 95% пар різні.
- Будівлі не перекриваються і не стоять на воді/дорозі.

## Review Focus

1. **Будівля перетинає дорогу або воду** після ручного переміщення — пензель відмовляє або зсуває (Task 2: тест колізії).
2. **Генерація для локації з aspect 1:3** (вузька долина) — дороги й ділянки вміщаються, не обрізаються (Task 3).
3. **Поселення без води** — причали не генеруються (Task 3).
4. **Дуже велике місто** (столиця) — кількість будівель ≤ ліміту `TERRAIN_LIMITS`, редактор не гальмує (Task 3: ≤ 1500 будівель, генерація < 3 с).
5. **Пергаментний стиль** — дахи мають `ink`-вигляд, не кольорові (Task 1).

---

### Task 1: Матеріали локацій і дахи

**Files:** Create `lib/constants/terrain/materials/location.ts`; Modify `lib/constants/terrain/index.ts`; Test `lib/constants/terrain/__tests__/location-materials.test.ts`.

- `cobble`, `road-dirt`, `plaza`, `garden`, `field`, `river`, `harbor-water` (`anim`), дахи `roof-thatch|shingle|slate|terracotta|lead|moss|stone` (текстури `public/assets/terrain/textures/roof-*.webp` з частини 5; `ink` — штрихування).
- [ ] Тести: кожен дах має `ink`-вигляд з текстурою пергаменту; усі в `materialsFor('location')`. Commit `feat(terrain-location): location materials and roofs`.

### Task 2: Будівлі — геометрія, пензель, рендер

**Files:** Create `lib/utils/terrain/buildings/{geometry,collide,render-data}.ts`, `components/terrain/location/BuildingTool.tsx`; Test `lib/utils/terrain/buildings/__tests__/*.test.ts`.

**Interfaces:**
- `buildingPolygon(b: Building): [number, number][]`; `collides(b, others, blockers: { masks: MaskSet; waterIdx: number[]; roads: TerrainPath[] }): boolean`.
- `buildingInstances(buildings, style): Float32Array` — дані для інстансованого рендеру дахів у композиторі ядра (`renderer.setBuildings` ядра, частина 1 Task 7): полігон, текстура даху, напрям схилу (гребінь уздовж довшої сторони), тінь.
- `BuildingTool` (`H`): клік — будівля обраного типу/даху, перетяг — розмір, `R`/колесо — поворот, Alt — без прив'язки; відмова з підказкою при колізії.
- [ ] Тести: L-форма — 6 вершин; поворот на 90° міняє bbox; колізія з дорогою/водою/іншою будівлею → `true`; дотик краями (gap 0) → дозволено лише для `wall-tower`. Commit `feat(terrain-location): building geometry, tool and render data`.

### Task 3: Генератор поселень

**Files:** Create `lib/utils/terrain/generate/location/{params,roads,plots,buildings,docks,index}.ts`; Test `lib/utils/terrain/generate/location/__tests__/{variety,determinism,constraints}.test.ts`.

**Interfaces:**
- `randomLocationParams(seed, kind: 'hamlet' | 'village' | 'town' | 'city' | 'capital')` — кількість головних доріг 1–6, тип плану (радіальний/сітка/вздовж ріки/перехрестя), наявність ріки/берега/стіни, площа, щільність, частка садів.
- `generateLocation({ seed, size, style, kind, params? }): { scene; masks }` — дороги (головні → вторинні, L-system/агенти) → ділянки (розбиття кварталів між дорогами) → будівлі (вписані в ділянки з відступом, тип за відстанню до центру) → площа/храм у центрі → причали вздовж берега (лише якщо є вода) → стіна з вежами (town+).
- [ ] Тести: детермінізм; різноманітність 20 seed-ів; жодна будівля не колізить (`collides`); без води → 0 `dock`; aspect 1:3 — усі будівлі в межах; `capital` ≤ 1500 будівель і < 3 с. Commit `feat(terrain-location): settlement generator`.

### Task 4: Точки входу, документація, live

**Files:** Create `components/terrain/location/{LocationTerrainEditor,GenerateLocationDialog}.tsx`; Modify місце створення вкладеної карти з маркера (`components/world/editor/maps/NewWorldMapDialog.tsx` з `parentMarkerId`).

- [ ] Кнопки «Намалювати» / «Згенерувати поселення» для вкладеної карти; діалог: тип поселення, seed, стиль, «Ще варіант».
- [ ] Тести діалогу (тип → params, «Ще варіант» → новий seed).
- [ ] `docs/architecture/terrain.md` («Локації»), `docs/STATUS.md`; whats-new + help.
- [ ] `pnpm cycles`, lint, `tsc`, повний `pnpm test:run` (один раз), `/simplify`, рев'ю (Opus).
- [ ] Live (після «так» на preview): маркер на світовій карті → «Згенерувати поселення» (село/місто/столиця, обидва стилі) → правка будівель → збереження → вхід героями у вкладену карту.
- [ ] Злиття в `feat/terrain-painter`, `git worktree remove`.
