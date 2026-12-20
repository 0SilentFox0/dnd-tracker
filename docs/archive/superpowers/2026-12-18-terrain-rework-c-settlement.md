# Terrain rework C — поселення (локації): план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Ревізія 2026-12-18 (атласний поворот, спека `2026-12-18-terrain-atlas-look-design.md`).** Поселення отримує **два вигляди однієї моделі**: «Схема» — прототип згори (Task 1–12 без змін по суті) і «Мальований» — планометрична ¾ коса проєкція з процедурними 2,5D-будинками й мальованими спрайтами `st-*` (нові Task 14–18). Порядок виконання: **1–12 → 14–18 → 13** (фінальна перевірка й повний прогін тестів — останніми, бо це кінець епіка). Що змінилось у тексті: цей блок; рішення 10; Review Focus 6; Task 14–18; у Task 13 — перевірка обох виглядів; відкриті питання 6–7 (з рішень власника спеки 3–5). Задачі 1–12 не переписувались — мальований вигляд підключається через вигляд сцени й окремий художник, не змінюючи схему. Ассети — `REQUEST-settlement-sprites.md`; до їх появи мальований вигляд малює дерева/реквізит процедурними художниками прототипу.

**Goal:** вкладена карта маркера (локація) генерується й редагується як поселення прототипу `world-proto/location.html` v2: вулиці, ділянки, будинки з текстурними дахами й тінями, мури з вежами й брамами, поля, сади, дерева, мости, пристані, човни, декор, картуш і компас, анімована вода — у редакторі, у прев'ю генератора, у запіканні й у гравців; палітра об'єктів з примарами й причиною відмови; пензель ґрунту останнім.

**Architecture:** нове поле сцени `scene.settlement` (модель прототипу в «одиницях поселення» su = пікселі прототипу) замість SDF-будівель. Чистий генератор `build()` → `lib/utils/terrain/generate/settlement/`, чиста логіка редагування (`validate`, фабрики, `commit`, гумка) → `lib/utils/terrain/settlement/`. Рендер — Canvas2D-порт `paintBase`/`paintTop` у `lib/utils/canvas/terrain/settlement/`, який `TerrainRenderer` використовує як прохід для `mode: 'location'`: GL-шейдер води прототипу на весь кадр + текстура Canvas2D-вмісту (вода вирізана) + віньєтка. Тому `useTerrainRender`, viewport, прев'ю генератора, `bakeTerrainImage` і `saveTerrain` лишаються спільними. Редактор локації — `SettlementEditor` через `TerrainEditorMount` (два extra-інструменти, панель палітри з відрендереними мініатюрами, оверлей примари, `mount.onKey` для R/V/G/Esc).

**Tech Stack:** Next.js 16, React 19, TS strict, Canvas2D + WebGL2 (`gl.ts`), Vitest (happy-dom для компонентів), next-intl.

**Spec:** `docs/archive/superpowers/2026-12-18-terrain-rework-design.md` (частина C, «Порядок, плани, ролі», «Ризики»). Еталон: `/Users/silentfox/Work/terrain-src/world-proto/location.html` (рядки: rng/шум 61–65, геометрія 68–82, текстури дахів 86–92, `build()` 97–457, `cityName` 458, `partsOf`/`planesOf` 461–478, `STY` 481–499, `groundLayer` 502–530, поля 533–556, дороги/стежки 558–580, вода 583–601, мости/пристані/човни 604–651, дахи 654–728, купол…`drawBuilding` 730–780, дерева 782–816, фонтан/ятка/колесо/вітряк 818–840, мур/вежі/брама 842–878, GL-вода 881–966, двір/площа/декор 971–1000, `paintBase` 1002–1036, `paintTop` 1038–1092, `stripM`/`applyStyle`/`render` 1094–1111, картуш і компас 1112–1121, редактор 1124–1465; `parts/{render,editor}.js` — ті самі блоки окремими файлами). Сервер еталона: `cd /Users/silentfox/Work/terrain-src/world-proto && python3 -m http.server 8765` → `http://127.0.0.1:8765/location.html`. Уроки B: `docs/archive/superpowers/HANDOFF-terrain-rework-c.md`. Архітектура: `docs/architecture/terrain.md`.

## Відкриті питання до власника

Не блокують: виконавці йдуть за типовим рішенням, власник може змінити до відповідної задачі.

1. **Хутір і столиця** (у прототипі їх нема). Типово: `hamlet` = `village` з лімітами дворів ×0,5 (передній ряд ≤ 31, задній ≤ 35), гілок 3–4, поля 5–8, садиби 1–2, без церкви з імовірністю 0,5; `capital` = `city` з `Rw = 460`, п'ятим кільцем `[31, 1.0]` (решта кілець ×0,9), `minA ×0,85`, 5 брам, розмір «Великий». (Task 3)
2. **Розмір поселення.** Типово: вибір довгої грані «Малий 1000 / Середній 1400 / Великий 2000» su, аспект = аспект карти; нова вкладена карта отримує аспект 7:5 (як прототип 1400×1000). Типовий розмір: хутір — Малий, село/містечко — Середній, місто/столиця — Великий. (Task 1, Task 6)
3. **Назви.** Типово: склади прототипу в `messages/uk` (14 префіксів, по 5 суфіксів на тип), англійські склади в `messages/en`; назва й підпис («Село»/«Місто») розв'язуються в мову ДМ під час генерації і зберігаються рядками в моделі (як підписи карти: зміна мови їх не перекладає). (Task 6)
4. **Інструмент ріки в локації.** Типово: немає (у прототипі й спеці C4 його нема); вода — з генератора та, у C6, пензлем ґрунту `river`/`harbor-water`. Нинішні світові інструменти «Ріка»/«Дорога» з редактора локації прибираються (дорога — пункт палітри). (Task 10)
5. **Вода в гравців.** Типово: анімаційна маска ≤ 512 px, R = «видима вода» (вода мінус мости/пристані/човни), шар гравця малює воду непрозоро лише там. Якщо в браузері навколо човнів буде помітний ореол — альтернатива: 1024 px (більший `anim_url`, egress). (Task 8)
6. **Проєкція й будинки мальованого вигляду** (спека, рішення 3–4). Типово: планометрична ¾ коса (`OBLIQUE_LIFT = 0,7`, план незмінний), будинки процедурні 2,5D з моделі; спрайти `st-*` — дерева, реквізит, човни, вітряки. Якщо власник обере **спрайтові будинки**: Task 15 додає `drawBuildingSprite` (категорія за `kind` + клас розміру за площею основи S/M/L, орієнтація — найближча з 2 до кута будинку + дзеркало, без обертання зображення), процедурний `drawBuildingOblique` лишається для складних основ (крила, апсиди) і відсутніх категорій; хіт-тест — силует спрайта. (Task 14–17)
7. **Типовий вигляд нового поселення** (спека, рішення 5). Типово: «Мальований», щойно Task 16 пройде браузерний крок; до того й для старих сцен без `stampLook` — «Схема». (Task 14)

## Global Constraints

- Еталонні числа, кольори, порядок малювання й порядок викликів RNG беруться з прототипу **дослівно**. Єдина адаптація — масштаб: модель живе в su (піксель прототипу), рендер множить на `k = scene.size.w / settlement.w`. Будь-яке інше відхилення — лише із записом у ledger (`.superpowers/sdd/2026-12-18-terrain-rework-c-settlement/progress.md`) і причиною.
- Генератор детермінований від `seedKey + '|' + protoType` (`hashSeed` прототипу) і `W×H` в su; той самий `seedKey` у прототипі (поле «Seed») дає ту саму модель — це перевіряє golden-тест Task 2/3.
- Бій і світ не змінюються ні візуально, ні поведінково (їхні тести зелені без правок, окрім явно названих у задачах).
- Не чіпати `scripts/terrain/stampgen/*`, каталог штампів, `components/world/*`, `world-atlas.css` (чужі незакомічені зміни); `git add` лише своїх файлів.
- UI — HUD-кіт/DS, суцільні фони, інструменти й палітра — **мініатюри, відрендерені тим самим художником, з підписами** (`SwatchTile`), не абстрактні іконки; обмеження «де можна ставити» — у самому інструменті (примара + причина).
- Тексти — ключі `terrain.location.*` у `messages/{uk,en}/terrain.json`; кирилиця в коді заборонена (включно з назвами поселень — склади в messages); нові коментарі лише англійською й лише «чому».
- Файли ≤ 500 рядків (`lib/__tests__/file-size.test.ts`; `renderer.ts` уже 486 — гілку локації тримати в `settlement/pass.ts`, у рендерері ≤ 15 рядків делегування); імпорти `@/…`; `lib/utils` не імпортує `lib/server`; компоненти не імпортують `@/lib/api/*`.
- Тести — по одному процесу: `pnpm test:related <files>` / `pnpm test:run <file>`; повний `pnpm test:run` і `tsc` — лише в Task 13. Лінт: `pnpm exec eslint --fix <files>`.
- Виконавці (Sonnet, один на задачу) не запускають білд/сервер/браузер. Браузерні кроки робить контролер, скріни — `/Users/silentfox/Work/terrain-src/audit-2026-12-18/steps/C<N>-*.png` поруч зі скріном прототипу того ж сценарію (той самий seed-рядок, тип, опції). Кожен видимий зріз закінчується браузерним кроком **до** наступної задачі.
- Нічого не пушити; коміти в `feat/terrain-painter`.

## Рішення (зафіксовані в плані)

1. **Одиниці.** `scene.size` — як у світу (довга грань 4096, аспект карти; `worldSceneSize`). Модель — `scene.settlement` з власними `w,h` у su; `settlementScale(scene) = scene.size.w / settlement.w`. Інструменти переводять точку сцени в su діленням на `k`. Маски (лише C6) — `worldMaskSize`.
2. **Модель = об'єкти прототипу 1:1** + `id: number` (унікальний, лічильник `settlement.nextId`), необов'язкові `g` (група вставки) і `u: 1` (поставлено користувачем). Колекції незмінні: кожна правка створює новий масив лише для змінених колекцій (structural sharing) — і undo, і перевірка «що перемальовувати» йдуть за посиланнями. Числа округлені до 0,1 (`roundSettlement`) на виході генератора й при `commit`. Функції узбережжя (`toLocal/toWorld/coastV`) не зберігаються — зберігаються параметри `{side, base, amp, off, len, pts}`, функції відновлює `coastFns(settlement)` з шуму `makeNoise(mulberry32(hashSeed(seedKey+'|'+protoType)))`.
3. **Рендер.** `TerrainRenderer` для `mode: 'location'` делегує в `SettlementPass`: (a) GL-вода — `FS` прототипу дослівно (881–931), текстури `uM` (R = вода, G = blur 14, B = blur 50), `uF` (течія, blur 5), `uT` = `sea-floor-1`, будуються на CPU в su; (b) Canvas2D-вміст (`paintBase` → `paintTop`, вода вирізана `destination-out`) кешується в позаекранному полотні з `contentRes = min(2, 4096 / max(W,H))` px/su і вивантажується як текстура (premultiplied, blend `ONE, ONE_MINUS_SRC_ALPHA`); (c) віньєтка прототипу (`applyStyle`, 1095) у композитному шейдері. `paintBase` перемальовується лише коли змінились «базові» колекції (`fields, roads, paths, yards, lots, plazas, greens, river, coast, ponds, cityPoly, castle, stalls`, стиль, ґрунт C6), `paintTop` — на кожну зміну. **Різкість при зумі:** якщо `view.zoom·k > contentRes·1.25`, через 150 мс без змін виду видима область перемальовується у вікно розміру полотна з власною трансформацією (під час панорамування — масштабований кеш). Запікання (`readPixels`) малює вміст заново в роздільності кроку, вода — з `time = BAKE_TIME`.
4. **`ctx.filter`** (тіні 2,6/1,8 px, підготовка текстур дахів, розмиття текстур води) — через `canvasFilterSupported()`; без підтримки (Safari) — CPU: `gaussBlur` з `lib/utils/terrain/world/blur.ts` по альфі шарів тіні / каналах води, кольорові матриці `saturate/brightness` (як `world/tint.ts`) для дахів.
5. **RNG рендера** — потоки прототипу: `rnd = mulberry32(hashSeed('r'+seedKey))` у `paintBase`, шум ґрунту `hashSeed('g'+seedKey)`, `hashSeed('t'+seedKey)` у `paintTop`. `mulberry32` з `lib/utils/common/rng.ts` = `mulberry` прототипу (перевіряється тестом). Ятки ринку прототип рахує ліниво в `paintBase` — у порті їх рахує генератор окремим потоком `hashSeed('s'+seedKey)` (ledger: відхилення лише в позиціях яток).
6. **Генератор портується цілим** у Task 2–3, а не «вулиці й будинки» окремо: поля, спецбудівлі, дерева й вода споживають той самий потік `R` у середині `build()`, частковий порт розійшовся б із прототипом. Вертикальні зрізи — у рендері (Task 4–7) і редакторі (Task 9–11).
7. **Редактор.** Інструменти `settlement-place` (`B`, палітра) і `settlement-erase` (`E`); `G` (клік/група), `R` (+90°, `Shift+R` +15°), `V` (наступний варіант), `Esc` (скасувати протяг лінії) — через нове `mount.onKey(e, api) → boolean`, яке ядро викликає **перед** своїми клавішами. Примара — `TerrainToolDef.onHover` + оверлей-полотно розміру bbox примари; причина відмови — ключ `terrain.location.reason.*` (чип біля курсора + рядок у панелі). Undo — ядро (`updateScene`), груповий мазок = **один** крок через нове `updateScene(patch, { before })`. Бюджет історії ядра (64 МБ, `JSON.stringify`) при моделі 200–300 КБ дає ≈ 80 кроків — як прототип.
8. **Гравці.** Анімаційна маска поселення (≤ 512 px): R = видима вода, G/B = вектор течії (128 = 0), A = маркер формату: 150 = поселення/кольоровий, 50 = поселення/пергамент (світ 200–203/100–103, легасі 255 — без змін). Шар гравця відновлює blur 14/50 з R на CPU і малює той самий `FS` води з альфою R.
9. **Видалення старого** (C1): `scene.buildings`/`Building`, `buildingSchema`, `lib/utils/terrain/buildings/`, `generate/location/`, `buildings-pass.ts`, `building-shaders.ts`, `roof-images.ts`, `BuildingTool`, `BuildingSettingsPanel`, `useBuildingSelection`, `useBuildingSettings`, `renderer.setBuildings`, дах-матеріали `roof-*` у `materials/location.ts` (якщо `grep` не знайде інших споживачів). Ґрунтові матеріали локації лишаються для C6.
10. **Два вигляди (ревізія).** Вигляд — `scene.stampLook` (`'schematic' | 'painted'`, те саме поле, що в світу; схема дозволяє його і для `location`). Модель, генератор, валідація, інструменти, маски C6, вода й анімаційна маска — **спільні**; різниться лише художник `paintTop` (і палітра ґрунту в `paintBase`). Мальований: план незмінний, вертикалі вгору з `OBLIQUE_LIFT = 0,7` (ht прототипу → su висоти через `HT_SU = 14`), південні стіни + підняті площини дахів прототипу, тіні — шар прототипу; «стоячі» об'єкти одним списком за `y` основи, мур різаний на сегменти ≤ 40 su. Світло NW (`LDIR` прототипу). Хіт-тест і примара в мальованому — за силуетом (основа ∪ основа − підйом), найближчий до глядача — більший `y` основи. Запікається вибраний вигляд.

**Що перевикористовується:** `TerrainEditor`/`TerrainEditorMount`/`useTerrainEditor` (історія, збереження, dirty, `onHover`, `cursor`, оверлей), `useTerrainRender` + viewport (A3), `renderTerrainPreview` і `GenerateTerrainDialog` (A5, `GenerateTerrainParams`), `useWorldTerrainFlow` + `useTerrainEntryFlow` + `TerrainEntryHost` (вкладена карта з маркера), `bakeTerrainImage`/`useTerrainBake`/`saveTerrain`, `encodeMaskPng`/`decodeMaskPng`, `TerrainMapAnimLayer` (вибір шару за A), `gaussBlur`, `mulberry32`, `gl.ts`, `subscribe`, `useReducedMotion`, `SwatchTile`, `PanelSection`, `HudSegmented`, `Slider`/`SelectField`/`SwitchField`, ґрунтові матеріали `materials/location.ts`, core-пензель маски (C6). **Нове** лише там, де прототип не має аналога в коді: модель поселення, порт генератора, Canvas2D-художник, прохід поселення в рендерері, логіка палітри/валідації.

## Review Focus

1. **Крайній аспект і малий розмір** (вкладена карта 3:1 / 1:3, «Малий» 1000 su) — генератор не виходить за межі, цикли спроб обмежені, картуш не обрізається → тест у Task 2 і Task 3 (`generateSettlement` на 2000×667 і 667×2000 для кожного типу: усі будинки в `[0,W]×[0,H]`, час < 2 с) і Task 1 (`settlementSize`).
2. **Найбільша модель зберігається** (столиця з рікою, узбережжям, муром) — схема приймає, JSON < 600 КБ після `roundSettlement`, повторне відкриття = та сама модель → тест у Task 1 (схема на згенерованій столиці з Task 3 як фікстурі — Task 3 Step 1 додає цей кейс) і живий крок Task 6.
3. **Груповий мазок і undo** — мазок «Хати (мікс)» у режимі «Група» з десятком вставок, що зрізали дерева, скасовується **одним** `Ctrl+Z`, дерева повертаються → тест у Task 10.
4. **Відмова з причиною** — постановка за межею, на воді, на дорозі, у полі, на мурі, на зайнятому місці; пристань/водяний млин далеко від води → `needWater`; примара червона, `commit` не відбувається, `Alt` (force) ставить попри причину (крім `needWater`) → тести у Task 9 (`validate`, `makeBundle`) і Task 10 (інструмент).
5. **Стара сцена локації** (`buildings[]`, матеріали, без `settlement`) і локація без WebGL2/з reduced motion у гравця → відкривається порожнім поселенням того ж розміру; гравець бачить запечену картинку / статичний кадр → тест у Task 1 (`normalizeLocationScene`), Task 6 (flow) і Task 8 (шар гравця).
6. **Перемикання вигляду нічого не зсуває і не губить** — та сама модель до й після, undo не отримує кроку від перемикача (вигляд — `updateScene(..., { undoable: false })`), гумка/постановка в мальованому працюють за тими ж координатами su; клік по даху високої будівлі, що перекриває будинок позаду, бере передню → тести Task 14 (`pickStanding`) і Task 18.

---

### Task 1: Модель поселення, схема, геометрія

**Files:**
- Modify: `types/terrain.ts` (`Settlement` і типи об'єктів, `TerrainScene.settlement?`), `lib/schemas/terrain.ts` (`settlementSchema`, ліміти), `lib/constants/terrain/` → Create `lib/constants/terrain/settlement.ts`
- Create: `lib/utils/terrain/settlement/{rng,geometry,parts,scene}.ts`
- Test: `lib/utils/terrain/settlement/__tests__/{rng,geometry,parts,scene}.test.ts`, `lib/schemas/__tests__/terrain-settlement.test.ts`

**Interfaces — Produces:**
```ts
// types/terrain.ts — shapes are the prototype objects (build 97–457, editor 1193–1304) plus id/g/u
export type Pt = [number, number];
export type RoofKind = 'terracotta' | 'slate' | 'shingle' | 'thatch' | 'lead' | 'moss' | 'stone';
export type SettlementKind = 'hamlet' | 'village' | 'town' | 'city' | 'capital';
interface Tag { id: number; g?: number; u?: 1 }
export interface SWing { c: number; ww: number; wl: number; sd: 1 | -1; hip: boolean }
export interface SPart { x: number; y: number; w: number; h: number; a: number; hip?: boolean; pyr?: boolean; cut?: boolean; rk?: RoofKind; ht?: number }
export interface SBuilding extends Tag { x; y; w; h; a: number; kind: 'house'|'barn'|'shed'|'church'|'cathedral'|'dome'|'keep'|'hall'; rk: RoofKind; tone: number; tint: string; ox: number; oy: number; ps: number; hip: boolean; pyr?: boolean; ht: number; chim: boolean; chimS: [1|-1, 1|-1]; chim2?: true; chimBig?: true; dorm: 0|1; wear: boolean; wings: SWing[]; parts?: SPart[]; pre?: { t:'butt'; x; y; a; w; h }[]; post?: ({ t:'apse'; x; y; a; r; rk: RoofKind } | { t:'cone'; x; y; r; rk: RoofKind })[]; pillars?: true; awning?: { col: string; f: 1|-1 }; r?: number }
export interface SRoad extends Tag { pts: Pt[]; w: number; kind: 'dirt'|'street'; outside?: true }
export interface SPathLine extends Tag { pts: Pt[]; w: number; apron?: true }
export interface SYard extends Tag { x; y; w; h; a: number; churchyard?: true; dirt?: true; fill?: string }
export interface SLot extends Tag { poly: Pt[]; kind: 'ward'|'lot'|'park'|'yard'|'bailey'; tone?: number }
export interface SField extends Tag { poly: Pt[]; a: number; kind: 'plough'|'wheat'|'green'|'flax'|'orchard'; hay: boolean }
export interface STree extends Tag { x; y; r: number; sp: 'oak'|'birch'|'poplar'|'pine'|'willow'|'bush'|'fruit'; j: number }
export interface SBridge extends Tag { x; y; a; w; l: number }
export interface STower extends Tag { x; y; r: number; roof?: 'slate'|'terra'; cone?: boolean; castle?: true; free?: true }
export interface SGate extends Tag { x; y; a: number; path?: Pt[]; ext?: Pt[] }
export interface SDecor extends Tag { t: 'well'|'hay'|'wheel'|'windmill'|'grave'|'sign'|'barrel'|'forge'; x; y: number; a?: number; s?: number }
export interface SDock extends Tag { a: Pt; b: Pt; w: number }
export interface SBoat extends Tag { x; y; a; len: number; sail?: boolean; hue?: number; ship?: true }
export interface SStall extends Tag { x; y; w; h; a: number; col: string }
export interface SettlementCoast { side: 0|1|2|3; base: number; amp: number; off: number; len: number; pts: Pt[] }
export interface Settlement {
    w: number; h: number;                       // su
    seedKey: string; kind: SettlementKind; opts: { wall: boolean; river: boolean; coast: boolean };
    biome: 'savanna-grass-1' | 'jungle-floor-2';
    name: string; subtitle: string;             // resolved at generation (owner question 3)
    nextId: number;
    roads: SRoad[]; paths: SPathLine[]; houses: SBuilding[]; yards: SYard[]; lots: SLot[]; fields: SField[];
    trees: STree[]; ponds: Pt[][]; bridges: SBridge[]; towers: STower[]; gates: SGate[]; decor: SDecor[];
    docks: SDock[]; boats: SBoat[]; plazas: Pt[][]; greens: { id: number; x: number; y: number; r: number }[]; stalls: SStall[];
    river: { pts: Pt[]; w: number } | null; coast: SettlementCoast | null;
    wallPoly: Pt[] | null; cityPoly: Pt[] | null; gateIdx: number[]; castle: { poly: Pt[]; c: Pt } | null;
    hallId: number | null; center: Pt; rw: number;
    uyards: SYard[]; uplazas: { id: number; g?: number; u?: 1; poly: Pt[] }[]; ubaileys: { id: number; g?: number; u?: 1; poly: Pt[] }[];
    uwalls: (Tag & { run: Pt[] })[]; ugates: SGate[]; utowers: STower[];
}
// TerrainScene: + settlement?: Settlement   (Building/buildings stay until Task 6)

// lib/constants/terrain/settlement.ts
export const ROOFS: readonly RoofKind[] = ['terracotta','slate','shingle','thatch','lead','moss','stone'];
export const ROOF_FALLBACK: Record<RoofKind, string>;            // prototype FALLBACK (87)
export const ROOFSETS: Record<'village'|'town'|'city', RoofKind[]>; // prototype 95
export const SETTLEMENT_SIZES = { small: 1000, medium: 1400, large: 2000 } as const;
export type SettlementSizeId = keyof typeof SETTLEMENT_SIZES;
export const DEFAULT_SETTLEMENT_SIZE: Record<SettlementKind, SettlementSizeId>; // hamlet small, village/town medium, city/capital large
export const DEFAULT_NEW_LOCATION_ASPECT = { w: 7, h: 5 };
export const SETTLEMENT_TEXTURES = { savanna: 'savanna-grass-1', jungle: 'jungle-floor-2', sea: 'sea-floor-1' } as const; // /assets/textures/<n>.webp; roofs /assets/terrain/textures/roof-<rk>.webp
export const protoType = (k: SettlementKind): 'village'|'town'|'city' => k === 'hamlet' ? 'village' : k === 'capital' ? 'city' : k;

// settlement/rng.ts — hashSeed (61) and makeNoise (63–65) verbatim; mulberry32 re-exported from lib/utils/common/rng
export function hashSeed(s: string): number;
export interface ProtoNoise { (x: number, y: number): number; fbm(x: number, y: number, o?: number): number }
export function makeNoise(r: () => number): ProtoNoise;
// settlement/geometry.ts — 68–82 and 1134–1151 verbatim: area, orient, centroid, clipHalf, insetConvex, pip, bbox, longestEdge,
//   rectCorners, distPoly, nearestIdx, segInt, catmull, offsetLine, oct, closed, polyD, satOverlap, samples
// settlement/parts.ts — partsOf (461–468), planesOf (469–478)
// settlement/scene.ts
export function settlementSize(choice: SettlementSizeId, sceneSize: { w: number; h: number }): { w: number; h: number }; // long edge = choice, aspect = scene, rounded
export function settlementScale(scene: TerrainScene): number;    // scene.size.w / settlement.w (1 without settlement)
export function emptySettlement(size: { w: number; h: number }, seedKey: string, kind?: SettlementKind): Settlement; // stripM (1094) shape: all collections empty, no water, name ''
export function emptyLocationScene(size: { w: number; h: number }, seed: number): TerrainScene; // emptyScene('location', …, 'grass') + settlement = emptySettlement(settlementSize('medium', size), String(seed))
export function normalizeLocationScene(scene: TerrainScene): TerrainScene; // has settlement → as is (by reference); else emptyLocationScene(scene.size, scene.seed) keeping style
export function roundSettlement(s: Settlement): Settlement;      // every finite number → Math.round(v*10)/10 (ids, nextId, enums untouched)
export function coastFns(s: Settlement): { toLocal(x: number, y: number): Pt; toWorld(u: number, v: number): Pt; coastV(u: number): number } | null; // 116–119, noise from seedKey+protoType
```
Схема: `settlementSchema` — `z.object` з тими самими полями; ліміти `TERRAIN_LIMITS.settlementItems = 20000` на колекцію, `pts ≤ 5000`, рядки ≤ 64 (`name` ≤ 80); `mode === 'location'` може мати `settlement`, інші режими — ні (`superRefine`).

- [ ] **Step 1: Failing tests:**
  - `rng.test.ts`: `hashSeed('alpha|village')` і `hashSeed('r42')` дорівнюють значенням, порахованим кодом прототипу (вписати числа, отримані запуском рядка 61 у `node -e`); перші 5 значень `mulberry32(hashSeed('alpha'))` = прототипна `mulberry` (рядок 62) — тобто наявний `mulberry32` еквівалентний; `makeNoise(mulberry32(1)).fbm(3.3, 7.1, 4)` = значення прототипу (±1e-12).
  - `geometry.test.ts`: `insetConvex` квадрата 10×10 на 2 → площа 36; на 6 → `null`; `clipHalf` по діагоналі ділить площу навпіл; `satOverlap` двох квадратів, що торкаються ребром (gap 0) → `false`, перекриття 0,1 → `true`; повернутий на 45° квадрат біля кута іншого без перетину → `false`; `catmull` з двох точок повертає точки на відрізку й останню точку; `samples(квадрат 14, 7)` містить центроїд і всі вершини.
  - `parts.test.ts`: будинок з одним крилом → 2 частини, друга `cut: true`, кут `a ± π/2`; `planesOf` hip → 4 площини, gable → 2, pyr → гребінь нульової довжини; `b.parts` повертається як є.
  - `scene.test.ts`: `settlementSize('medium', {w:4096,h:2926})` → `{w:1400,h:1000}`; `('large', {w:1365,h:4096})` → `{w:667,h:2000}`; `emptyLocationScene` має `mode 'location'`, `materials: []`, усі колекції порожні; `normalizeLocationScene` сцени з `buildings:[…]`, `materials:['cobble']` без `settlement` → порожнє поселення, той самий `size`/`seed`/`style` (Review Focus 5); сцена з `settlement` — та сама за посиланням; `roundSettlement` округлює `x: 1.234 → 1.2` у вкладених `pts`, не чіпає `id`; `coastFns` повертає `null` без узбережжя.
  - `terrain-settlement.test.ts`: `emptyLocationScene` проходить `terrainSceneSchema`; `settlement` у `mode:'world'` → помилка; 20001 будинок → помилка.
- [ ] **Step 2: Run** `pnpm test:run lib/utils/terrain/settlement lib/schemas/__tests__/terrain-settlement.test.ts` → FAIL.
- [ ] **Step 3: Implement** (порт дослівний, лише типи й форматування; `ProtoNoise` — функція з властивістю `fbm`).
- [ ] **Step 4: Run** → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement model, schema and geometry kernel`.

### Task 2: Golden-харнес і генератор — каркас, вода, село

**Files:**
- Create: `scripts/terrain/settlement-golden.mjs` (Node: читає `location.html` за шляхом-аргументом, вирізає `<script>` рядки 55–468 (rng…`partsOf`), підміняє `cityName` на повернення індексів, задає `W,H`, ганяє `build(o)` для кейсів і пише JSON)
- Create: `lib/utils/terrain/generate/settlement/{context,water,along,village,index}.ts`, `.../__tests__/fixtures/proto-golden.json`
- Test: `lib/utils/terrain/generate/settlement/__tests__/{golden,village}.test.ts`

**Interfaces:**
- Consumes: Task 1 (`hashSeed`, `makeNoise`, `mulberry32`, geometry, `partsOf`, `ROOFSETS`, `protoType`).
- Produces:
  ```ts
  // context.ts — the closure of build() (98–111, 146–157) as an explicit object; ids assigned in creation order
  export interface GenCtx {
      W: number; H: number; LL: number; isV: boolean; isC: boolean; o: GenOpts;
      R(): number; rr(a: number, b: number): number; pick<T>(a: readonly T[]): T; ri(a: number, b: number): number; N: ProtoNoise;
      blocked(x: number, y: number): boolean; markCircle(x, y, r: number): void; markLine(pts: Pt[], w: number): void; markPoly(p: Pt[]): void; polyFree(p: Pt[], step?: number): boolean;
      M: Settlement; cx: number; cy: number; id(): number;
      mkB(x, y, w, h, a: number, kind: SBuilding['kind'], rk: RoofKind, extra?: Partial<SBuilding>): SBuilding; addWings(b: SBuilding, sd: 1|-1, chance: number, fit: ((q: Pt[]) => boolean) | null): void;
      inWater(x: number, y: number, m?: number): boolean; inCoast(x: number, y: number): boolean;
  }
  export interface GenOpts { seedKey: string; kind: SettlementKind; w: number; h: number; wall: boolean; river: boolean; coast: boolean; clear?: boolean }
  export function createGenCtx(o: GenOpts): GenCtx; // R = mulberry32(hashSeed(seedKey+'|'+protoType(kind))), N = makeNoise(R), biome draw (103), cx/cy (104)
  // water.ts — coast (113–126), river (128–142), waterworks (360–375), bridgesFor (378–379)
  // along.ts — roadPath (144), placeAlong (158–185), fieldQuad/placeFields (188–200), placeFarmsteads (201–214)
  // village.ts — 216–278 (+ L2 279)
  export function buildVillage(g: GenCtx): void;
  // index.ts
  export function generateSettlementRaw(o: GenOpts): Settlement & { nameParts: { prefix: number; suffix: number } }; // unrounded; town/city throw "not implemented" until Task 3
  ```
  `M.houses` тощо — масиви `Settlement`; кожен об'єкт отримує `id` у момент створення (`g.id()`), що не впливає на `R`. Перехресні посилання прототипу (`M.hall` — об'єкт) → `hallId`.

  Golden JSON на кейс: `{ counts: {houses, roads, paths, yards, lots, fields, trees, ponds, bridges, towers, gates, decor, docks, boats, plazas, greens}, houses: перші 5 {x,y,w,h,a,kind,rk,wings:n}, roadsHead: перший road {w,kind,n,pts[0],pts[last]}, sums: {hx: Σx будинків, tx: Σx дерев, fx: Σ x першої вершини полів}, name: {prefix, suffix}, biome, river: {n, w} | null, coastSide }`. Кейси: `alpha`/`42`/`mill` × `village` 1400×1000 з `{wall:true, river:true, coast:false}` і `{river:false, coast:true}`; `town`/`city` — ті самі сіди з `{wall,river}` і `{wall,river,coast}` (Task 3 вмикає їх у тесті); плюс `village` 1000×720.

- [ ] **Step 1:** написати `settlement-golden.mjs`, згенерувати фікстуру: `node scripts/terrain/settlement-golden.mjs /Users/silentfox/Work/terrain-src/world-proto/location.html > lib/utils/terrain/generate/settlement/__tests__/fixtures/proto-golden.json` (у фікстурі — лише числа й латиниця).
- [ ] **Step 2: Failing tests:** `golden.test.ts` — для кожного кейсу `village` `generateSettlementRaw` дає той самий підсумок, що фікстура (числа ±1e-6, лічильники рівно; town/city — `it.todo` до Task 3). `village.test.ts`: детермінованість (той самий seed → `toEqual`); інший seed → інша модель; жоден будинок (`partsOf` + `rectCorners`) не на воді (`inWater` центру false); усі будинки в межах `[0,W]×[0,H]`; 2000×667 і 667×2000 — у межах, < 2 с (Review Focus 1); `kind: 'hamlet'` поки = `village` (Task 3 змінює).
- [ ] **Step 3: Run** `pnpm test:run lib/utils/terrain/generate/settlement` → FAIL.
- [ ] **Step 4: Implement** (порт рядок-у-рядок, порядок викликів `R` не змінювати; `cityName` (458) повертає індекси складів).
- [ ] **Step 5: Run** → PASS (village golden — рівно); eslint.
- [ ] **Step 6: Commit** `feat(terrain): settlement generator — context, water, village (golden vs prototype)`.

### Task 3: Генератор — містечко, місто, спецбудівлі, дерева, хутір і столиця

**Files:**
- Create: `lib/utils/terrain/generate/settlement/{town,wards,specials,trees,kinds,stalls}.ts`
- Modify: `lib/utils/terrain/generate/settlement/index.ts`
- Test: `.../__tests__/{golden,town,kinds}.test.ts`, `lib/schemas/__tests__/terrain-settlement.test.ts` (кейс столиці)

**Interfaces:**
- Consumes: Task 2 `GenCtx`, `along.ts`, `water.ts`.
- Produces:
  ```ts
  // town.ts — 281–357 (walls ring, Voronoi cells, gates + roads, ward loop, outside rows, fields, farmsteads, bridges, windmill)
  export function buildTown(g: GenCtx, k: KindParams): void;
  // wards.ts — splitLots (380–384), rectFromPoly (385–391); specials.ts — parkTrees, market_hall, special_cathedral, special_dome, special_castle (392–431)
  // trees.ts — forest scatter (433–452)
  // kinds.ts — owner question 1
  export interface KindParams { protoType: 'village'|'town'|'city'; houseCap: number; rearCap: number; branches: [number, number]; fields: [number, number]; farmsteads: [number, number]; churchP: number; rw?: number; extraRing?: [number, number]; ringScale?: number; minAScale: number; gates?: number }
  export const KIND_PARAMS: Record<SettlementKind, KindParams>; // village/town/city = prototype values exactly
  // stalls.ts — Decision 5: paintBase 1028–1031 logic with rnd = mulberry32(hashSeed('s'+seedKey))
  export function marketStalls(M: Settlement): SStall[];
  // index.ts
  export function generateSettlement(o: GenOpts): { settlement: Settlement; nameParts: { prefix: number; suffix: number } }; // raw → clear? stripM (1094) keeping river/coast/ponds → stalls → roundSettlement
  ```
- [ ] **Step 1: Failing tests:** `golden.test.ts` — town/city кейси увімкнені (рівно з фікстурою). `town.test.ts`: `wallPoly` має 26 (town) / 30 (city) вершин; брам 3/4; є рівно один `cathedral` і (якщо знайшлась клітинка) `keep` + `castle`; жодна будівля поза `[0,W]×[0,H]`; 2000×667 / 667×2000 у межах (Review Focus 1). `kinds.test.ts`: `hamlet` — будинків ≤ половини `village` того ж seed + 2; `capital` — будинків > `city` того ж seed, брам 5, < 3 с; `clear: true` — порожні `houses/roads/trees`, але `river`/`coast` як без `clear`; `marketStalls` для міста ≤ 16, у межах площі, детерміновані. Схема (Review Focus 2): `generateSettlement` столиці 2000×1400 з `{wall,river,coast}` → `terrainSceneSchema` проходить, `JSON.stringify(settlement).length < 600_000`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm test:run lib/utils/terrain/generate/settlement lib/schemas/__tests__/terrain-settlement.test.ts` → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement generator — towns, cities, specials, hamlet and capital`.

### Task 4: Художник Canvas2D — ґрунт, поля, ділянки, дороги, вода-береги, будівлі, тіні, дерева

**Files:**
- Create: `lib/utils/canvas/terrain/settlement/{style,ground,roads,roofs,buildings,trees,paint-base,paint-top,textures,filter}.ts`
- Test: `lib/utils/canvas/terrain/settlement/__tests__/{paint,textures,filter}.test.ts`

**Interfaces:**
- Consumes: Task 1 (типи, geometry, `partsOf`/`planesOf`, `ROOFS`, `ROOF_FALLBACK`, `hashSeed`, `makeNoise`), `gaussBlur`.
- Produces:
  ```ts
  // style.ts — STY (481–488), LDIR, hsl, rgb, polyPath, linePath, smPath, strokeLine, hatchPoly, hslToRgb, hash2 (489–499)
  export type StyleKey = 'c' | 'p'; export const styleKey = (s: TerrainStyle): StyleKey => (s === 'ink' ? 'p' : 'c');
  export interface PaintCtx { c: CanvasRenderingContext2D; st: StyleKey; S: (typeof STY)['c']; tex: SettlementTextures; createCanvas(w: number, h: number): HTMLCanvasElement }
  // textures.ts — ensureTex (89–92) without fetch: built from loaded images
  export interface SettlementTextures { biome: Partial<Record<Settlement['biome'], CanvasImageSource>>; pat: Partial<Record<RoofKind, CanvasPattern | null>>; avg: Record<RoofKind, [number, number, number]>; roofSrc: Partial<Record<RoofKind, CanvasImageSource>> }
  export function buildSettlementTextures(images: Map<string, CanvasImageSource>, ctx: CanvasRenderingContext2D): SettlementTextures; // roof adjust (90): slate saturate(.4) brightness(1.1), lead saturate(.7), terracotta saturate(.85), moss saturate(.8); missing image → pat null, avg = FALLBACK
  // filter.ts — Decision 4
  export function canvasFilterSupported(ctx: CanvasRenderingContext2D): boolean;
  export function blurInto(dst: CanvasRenderingContext2D, src: HTMLCanvasElement, sigmaPx: number, alpha: number): void; // ctx.filter path or CPU gaussBlur on alpha (shadow layers are single-colour)
  export function colorAdjust(data: Uint8ClampedArray, saturate: number, brightness: number): void; // W3C matrices
  // paint-base.ts — paintBase (1002–1036) minus stalls creation; ground (502–530), fields+haystack (533–556), roads/paths (558–580), waterShapes/bankPass/cutWater (583–601)
  export function paintBase(p: PaintCtx, s: Settlement, opts?: { ground?: (c: CanvasRenderingContext2D) => void }): void; // ctx already scaled to su; `ground` is the C6 hook between ground and fields
  // paint-top.ts — paintTop (1038–1092): shadows + buildings + trees in this task; Task 7 adds the calls for fortifications, water objects, decor, stalls, title
  export function paintTop(p: PaintCtx, s: Settlement, base: CanvasImageSource, scale: number): void; // scale = px per su (shadow blur 2.6*scale / 1.8*scale, RES in prototype)
  // roofs.ts — fillPlane, drawRoofPart, drawChimney, drawDormer, drawCone, drawApse (654–728); buildings.ts — drawDome, drawButt, drawPillars, drawKeepTop, drawBuilding (730–780); trees.ts — drawTree (782–816)
  ```
  `paintTop` у цій задачі малює: базу, тіні (`sc`/`ac`, розмиття через `blurInto`), будівлі (сортовані за `y`), дерева (сортовані за `y`). Решта викликів прототипу (`drawGroundItems`, вітряки, ятки, вежі замку, мур, брами, `drawUserFortif`, картуш, компас) — у Task 7; тіні веж/муру/вітряків рахуються вже тут (рядки 1054–1066), бо входять у той самий шар.

- [ ] **Step 1: Failing tests** (happy-dom, `canvas` — мок-контекст, що записує виклики; реальні пікселі — у браузері):
  - `paint.test.ts`: `paintBase` на згенерованому селі (seed `alpha`) викликає `drawImage` ґрунту рівно раз і `destination-out` (вирізання води) рівно раз, якщо є вода, і ні разу без води; стиль `ink` не використовує жодного `createPattern` для ґрунту; `paintTop` малює будинки у порядку зростання `y`; виклик з тією самою моделлю двічі дає ідентичний журнал викликів (детермінованість RNG рендера); `paintBase` з `opts.ground` викликає хук між ґрунтом і першим полем.
  - `textures.test.ts`: без зображення даху → `pat[rk] === null`, `avg[rk]` = `ROOF_FALLBACK` у RGB; з зображенням `slate` — `colorAdjust` викликано з `(.4, 1.1)`.
  - `filter.test.ts`: `colorAdjust` білого з `saturate 0` → сірий того ж люмінансу (±2), альфа не змінюється; `blurInto` без `ctx.filter` викликає CPU-гілку (шпигун `gaussBlur`).
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:run lib/utils/canvas/terrain/settlement` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement Canvas2D painter — ground, roads, roofs, buildings, shadows, trees`.

### Task 5: Вода WebGL і прохід поселення в рендерері

**Files:**
- Create: `lib/utils/canvas/terrain/settlement/{water-shader,water-tex,pass,sharp}.ts`
- Modify: `lib/utils/canvas/terrain/renderer.ts` (делегування `location` → `SettlementPass`; прибрати `buildingsPass`/`setBuildings`), `lib/utils/canvas/terrain/assets.ts` (гілка локації: `SETTLEMENT_TEXTURES` + 7 дахів; без `loadRoofImages`/`buildingInstances`)
- Delete: `lib/utils/canvas/terrain/{buildings-pass,building-shaders,roof-images}.ts` (+ їхні тести)
- Test: `lib/utils/canvas/terrain/settlement/__tests__/{water-shader,water-tex,pass,sharp}.test.ts`, оновити `lib/utils/canvas/terrain/__tests__/{assets,renderer*}.test.ts`

**Interfaces:**
- Consumes: Task 4 (`paintBase`, `paintTop`, `buildSettlementTextures`, `blurInto`), Task 1 (`settlementScale`), `gl.ts`, `gaussBlur`.
- Produces:
  ```ts
  // water-shader.ts — FS (886–931) verbatim, input adapted like B: uScene, uView(x,y,zoom), uOut; sp → vUv; px = vUv * uRes with uRes = settlement w,h (su)
  export const SETTLEMENT_WATER_FS: string; export const SETTLEMENT_COMPOSITE_FS: string; // content quad + vignette (1095: c rgba(10,15,5,.36) from 55%, p rgba(90,60,25,.36) from 55%, ellipse farthest-corner)
  export const GLSL_WATER_NOISE: string; // h/vn/fbm shared with the player layer (Task 8)
  // water-tex.ts — buildWaterTex (943–959) on CPU, PAD 80, in su (texture size = settlement w×h)
  export function waterField(s: Settlement, extra?: { mask: Uint8Array; w: number; h: number }): { w: number; h: number; m: Uint8ClampedArray /* RGBA: R hard, G blur14, B blur50 */; flow: Uint8ClampedArray /* RGBA: RG = 128+127·dir, blur 5 */ } | null; // null when !hasWater; `extra` = C6 water masks
  export const hasWater = (s: Settlement) => !!(s.river || s.coast || s.ponds.length);
  // pass.ts
  export interface SettlementPass {
      setScene(scene: TerrainScene, images: Map<string, TexImageSource>): void; // diff by reference: base/top/water dirty flags (Decision 3)
      setGround(paint: ((c: CanvasRenderingContext2D) => void) | null, waterExtra?: { mask: Uint8Array; w: number; h: number }): void; // C6 hook, marks base (and water) dirty
      draw(args: { w: number; h: number; view: TerrainView; time: number }): void;
      renderFull(w: number, h: number, time: number): void; // bake: fresh content at w/settlement.w px per su
      readonly animated: boolean; // hasWater
      dispose(): void;
  }
  export function createSettlementPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject, createCanvas?: (w: number, h: number) => HTMLCanvasElement): SettlementPass | null;
  // sharp.ts — Decision 3 zoom sharpness
  export function needsSharp(view: TerrainView, k: number, contentRes: number): boolean; // view.zoom*k > contentRes*1.25
  export function visibleRectSu(view: TerrainView, out: { w: number; h: number }, k: number): { x: number; y: number; w: number; h: number };
  ```
  Рендерер: `setScene` для `mode === 'location'` → `settlementPass ??= createSettlementPass(...)`, `settlementPass.setScene(scene, textures)`; `render()` для локації — лише `settlementPass.draw` (жодних шарів матеріалів, шляхів, штампів); `readPixels` → `renderFull`; `animated` → `settlementPass.animated`; `settle` — no-op. Сцена локації **без** `settlement` (старий формат) не малюється шарами — `normalizeLocationScene` гарантує поле до рендера (Task 6), рендерер на `settlement` undefined малює порожній ґрунт без падіння.

- [ ] **Step 1: Failing tests:**
  - `water-shader.test.ts` (рядкові): `SETTLEMENT_WATER_FS` містить `uM`, `uF`, `uT`, `uStyle`, `ring`, `foam`, `streak`, `uView`; не містить `vUv=p*.5` (вхід адаптовано); композитний містить `.36` і `55`.
  - `water-tex.test.ts`: село без води → `null`; ріка через центр 1400×1000 → R=255 на осі ріки, 0 за 100 su від неї; G > 0 і < R на березі (розмиття); у пікселі ріки G-компонента flow ≠ 128 (напрямок течії), поза водою flow = (128,128); ставок дає R=255 у центроїді.
  - `pass.test.ts` (мок GL + мок-полотна): зміна лише `houses` (новий масив) → `paintBase` не викликається, `paintTop` — так; зміна `roads` → обидва; зміна `style` → обидва + перебудова текстур дахів; `setGround` → base dirty; `animated === hasWater`; `renderFull(4096, 2926)` малює вміст у полотно 4096×2926 (масштаб 4096/1400).
  - `sharp.test.ts`: `needsSharp` межі; `visibleRectSu` при зумі ×2 і зсуві дає прямокутник у su, обрізаний межами поселення.
  - `assets.test.ts`: сцена локації просить рівно 3 текстури ґрунту/моря + 7 дахів і не викликає `getMaterial`; світ і бій — як були.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:related lib/utils/canvas/terrain/renderer.ts lib/utils/canvas/terrain/assets.ts` PASS (тести світу й бою зелені); eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement render pass — prototype water shader, Canvas2D content, vignette`.

### Task 6: Потік, діалог генератора, оболонка редактора; збереження й запікання (видимий зріз 1)

**Files:**
- Modify: `lib/hooks/terrain/useWorldTerrainFlow.ts` (`mode === 'location'`: `blank()` = `emptyLocationScene`, відкриття → `normalizeLocationScene`, нова карта — `DEFAULT_NEW_LOCATION_ASPECT`), `lib/hooks/terrain-location/useLocationGenerator.ts` (`generateSettlement` + назва через `useTranslations('terrain.location')`), `components/terrain/location/GenerateLocationDialog.tsx`, `components/terrain/location/TerrainEntryEditor.tsx` (`SettlementEditor`), `lib/hooks/terrain-location/index.ts`, `types/terrain.ts`, `lib/schemas/terrain.ts`, `lib/constants/terrain/materials/location.ts`, `messages/{uk,en}/terrain.json`
- Create: `lib/utils/terrain/generate/settlement/scene.ts` (`generateLocationScene`), `lib/utils/canvas/terrain/settlement/preview-cpu.ts`, `components/terrain/location/SettlementEditor.tsx`, `components/terrain/location/SettlementGenerateFields.tsx`
- Delete: `components/terrain/location/{LocationTerrainEditor,BuildingTool,BuildingSettingsPanel}.tsx`, `lib/hooks/terrain-location/{useBuildingSelection,useBuildingSettings}.ts`, `lib/utils/terrain/buildings/`, `lib/utils/terrain/generate/location/` (+ тести); `Building`/`buildings`/`buildingSchema`; дахи `roof-*` у `materials/location.ts` і їхні ключі, якщо `grep -rn "roof-\|roofOnly" lib components app` не має інших споживачів
- Test: `lib/hooks/terrain/__tests__/useWorldTerrainFlow.test.tsx` (доповнити), `lib/utils/terrain/generate/settlement/__tests__/scene.test.ts`, `components/terrain/location/__tests__/{GenerateLocationDialog,SettlementEditor}.test.tsx`

**Interfaces:**
- Consumes: Task 1–5.
- Produces:
  ```ts
  // generate/settlement/scene.ts
  export interface LocationGenParams { kind: SettlementKind; size: SettlementSizeId; wall: boolean; river: boolean; coast: boolean; terrainOnly: boolean }
  export const DEFAULT_LOCATION_PARAMS: LocationGenParams; // village, medium, wall true, river true, coast false, terrainOnly false (prototype defaults)
  export function generateLocationScene(req: GenerateRequest, p: LocationGenParams, names: (parts: { prefix: number; suffix: number }, kind: SettlementKind) => { name: string; subtitle: string }): { scene: TerrainScene; masks: MaskSet };
  //   scene = emptyLocationScene(req.size, req.seed) + style; settlement = generateSettlement({ seedKey: String(req.seed), kind, ...settlementSize(p.size, req.size), wall, river, coast, clear: terrainOnly }) + names; masks = createMaskSet(...worldMaskSize(req.size), 1)
  //   deterministic: preview size (dialog) and full size give the same settlement (only scene.size differs) — A5
  // preview-cpu.ts — no-WebGL2 fallback for the dialog: paintBase+paintTop over a flat water fill (#6fa3b4 colour / #c9d6c6 ink)
  export function renderSettlementPreviewCpu(scene: TerrainScene): ImageData;
  // SettlementEditor.tsx — TerrainEditor with coreTools [], no extraTools yet (Task 10 adds them), Generate dialog = GenerateLocationDialog
  export function SettlementEditor({ flow }: { flow: Flow }): JSX.Element;
  ```
  Діалог: `GenerateTerrainParams<LocationGenParams>` з `Field = SettlementGenerateFields` (тип `SelectField`, розмір `SelectField` «Малий/Середній/Великий», `SwitchField` мур / ріка / узбережжя / «Лише місцевість»; зміна типу ставить `DEFAULT_SETTLEMENT_SIZE`). Ключі: `terrain.location.generate.{wall,river,coast,terrainOnly,size,sizes.{small,medium,large}}`, `terrain.location.names.prefix.{0..13}`, `terrain.location.names.suffix.{village,town,city}.{0..4}` (uk — склади прототипу 458; en — Willow, Oak, Stone, Silver, Wolf, Wood, Gold, Honey, Black, White, Green, Thunder, Ash, Linden + village `-by,-field,-ley,-dale,-ford`, town `-wick,-burgh,-garden,-hill,-vale`, city `-gard,-burg,-polis,-mont,-bridge`), `terrain.location.subtitle.<kind>`. Старі ключі `terrain.location.{tools.buildings,building.*}` прибрати.

- [ ] **Step 1: Failing tests:**
  - `scene.test.ts`: прев'ю-розмір `{w:512,h:366}` і повний `{w:4096,h:2926}` з тим самим seed/параметрами → `settlement` глибоко рівні (A5); `terrainOnly` → без будинків; `names` викликано з `nameParts` генератора; результат проходить `terrainSceneSchema`.
  - `useWorldTerrainFlow.test.tsx`: `mode:'location'`, `open('paint')` нової карти → `initialScene.settlement` порожнє, `size` аспекту 7:5; збережена стара сцена (`buildings`, без `settlement`) відкривається нормалізованою (Review Focus 5); `mode:'world'` — наявні тести зелені.
  - `GenerateLocationDialog.test.tsx`: зміна типу на «Місто» ставить розмір «Великий»; вимкнення «ріка» передає `river:false` у `onAccept.extra`; прев'ю викликає `generate` з тим самим `extra`.
  - `SettlementEditor.test.tsx`: монтує `TerrainEditor` з `mode 'location'` і `coreTools: []`; без інструментів «Матеріал»/«Гумка».
- [ ] **Step 2–4:** FAIL → implement (видалення — останнім кроком, `grep` на залишкові імпорти, `pnpm cycles`) → `pnpm test:related` на змінені файли PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement flow, generator dialog and editor shell; drop SDF buildings`.
- [ ] **Step 6 (контролер, браузер) — порівняння й ранні save + bake:** білд, `/dm/world` кампанії HOMM5 → маркер → вкладена карта → «Згенерувати поселення»: село `seed 42`, `{мур, ріка}`, кольоровий; прототип з `Seed = 42`, тип Село, ті самі опції. Порівняти вулиці, ділянки, будинки/дахи/тіні, дерева, воду (рух), віньєтку; прев'ю діалогу = відкритий результат. Заміряти час генерації+рендеру (ціль ≤ 0,5 с місто). Потім **Зберегти** → дочекатись запікання → закрити → перевідкрити («та сама модель») → сторінка гравця бачить запечену картинку. Те саме для міста `seed 42` з узбережжям і для столиці (Review Focus 2: розмір PUT, 409/413 відсутні). Скріни `C6-village-{app,proto}.png`, `C6-city-{app,proto}.png`, `C6-baked-player.png`. Відмінності — у ledger до Task 7.

### Task 7: Решта об'єктів — укріплення, вода-об'єкти, декор, ятки, картуш і компас (видимий зріз 2)

**Files:**
- Create: `lib/utils/canvas/terrain/settlement/{fortif,water-objects,decor,cartouche,ground-items}.ts`
- Modify: `lib/utils/canvas/terrain/settlement/paint-top.ts`
- Test: `lib/utils/canvas/terrain/settlement/__tests__/{paint-top,fortif}.test.ts`

**Interfaces:**
- Consumes: Task 4 `PaintCtx`, Task 1 `coastFns`.
- Produces:
  ```ts
  // fortif.ts — drawWallRun, drawWallTower, drawGatehouse, drawBaileyWall (842–878)
  export function wallRuns(s: Settlement): Pt[][];   // pure: 1058–1062 (coast splits the ring; wrap merge)
  export function wallTowers(s: Settlement): STower[]; // pure: 1080–1086 (river crossing pairs, every 2nd vertex skipping gates/coast, gate flank towers)
  // water-objects.ts — drawBridge, drawDock, drawBoat (604–651); decor.ts — drawFountain, drawStall, drawWheel, drawWindmill, drawSign, drawBarrel, drawForge, drawDecorItem, drawYard, drawUPlaza (818–840, 971–988)
  // ground-items.ts — drawGroundItems, drawUserFortif (989–1000)
  // cartouche.ts — drawTitle(c, s, W) and drawCompass(c, x, y) (1112–1121); text from s.name / s.subtitle; 'N' letter from a `compassLabel` argument (key terrain.location.compassNorth: uk «Пн», en «N»); empty name → no cartouche
  ```
  `paintTop` тепер повністю = 1038–1092: `drawGroundItems` → тіні → бейлі → будівлі → вітряки → ятки → вежі замку → мур (`wallRuns`) + латки брам (1079) + вирізання муру над рікою (1082) + вежі (`wallTowers`, з тінями) → `drawUserFortif` → дерева → картуш → компас (`W-84, H-84`). Літера півночі — `PaintCtx.labels: { north: string }`, яку задає `SettlementPass.setLabels(labels)`; хост (`SettlementEditor`, прев'ю діалогу, запікання через редактор) передає перекладене `terrain.location.compassNorth`, без нього — `'N'`.

- [ ] **Step 1: Failing tests:** `fortif.test.ts` — `wallRuns` без узбережжя → 1 замкнений прогін з `wallPoly.length + 1` точок; з узбережжям — жодна точка прогону не в морі (`coastV`); `wallTowers` містить по 2 вежі на кожну браму (r 11) і пару на перетині муру з рікою; немає вежі ближче 1,5 індексу до брами. `paint-top.test.ts` (журнал викликів): порядок блоків = прототип (тіні → будівлі → мур → вежі → дерева → картуш → компас); `ink` без `createRadialGradient` для веж; порожнє `name` → жодного `fillText` назви.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:run lib/utils/canvas/terrain/settlement` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement fortifications, bridges, docks, boats, decor, cartouche and compass`.
- [ ] **Step 6 (контролер, браузер):** перевірка поруч зі скрінами прототипу 04–06 (`audit-2026-12-18/04-proto-village.jpg`, `05-proto-city.jpg`, `06-proto-city-crop.png`) і живим прототипом тих самих seed: село, містечко, місто з муром/рікою/узбережжям; пергамент для села й міста; крупний план брами, моста, пристані на 300 %, різкість після зуму (Рішення 3). Скріни `C7-{village,town,city}-{app,proto}.png`, `C7-ink-{app,proto}.png`, `C7-gate-300.png`. Зберегти й запекти місто (перевірка часу запікання 4096).

### Task 8: Запікання анімаційної маски й шар води для гравців

**Files:**
- Create: `lib/utils/canvas/terrain/settlement/anim-mask.ts`, `lib/utils/canvas/terrain/settlement/anim-renderer.ts`, `components/terrain/location/SettlementAnimLayer.tsx`
- Modify: `lib/utils/terrain/world/anim-mask.ts` (`animFormatOf` → `kind: 'settlement'` для A ∈ {150, 50}), `lib/utils/canvas/terrain/bake.ts` (`bakeAnimMask` гілка поселення), `components/terrain/world/TerrainMapAnimLayer.tsx`, `lib/hooks/terrain/useWorldAnimMask.ts` (якщо формат читається там)
- Test: `lib/utils/canvas/terrain/settlement/__tests__/{anim-mask,anim-renderer}.test.ts`, `components/terrain/world/__tests__/TerrainMapAnimLayer.test.tsx` (доповнити), `lib/utils/canvas/terrain/__tests__/bake-anim.test.ts` (доповнити)

**Interfaces:**
- Consumes: Task 5 (`waterField`, `GLSL_WATER_NOISE`, `SETTLEMENT_WATER_FS` тіло), `gaussBlur`, `encodeMaskPng`, `ANIM_MASK_MAX_PX`.
- Produces:
  ```ts
  export const SETTLEMENT_ANIM_FORMAT = { color: 150, ink: 50 } as const;
  export function settlementAnimMaskPixels(s: Settlement, style: TerrainStyle, createCanvas?: …): { w: number; h: number; rgba: Uint8ClampedArray } | null; // null without water; ≤ 512 long edge; R = water − (bridges, docks, boats footprints), G/B = flow, A = format
  export function createSettlementAnimRenderer(canvas: HTMLCanvasElement, mask: { rgba: Uint8ClampedArray; w: number; h: number; style: TerrainStyle }): { resize(w: number, h: number): void; frame(time: number): void; dispose(): void } | null; // CPU blur14/50 of R (sigma scaled to mask px), output alpha = smoothstep(.45,.55,R)
  // AnimFormat.kind: 'world' | 'settlement' | 'legacy'
  ```
  `bakeAnimMask(scene, set)`: `scene.mode === 'location' && scene.settlement` → `settlementAnimMaskPixels` (без води → `null`, `anim_url` не пишеться); інакше — як було.

- [ ] **Step 1: Failing tests:** маска села з рікою — A = 150/50 за стилем; R = 0 під мостом через ріку, 255 на ріці поруч; без води → `null`; `animFormatOf` розпізнає 150/50 як `settlement`, 200/100/255 — як раніше. `TerrainMapAnimLayer`: A=150 → `SettlementAnimLayer` (`data-terrain-settlement-anim`), A=255 → `AnimatedWaterLayer`. `SettlementAnimLayer` з reduced motion → `frame` рівно раз з `BAKE_TIME`; `createSettlementAnimRenderer → null` (без WebGL2) → компонент `null` (Review Focus 5). Шейдер шару гравця (рядково) містить `ring`, `streak`, `foam`, `uStyle` і `GLSL_WATER_NOISE`.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:related lib/utils/canvas/terrain/bake.ts components/world/map/view/MapBaseLayer.tsx` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement anim mask and animated water for players`.
- [ ] **Step 6 (контролер):** зберегти місто з рікою й узбережжям → сторінка гравця (тестовий акаунт гравця) і ДМ: вода рухається, мости/човни/пристані не перекриті, немає подвоєння кілець; reduced motion — статичний кадр; ореол навколо човнів — рішення за питанням 5. Скріни `C8-player-{color,ink}.png`.

### Task 9: Логіка редагування — фабрики, валідація, вставка, гумка (чисті функції)

**Files:**
- Create: `lib/utils/terrain/settlement/edit/{queries,footprints,validate,factories-home,factories-civic,palette,bundle,commit,erase}.ts`
- Test: `lib/utils/terrain/settlement/edit/__tests__/{queries,validate,factories,bundle,commit,erase}.test.ts`

**Interfaces:**
- Consumes: Task 1 (геометрія, `partsOf`, `coastFns`), Task 3 (`ROOFSETS`).
- Produces:
  ```ts
  // queries.ts — waterD, waterGrad, shoreOf, nearRoad, roadDist (1139–1149); bbox caches in a WeakMap, not on objects (models are immutable)
  // footprints.ts — fpOfItems, obstacles (1153–1172); obstacle cache keyed by the Settlement object (WeakMap)
  export interface Footprint { poly: Pt[]; bb: [number, number, number, number]; k: 'b'|'y'|'p'|'c'|'t'|'d'|'s'|'w'|'k'|'g' }
  export type Bundle = Pick<Settlement, 'houses'|'decor'|'docks'|'boats'|'bridges'|'stalls'|'uyards'|'uplazas'|'ubaileys'|'uwalls'|'ugates'|'utowers'|'trees'|'roads'>; // ARR (1126)
  // validate.ts — 1174–1189; returns a reason key
  export type PlaceReason = 'edge'|'occupied'|'water'|'road'|'field'|'wall'|'tree'|'needWater';
  export function validate(s: Settlement, add: Bundle): PlaceReason | null;
  // palette.ts — BRG (1306–1314): groups housing/community/fortif/water/other; flags cl (group-able), snap, noalign, line (wall, road), drag (dock)
  export type PaletteId = 'mix'|'hs'|'hl'|'hL'|'farm'|'tavern'|'smith'|'shops'|'well'|'church'|'cathedral'|'temple'|'hall'|'tower'|'wall'|'castle'|'windmill'|'watermill'|'dock'|'road'|'tree';
  export const PALETTE: readonly { group: 'housing'|'community'|'fortif'|'water'|'other'; items: readonly PaletteId[] }[];
  export const PALETTE_FLAGS: Record<PaletteId, { cl?: true; snap?: true; noalign?: true; line?: true; drag?: true }>;
  // tool options = prototype T (1125)
  export interface PlaceOptions { rot: number; size: number; yards: boolean; roof: RoofKind | 'auto'; shape: 'auto'|'gable'|'hip'|'pyramid'; road: 'path'|'dirt'|'street'; dens: number; rad: number }
  // factories-*.ts — F.* (1216–1304) as pure functions of an explicit rng: (ctx: { s: Settlement; rng: () => number; opt: PlaceOptions; nextId(): number }, x, y, a, size) => Bundle | null
  // bundle.ts — makeBundle (1316–1331), withSeed semantics via mulberry32(seed>>>0 || 1)
  export function makeBundle(s: Settlement, id: PaletteId, x: number, y: number, opt: PlaceOptions, o: { seed: number; cluster?: boolean; dir?: number }): Bundle | null; // null = needs water (watermill/dock) or line tool
  export function wallBundle(s: Settlement, a: Pt, b: Pt): Bundle; export function roadBundle(s: Settlement, raw: Pt[], road: PlaceOptions['road']): Bundle; export function dockFree(s: Settlement, a: Pt, b: Pt, rng: () => number): Bundle;
  export function clusterTick(s: Settlement, id: PaletteId, p: { x: number; y: number }, opt: PlaceOptions, dir: number, rng: () => number): Bundle[]; // 1351–1356, returns accepted bundles (each validated against s + previous)
  // commit.ts — 1337–1345, immutable: ids from s.nextId, g = group id, u = 1; trees under footprints / along new road / along new wall removed; round
  export function commitBundle(s: Settlement, add: Bundle): Settlement;
  // erase.ts — doErase (1359–1378), immutable
  export function eraseAt(s: Settlement, p: { x: number; y: number }, r: number, filters: { trees: boolean; roads: boolean; fields: boolean }): { next: Settlement; hits: number };
  ```
  Ідентичність прототипу (`hit.has(it)`) замінено на `id`; група `g` + `u` стирається цілою (1375). Генеровані будинки без `u` при стиранні прибирають свій двір і доріжку (1373).

- [ ] **Step 1: Failing tests** (на згенерованому селі `alpha` 1400×1000 з рікою):
  - `queries.test.ts`: `waterD` < 0 на осі ріки, > 0 далеко; `shoreOf` точки за 30 su від берега повертає точку на березі (|`waterD`| < 1); без води → `null`.
  - `validate.test.ts` (Review Focus 4): хата на дорозі → `'road'`; на ріці → `'water'`; у полі → `'field'`; поверх наявного будинку → `'occupied'`; за 3 su від краю → `'edge'`; біля муру міста → `'wall'`; дерево на дереві → `'tree'`; хата на вільній траві → `null`.
  - `factories.test.ts`: `makeBundle('watermill')`/`('dock')` далеко від води → `null` (= `needWater`); біля ріки — будинок біля берега й колесо на воді; `farm` → двір 74×56·size, 3 будівлі, копиця; `castle` → бейлі, один прогін муру з 5 точок (замкнений), 4 вежі кутів + 2 біля брами, донжон; той самий `seed` → глибоко рівний бандл; `snap` хати біля дороги повертає бандл, що не перетинає дорогу (`validate` → `null`).
  - `commit.test.ts`: `commitBundle` не мутує вхід (`Object.isFrozen` не потрібен — перевірити, що старі масиви незмінні); незмінені колекції — ті самі посилання; дерево під новою хатою прибрано; `nextId` зріс на кількість об'єктів; `roadBundle` через ріку додає міст.
  - `erase.test.ts`: стирання одного будинку групи `castle` прибирає всю групу; фільтр `trees:false` не чіпає дерев; генерований будинок забирає свій двір; `hits` = 0 → `next === s` (те саме посилання).
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:run lib/utils/terrain/settlement/edit` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement editing logic — factories, validation, commit, eraser`.

### Task 10: Інструменти редактора, примара, клавіші, undo групового мазка

**Files:**
- Modify: `components/terrain/editor/mount.ts` (`onKey?`), `components/terrain/editor/TerrainEditor.tsx` (виклик `mount.onKey` першим; `overlay` отримує `scale`), `components/terrain/editor/TerrainCanvas.tsx` (передати `cssScale`), `lib/hooks/terrain/useTerrainEditor.ts` (`updateScene(patch, { before })`)
- Create: `lib/hooks/terrain-location/useSettlementTools.ts`, `components/terrain/location/{settlementTools,SettlementGhostOverlay}.tsx`, `lib/utils/canvas/terrain/settlement/ghost.ts`
- Modify: `components/terrain/location/SettlementEditor.tsx`, `messages/{uk,en}/terrain.json` (`terrain.location.{tools,reason,hint}.*`)
- Test: `components/terrain/location/__tests__/settlementTools.test.ts`, `components/terrain/editor/__tests__/TerrainEditor*.test.tsx` (доповнити), `lib/hooks/terrain/__tests__/useTerrainEditor*.test.ts` (доповнити)

**Interfaces:**
- Consumes: Task 9 (усе), Task 4/7 (`drawBuilding`, `drawGroundItems`, `drawUserFortif`, `drawTree`, `drawWallRun`, `drawWallTower`, `drawDock`, `strokeLine`), Task 1 (`settlementScale`).
- Produces:
  ```ts
  // mount.ts
  interface TerrainEditorMount { onKey?: (e: KeyboardEvent, api: TerrainEditorApi) => boolean } // runs before core keys; true = handled (swallowed)
  // overlay(api, view: { size; scale })  — scale = CSS px per scene unit
  // useTerrainEditor.ts
  updateScene(patch, opts?: { undoable?: boolean; before?: Partial<TerrainScene> }) // `before` overrides the recorded "before" (one undo step for a multi-commit stroke)
  // useSettlementTools.ts — prototype T + interaction state; tools read it through a ref
  export interface SettlementToolState extends PlaceOptions { brush: PaletteId; mode: 'click'|'group'; vseed: number; eraseTrees: boolean; eraseRoads: boolean; eraseFields: boolean }
  export interface SettlementGhost { bundle: Bundle | null; reason: PlaceReason | null; at: { x: number; y: number }; line?: { a: Pt; b: Pt; pts: Pt[] } }
  export function useSettlementTools(): { state: SettlementToolState; set(p: Partial<SettlementToolState>): void; ref: { readonly current: SettlementToolState }; ghost: SettlementGhost | null; setGhost(g: SettlementGhost | null): void; status: PlaceReason | null };
  // settlementTools.ts
  export function createSettlementPlaceTool(t: ReturnType<typeof useSettlementTools>): TerrainToolDef; // id 'settlement-place', hotkey 'B', labelKey 'location.tools.place'
  export function createSettlementEraseTool(t: …): TerrainToolDef; // id 'settlement-erase', hotkey 'E', cursor → { size: rad*0.5*k, dashed: true }
  export function settlementKeys(t: …): NonNullable<TerrainEditorMount['onKey']>; // r/R(+shift), v, g, Escape (only while a line drag is active, else false so the core closes)
  // ghost.ts — drawGhost (1388–1396) + footprint outlines (1408–1411), into a canvas covering the ghost bbox
  export function drawSettlementGhost(c: CanvasRenderingContext2D, p: PaintCtx, g: SettlementGhost, s: Settlement): void;
  ```
  Поведінка 1:1 з 1417–1453 (точки — у su: `p / k`): `down` → лінійний протяг (`wall` з прилипанням `snapEnd` до `utowers` < 14 su, `road` з точками кожні 6 su, `dock` перетяг) або груповий мазок (`clusterTick` кожні `54 − 38·dens` su; замість `Math.random` прототипу RNG мазка — `mulberry32(state.vseed * 7919 + strokeIndex)`, щоб тести були детерміновані); `up` → клік (`moved < 8`) = `makeBundle` + `validate`; причина → `status`, без commit, якщо не `alt`; `needWater` блокує навіть з `alt`; успіх → `vseed++`. Кожна вставка → `api.updateScene({ settlement: commitBundle(...) }, { undoable: false })` під час мазка; на `up` — `api.updateScene({ settlement: final }, { before: { settlement: start } })` (Рішення 7). Гумка: `down` запам'ятовує `start`, `move` стирає (`eraseAt`, `rad·0.5`), `up` пише один крок (якщо `hits > 0`). `onHover` → `makeBundle` на `vseed` + `validate` → `setGhost`. Без `settlement` у сцені інструменти нічого не роблять.

  `SettlementGhostOverlay` (у `mount.overlay`): полотно в позиції bbox примари (у одиницях сцени), backing = bbox × `scale` × dpr; червона/зелена обвідка, чип причини (`terrain.location.reason.<key>`) з `transform: scale(1/scale)` біля курсора; лінійний протяг — прев'ю муру з вежами / дороги / пристані (1401–1405).

- [ ] **Step 1: Failing tests:**
  - `useTerrainEditor`: `updateScene(p, { before })` пише в історію саме `before`; `undo` повертає `before`.
  - `TerrainEditor`: `mount.onKey` отримує `R` раніше за ядро; повернення `true` не дає ядру обробити клавішу; `Escape` при `onKey → false` закриває як раніше; `overlay` отримує `scale`.
  - `settlementTools.test.ts` (фейковий `api` з реальним згенерованим селом): клік на вільну траву → один `updateScene` з будинком (+ двір), `vseed` +1; клік на дорогу без `alt` → без `updateScene`, `status === 'road'`; з `alt` → вставка; `watermill` далеко від води з `alt` → без вставки (`needWater`); груповий мазок з 10 `move` → кілька `updateScene(undoable:false)` і рівно один з `before`, де `before.settlement` = модель до мазка (Review Focus 3 — після `undo` дерева, зрізані вставками, на місці); `R` повертає `rot` на π/2, `Shift+R` — на π/12; `G` перемикає режим; `Esc` під час протягу муру скасовує протяг і повертає `true`, поза протягом — `false`; гумка з `hits = 0` не пише крок.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:related` на змінені файли PASS (тести світу й бою зелені); eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement place and erase tools with ghost, refusal reason and one-step strokes`.

### Task 11: Панель палітри з мініатюрами й параметрами (видимий зріз 3)

**Files:**
- Create: `lib/utils/canvas/terrain/settlement/swatches.ts`, `lib/hooks/terrain-location/useSettlementSwatches.ts`, `components/terrain/location/{SettlementPalettePanel,SettlementParamsPanel}.tsx`
- Modify: `components/terrain/location/SettlementEditor.tsx` (`panels`, `toolbarExtras`: «Очистити забудову»), `messages/{uk,en}/terrain.json` (`terrain.location.{palette,params,roofs,shapes,roads,clear}.*`)
- Test: `lib/utils/canvas/terrain/settlement/__tests__/swatches.test.ts`, `components/terrain/location/__tests__/{SettlementPalettePanel,SettlementParamsPanel}.test.tsx`

**Interfaces:**
- Consumes: Task 9 (`PALETTE`, `makeBundle`, `wallBundle`, `roadBundle`, `dockFree`), Task 4/7 (художник), Task 10 (`useSettlementTools`).
- Produces:
  ```ts
  export function renderSettlementSwatch(id: PaletteId, style: TerrainStyle, tex: SettlementTextures, createCanvas?: …): string; // data URL 96×96 px of a 140×140 su mini scene: ground of the style, a river strip along the bottom for dock/watermill, a sample line for wall/road, 5 trees for tree; bundle made with seed 1 and default PlaceOptions
  export function useSettlementSwatches(style: TerrainStyle): Map<PaletteId, string>; // idle-rendered, cached per style (pattern of useWorldSwatches)
  ```
  `SettlementPalettePanel` — `PanelSection` на групу (`terrain.location.palette.groups.<g>`), сітка 3 колонки `SwatchTile` (мініатюра + підпис `terrain.location.palette.items.<id>`), активний — `aria-pressed`; вибір ставить `brush` і робить активним `settlement-place`. Поки мініатюра не готова — `SwatchTile` з кольором. Пункти, що не працюють у групі (`!cl`), у режимі «Група» показують підказку `terrain.location.hint.groupOnlyHouses`.
  `SettlementParamsPanel` (під палітрою): режим `HudSegmented` «Клік / Група (G)»; `Slider` щільність (0–100 → 0–1), радіус (20–160), розмір (60–170 % → 0.6–1.7); `SwitchField` двори; `SelectField` дах (`auto` + 6 дахів прототипу 46), форма (`auto/gable/hip/pyramid`), дорога (`path/dirt/street`, видно лише для `road`); рядок поворот/варіант (`R`/`V`) з поточним кутом; статус причини (`status`); для активної гумки — `SwitchField` дерева/дороги/поля. «Очистити забудову» → `updateScene({ settlement: stripped })` (одна дія undo; ріка/узбережжя/ставки лишаються, як `stripM`).

- [ ] **Step 1: Failing tests:** `swatches.test.ts` — 21 id → 21 непорожній data URL; той самий стиль двічі → кеш (художник викликано раз); `dock` малює воду. `SettlementPalettePanel.test.tsx` — 5 секцій із заголовками груп, клік по «Таверна» ставить `brush:'tavern'` і `api.setTool('settlement-place')`. `SettlementParamsPanel.test.tsx` — «Дорога» прихована, доки `brush !== 'road'`; перемикач гумки показує фільтри; «Очистити» → один `updateScene` без будинків і з тією самою рікою.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:related` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement palette with rendered thumbnails and tool parameters`.
- [ ] **Step 6 (контролер, браузер):** редактор на згенерованому селі/місті поруч із прототипом: **кожен** пункт палітри — примара (зелена), постановка, відмова з причиною (на дорозі, на воді, у полі, біля муру, за межею); пристань перетягом і кліком; водяний млин біля ріки й «потрібна вода» далеко від неї; мур протягом із прилипанням до веж; дорога через ріку з мостом; група «Хати (мікс)» мазком + одне `Ctrl+Z`; `R`/`Shift+R`/`V`/`G`/`B`/`E`/`Esc`; гумка з фільтрами; пергамент; «Очистити забудову». Плавність примари на місті (без лагу). Зберегти → запекти → гравець. Скріни `C11-palette.png`, `C11-ghost-{ok,refuse}.png`, `C11-wall-road-dock.png`, `C11-group-stroke.png`, `C11-proto-editor.png`.

### Task 12: Пензель ґрунту (C6)

**Files:**
- Modify: `components/terrain/editor/mount.ts` (`coreHotkeys?: Partial<Record<CoreTerrainTool, string>>`), `components/terrain/editor/TerrainEditor.tsx`, `components/terrain/location/SettlementEditor.tsx` (`coreTools: ['material','eraser']`, `coreHotkeys: { material: 'T', eraser: 'X' }`, `initialTool: 'settlement-place'`), `lib/utils/canvas/terrain/settlement/pass.ts` (`setGround` з масок), `lib/hooks/terrain/useTerrainRender.ts` або `assets.ts` (текстури ґрунтових матеріалів локації для Canvas2D)
- Create: `lib/utils/canvas/terrain/settlement/ground-masks.ts`
- Test: `lib/utils/canvas/terrain/settlement/__tests__/ground-masks.test.ts`, доповнити `pass.test.ts`, `components/terrain/editor/__tests__/TerrainEditor*.test.tsx`

**Interfaces:**
- Consumes: core-пензель (`material`/`eraser`, I8, тайлові діфи, `MaterialPalette`), `materials/location.ts` (`cobble`, `road-dirt`, `plaza`, `garden`, `field`, `river`, `harbor-water`), Task 5 `setGround`, `waterField(extra)`.
- Produces:
  ```ts
  export const SETTLEMENT_WATER_MATERIALS = ['river', 'harbor-water'] as const;
  export function groundAlpha(mask: Uint8Array, w: number, h: number, channel: number, noise: ProtoNoise): Uint8ClampedArray; // a = smoothstep(.35,.65, m/255 + (noise.fbm(x/9, y/9, 3) - .5) * .3) * 255 — soft noisy edge
  export function settlementGround(scene: TerrainScene, set: MaskSet, tex: Map<string, CanvasImageSource>, style: TerrainStyle): { paint(c: CanvasRenderingContext2D): void; water: { mask: Uint8Array; w: number; h: number } | null };
  //   paint: for each non-water material in scene.materials order: pattern of look[style].texture (ink: palette[0] flat) masked by groundAlpha (destination-in on a mask-res canvas, drawn scaled to su) — between ground and fields (paintBase hook)
  //   water: max of water-material channels → waterField extra (R hard, then blurred like the rest) and cut from content
  ```
  Рендерер для локації: `uploadMasks` → `settlementPass.setGround(settlementGround(...))` (base dirty, вода — лише на `settle`, тобто після відпускання пензля, undo/redo, завантаження). Палітра `MaterialPalette` для локації — лише ґрунтові матеріали (`modes` містить `location`, без `roofOnly`).

- [ ] **Step 1: Failing tests:** `groundAlpha` — канал 255 → 255 у центрі, 0 → 0, край має проміжні значення й нерівність (дисперсія вздовж прямої межі > 0); `settlementGround` без матеріалів → `paint` нічого не малює, `water: null`; маска `river` → `water.mask` > 0 там і `paint` її не малює; `pass` — `setGround` позначає base dirty, вода перебудовується лише після `settle`; `TerrainEditor` з `coreHotkeys` — `T` вмикає `material`, `B` лишається за `settlement-place`, `E` — за `settlement-erase`, `X` — core-гумка.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:related` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement ground brush — soft-edged material masks and painted water`.
- [ ] **Step 6 (контролер):** намалювати бруківку площі, сад, поле, затоку `harbor-water` біля берега й рукав `river` → вода рухається, береговий шейдер працює, об'єкти поверх ґрунту; undo пензля; пергамент; зберегти → запекти → гравець бачить нову воду анімованою. Скріни `C12-ground-{color,ink}.png`, `C12-painted-water.png`.

> **Task 14–18 — мальований вигляд (ревізія).** Виконуються після Task 12, перед Task 13. Схема (Task 1–12) не змінюється: її тести зелені без правок.

### Task 14: Вигляд поселення — поле, перемикач, коса геометрія (чисті функції)

**Files:**
- Modify: `lib/schemas/terrain.ts` (`stampLook` дозволено для `world` і `location`), `lib/constants/terrain/settlement.ts` (`OBLIQUE_LIFT = 0.7`, `HT_SU = 14`, `WALL_SEGMENT_SU = 40`), `components/terrain/location/SettlementEditor.tsx` (панель: `HudSegmented` «Мальований / Схема», `updateScene({ stampLook }, { undoable: false })`), `lib/utils/terrain/settlement/scene.ts` (`emptyLocationScene` ставить `DEFAULT_SETTLEMENT_LOOK`), `messages/{uk,en}/terrain.json` (`terrain.location.look.{painted,schematic}`)
- Create: `lib/utils/terrain/settlement/oblique.ts`
- Test: `lib/utils/terrain/settlement/__tests__/oblique.test.ts`, `lib/schemas/__tests__/terrain-settlement.test.ts` (доповнити), `components/terrain/location/__tests__/SettlementEditor.test.tsx` (доповнити)

**Interfaces — Produces:**
```ts
export const DEFAULT_SETTLEMENT_LOOK: StampLook; // 'schematic' until the Task 16 browser step passes, then 'painted' (owner question 7)
export const settlementLookOf = (scene: TerrainScene): StampLook;      // scene.stampLook ?? 'schematic'
export const liftSu = (ht: number): number;                            // ht · HT_SU · OBLIQUE_LIFT
export function visibleWalls(corners: Pt[]): [Pt, Pt][];               // edges with outward normal y > 0 (south-facing), CCW-agnostic
export type Standing =
    | { t: 'house'; id: number; baseY: number } | { t: 'tower'; id: number; baseY: number } | { t: 'wall'; id: number; seg: number; baseY: number }
    | { t: 'gate'; id: number; baseY: number } | { t: 'tree'; id: number; baseY: number } | { t: 'decor'; id: number; baseY: number }
    | { t: 'boat'; id: number; baseY: number } | { t: 'stall'; id: number; baseY: number };
export function standingList(s: Settlement): Standing[];               // baseY = max y of the footprint; walls (wallPoly, uwalls, castle) cut into ≤ WALL_SEGMENT_SU segments; stable sort by (baseY, t, id)
export function silhouette(s: Settlement, it: Standing): Pt[];         // convex hull of footprint ∪ footprint shifted by (0, −liftSu(ht))
export function pickStanding(s: Settlement, p: Pt): Standing | null;   // among silhouettes containing p, the largest baseY
```
- [ ] **Step 1: Failing tests:** `visibleWalls` прямокутника без повороту → рівно 1 ребро (нижнє); повернутого на 30° → 2 ребра; `standingList` на згенерованому місті `seed 42` — відсортований за `baseY`, мур розрізаний (жоден сегмент > 40 su), кількість будинків = `houses.length + uhouses`; `pickStanding` у точці над дахом передньої високої будівлі, що перекриває задню, → передня; у точці на землі між будинками → `null`; схема приймає `stampLook` у `location`, відхиляє в `battle`; перемикач у редакторі не додає кроку undo і не змінює `settlement` (посилання те саме).
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:run` на 3 файли PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): settlement look switch and oblique geometry`.

### Task 15: Мальовані будівлі — стіни, дахи, фасади, вежі, мур

**Files:**
- Create: `lib/utils/canvas/terrain/settlement/painted/{building,facade,fortif}.ts`
- Modify: `lib/utils/canvas/terrain/settlement/roofs.ts` (лише експорт `fillPlane`/`drawRoofPart` з параметром зсуву `dy`, без зміни поведінки при `dy = 0`)
- Test: `lib/utils/canvas/terrain/settlement/painted/__tests__/{building,facade,fortif}.test.ts`

**Interfaces — Produces:**
```ts
// facade.ts — procedural wall materials (no assets): 256×256 su-tiles drawn once per style into canvases → CanvasPattern
export type FacadeKind = 'plaster' | 'plaster-ochre' | 'timber' | 'stone' | 'brick';
export function facadeFor(b: SBuilding): FacadeKind;                   // by kind/rk/tone: church/cathedral/keep → stone, thatch/shingle houses → timber|plaster, terracotta → plaster-ochre, city halls → brick
export function buildFacades(createCanvas: (w: number, h: number) => HTMLCanvasElement): Record<FacadeKind, HTMLCanvasElement>;
export function drawOpenings(c: CanvasRenderingContext2D, wall: [Pt, Pt], hSu: number, seed: number, kind: SBuilding['kind']): void; // windows/door: deterministic by building id
// building.ts
export function drawBuildingOblique(p: PaintCtx, b: SBuilding, fac: Record<FacadeKind, CanvasPattern>): void;
//   per part (partsOf): south walls (visibleWalls) as quads base → −liftSu(ht), facade pattern × light (wall normal · LDIR), AO strip at the base;
//   then roof planes (planesOf) translated by (0, −liftSu(ht)) via drawRoofPart(..., dy); chimneys/dormers/post (apse, cone) lifted likewise; dome → lifted dome + drum wall
// fortif.ts
export function drawTowerOblique(p: PaintCtx, t: STower): void;        // cylinder: front half-ellipse wall + lifted roof (cone/slate/terra) or crenellated top
export function drawWallSegmentOblique(p: PaintCtx, a: Pt, b: Pt, hSu: number, crenel: boolean): void; // ribbon: south face if visible + top walk + merlons
export function drawGateOblique(p: PaintCtx, g: SGate): void;
```
- [ ] **Step 1: Failing tests** (мок-контекст, що записує виклики): будинок без повороту — рівно 1 стіна (`fill` з патерном фасаду) і площини даху з `dy = −liftSu(ht)`; повернутий на 30° — 2 стіни; `dy = 0` у `drawRoofPart` дає той самий журнал, що до зміни (схема не змінилась); `drawOpenings` детермінований від `seed`, вікон на стіні 40 su ≥ 2; `facadeFor` для `church` → `stone`; вежа з `cone` малює конус вище за стіну на `liftSu`; сегмент муру, що йде на північ (нормаль догори), не малює південну грань.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:run lib/utils/canvas/terrain/settlement/painted` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): painted oblique buildings, towers and walls for settlements`.

### Task 16: Мальований художник і прохід — z-порядок, тіні, ґрунт (видимий зріз 4)

**Files:**
- Create: `lib/utils/canvas/terrain/settlement/painted/paint-top.ts`, `lib/utils/canvas/terrain/settlement/painted/ground-style.ts`
- Modify: `lib/utils/canvas/terrain/settlement/pass.ts` (вибір художника за `settlementLookOf`; зміна вигляду → base і top dirty; `renderFull` — вибраний вигляд), `lib/utils/canvas/terrain/settlement/paint-base.ts` (параметр `look`: у мальованому — `ground-style.ts`: насиченіша трава з текстурою, колії на ґрунтових дорогах, рядки полів сильніші, бруківка `street-cobble-1` на вулицях міста)
- Test: `lib/utils/canvas/terrain/settlement/painted/__tests__/paint-top.test.ts`, доповнити `lib/utils/canvas/terrain/settlement/__tests__/pass.test.ts`

**Interfaces — Produces:**
```ts
export function paintTopPainted(p: PaintCtx, s: Settlement, base: CanvasImageSource, scale: number, sprites: SettlementSprites | null): void;
//   base → shadow layers (prototype 1044–1068, offsets ×1.25 so the cast shadow matches the lifted roof) → standingList(s) in order:
//   house → drawBuildingOblique, tower/wall/gate → fortif.ts, tree/decor/boat/stall → sprite (Task 17) or the prototype painter lifted (fallback) → title + compass (as schematic)
export const PAINTED_GROUND: Record<'c', { grass: string; grassTex: number; rut: number; field: number }>;
```
- [ ] **Step 1: Failing tests:** журнал викликів `paintTopPainted` на селі `seed 42` — будинки й дерева чергуються за `baseY` (дерево перед будинком, якщо його `baseY` більший); тіні малюються до першої стіни; без `sprites` дерева малює процедурний художник; `pass`: зміна `stampLook` → обидва художники викликані, `paintTop` схеми — ні; `renderFull` у мальованому вигляді викликає `paintTopPainted`.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:related lib/utils/canvas/terrain/settlement/pass.ts` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): painted settlement look — depth-sorted oblique painter`.
- [ ] **Step 6 (контролер, браузер):** село й місто `seed 42` у мальованому вигляді поруч із `ref-island-editor.png` і зі схемою того ж seed: перемикання не зсуває об'єкти; стіни видно лише південні; тіні на SE; мур із вежами читається; час `paintTop` столиці ≤ 150 мс (лог). Скріни `C16-{village,city}-{painted,schematic}.png`. Пройдено → `DEFAULT_SETTLEMENT_LOOK = 'painted'` (окремий коміт), запис у ledger.

### Task 17: Спрайти `st-*` — дерева, реквізит, човни, вітряки

**Files:**
- Create: `lib/utils/canvas/terrain/settlement/painted/sprites.ts`
- Modify: `lib/utils/canvas/terrain/assets.ts` (локація в мальованому вигляді: завантажити категорії `st-*`, що є в `STAMP_CATALOG.color`), `lib/utils/canvas/terrain/settlement/pass.ts` (передати `SettlementSprites`)
- Test: `lib/utils/canvas/terrain/settlement/painted/__tests__/sprites.test.ts`, доповнити `lib/utils/canvas/terrain/__tests__/assets.test.ts`

**Interfaces — Produces:**
```ts
export const SPRITE_FOR: {
    tree: Record<STree['sp'], string>;          // oak → st-tree-oak, birch → st-tree-birch, poplar → st-tree-poplar, pine → st-tree-pine, willow → st-tree-willow, bush → st-bush, fruit → st-tree-fruit
    decor: Partial<Record<SDecor['t'], string>>; // well, hay, wheel(watermill), windmill, grave, sign, barrel, forge → st-*
    boat: (b: SBoat) => string;                 // ship → st-ship, sail → st-sailboat, else st-boat
    stall: string;                              // st-stall
};
export interface SettlementSprites { has(cat: string): boolean; draw(c: CanvasRenderingContext2D, cat: string, at: { x: number; y: number; sizeSu: number; a?: number; id: number; tint: [number, number, number] }): void }
export function createSettlementSprites(images: Map<string, CanvasImageSource>, catalog: Catalog): SettlementSprites;
//   variant = id % variants (stable per object); size from object (tree r·2.4, decor s, boat len) in su; anchor bottom-centre at the footprint base;
//   contact shadow (6j ellipse) + ground grading (stamp-grade tint, strength .25); boats rotate only by mirroring (a in (π/2, 3π/2) → flip), not by rotation
```
- [ ] **Step 1: Failing tests:** `SPRITE_FOR.tree.pine === 'st-tree-pine'`; каталог-фікстура без `st-tree-birch` → `has` false → художник бере процедурне дерево (журнал); варіант стабільний для того самого `id` і різний для сусідніх; човен з `a = π` дзеркалиться; `assets` для локації в мальованому вигляді просить `st-*` з каталогу, у схемі — ні.
- [ ] **Step 2–4:** FAIL → implement → тести PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): painted settlement sprites with procedural fallback`.

### Task 18: Редагування в мальованому вигляді — хіт-тест, примара, мініатюри (видимий зріз 5)

**Files:**
- Modify: `components/terrain/location/settlementTools.ts` (гумка-клік і вибір під курсором у мальованому — `pickStanding`; радіусна гумка — без змін, у su), `lib/utils/canvas/terrain/settlement/ghost.ts` (`drawSettlementGhost(..., look)`: мальований — `drawBuildingOblique` з `globalAlpha .65` + обвідка основи зеленим/червоним на землі), `lib/utils/canvas/terrain/settlement/swatches.ts` + `lib/hooks/terrain-location/useSettlementSwatches.ts` (мініатюри в поточному вигляді, кеш за `style+look`)
- Test: доповнити `components/terrain/location/__tests__/settlementTools.test.ts`, `lib/utils/canvas/terrain/settlement/__tests__/{ghost,swatches}.test.ts`

- [ ] **Step 1: Failing tests:** у мальованому вигляді клік гумкою в точку даху передньої будівлі (поза її основою, у межах силуету) видаляє її, а не задню; та сама точка в схемі — нічого (поза основою); примара в мальованому малює стіну й обвідку основи; мініатюри для `painted` і `schematic` кешуються окремо (художник викликано по разу на вигляд); причина відмови однакова в обох виглядах (той самий `validate`).
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:related` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): editing in the painted settlement look`.
- [ ] **Step 6 (контролер, браузер):** у мальованому вигляді поставити таверну, групу хат, мур із вежами, пристань; стерти дерево за будинком і будинок за вежею; перемкнути на схему й назад — усе на місці; зберегти → запекти → гравець бачить мальований вигляд. Поруч `ref-island-editor.png`. Скріни `C18-{edit,player}.png`.

### Task 13: Прибирання, документація, фінальна перевірка

**Files:**
- Modify: `docs/architecture/terrain.md` (розділ «Локації» переписати: модель `settlement`, su і `k`, генератор + golden, прохід поселення (вода GL + Canvas2D + віньєтка, кеш, різкість), `ctx.filter`-фолбек, редактор (інструменти, `onKey`, `before`, примара, мініатюри), формат anim A=150/50, C6), `docs/STATUS.md`, `lib/onboarding/whats-new.ts` (оновити `2026-12-17-terrain-location`) + `messages/*/whatsNew.json`, help-стаття локацій, якщо є; `.claude/rules/db-deploy.md` або STATUS — `NODE_OPTIONS=--max-old-space-size=8192` для `next build` (ризик зі спеки)
- Modify: `.superpowers/sdd/2026-12-18-terrain-rework-c-settlement/progress.md` (рулінги, відхилення від прототипу, відкладене)

- [ ] **Step 1:** `grep -rn "buildings\|Building\b\|generate/location\|roof-images\|setBuildings" lib components app types` — нуль залишків; невикористані ключі `terrain.location.*` прибрані з обох мов.
- [ ] **Step 2:** `pnpm cycles`; `NODE_OPTIONS=--max-old-space-size=10240 pnpm exec tsc --noEmit`; повний `pnpm test:run` (один процес, без паралельного лінту) — усе зелене; `pnpm lint:dirs --changed main`.
- [ ] **Step 3:** документація й ledger.
- [ ] **Step 4: Commit** `chore(terrain): settlement docs, what's new, cleanup`.
- [ ] **Step 5 (контролер): Перевірка C зі спеки повністю** — у **обох виглядах** (схема поруч зі скрінами 04–06 і живим прототипом; мальований поруч із `ref-island-editor.png`; документація — розділ «Два вигляди», `stampLook` у локації, коса геометрія, спрайти `st-*`): село/містечко/місто з тим самим seed; кожен інструмент палітри (примара, постановка, відмова з причиною); мур із вежами, дорога з мостом, пристань; пергамент; запечена карта маркера в гравця (анімована вода); бій і світ — один швидкий прохід (нічого не змінилось). Скріни `C13-*`. Потім фінальне рев'ю Opus на diff плану C (рядки `minor (deferred)` і `Ruling:` з ledger — рецензенту) і одна хвиля виправлень. Прибрати тестові карти/маркери, створені під час перевірок.

## Браузерні кроки (контролер)

- Білд: зупинити старий `next start`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm build:local`; `RATE_LIMIT_ALLOW_MEMORY=1 pnpm exec next start -p 3000` (`run_in_background`). Не правити код під час білду; після білду — **свіжа вкладка**.
- Прототип: `cd /Users/silentfox/Work/terrain-src/world-proto && python3 -m http.server 8765` → `http://127.0.0.1:8765/location.html`; seed у прототипі — той самий рядок, що число seed у застосунку (`42` ↔ `42`); розмір прототипу 1400×1000 = «Середній» на новій вкладеній карті (7:5).
- Кампанія HOMM5 `cmuylhk0c0001ia06lg5eommv`, `/dm/world`, маркер → вкладена карта (локація відкривається з маркера; «Нова карта» в списку карт створює **світову** вкладену карту — не плутати). DM уже залогінений у вікні розширення. Кадр знімків 1512×797.
- Помилки рендерера — `console.error('[terrain] …')`; шейдери можна перевірити без білду (дамп рядка через `tsx` → компіляція в порожній сторінці).
