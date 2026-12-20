# Terrain rework B — карта світу: план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** світ малюється й генерується в моделі 11 каналів (суша, біоми, ефекти) і рендериться шейдером прототипу `world-proto/index.html` (берег, мілина, хвилі, біоми, пергамент, хуртовина/пекло, процедурні ліси й гори) — у редакторі, у прев'ю генератора, у запіканні та (анімовано) у гравців.

**Architecture:** світ отримує власний прохід рендерера (`lib/utils/canvas/terrain/world/`): GPU-розмиття масок у FBO → основний шейдер `WORLD_FS` (порт `FS`) → наявні проходи шляхів і штампів (автоштампи з процедурних спрайтів + ручні символи каталогу, одним інстансним буфером, сортовано за `y`) → `WORLD_FX_FS` (порт `FXS` + віньєтка). `createTerrainRenderer` диспетчеризує за `scene.mode`; бій і локація лишаються на нинішньому пошаровому проході. Чиста логіка (канали, пензель, CPU-розмиття, розсипання автоштампів, анімаційна маска, генератор) — у `lib/utils/terrain/world/` і `lib/utils/terrain/generate/world/` з тестами. Редактор світу монтується через розширений `TerrainEditorMount` (набір core-інструментів, свій пензель, курсор для extra-інструмента, фільтр штампів).

**Tech Stack:** Next.js 16, React 19, TS strict, WebGL2 (`gl.ts`: `createProgram`/`createTexture`/`uploadImage`/`bindUnit`), Vitest (happy-dom для компонентів), next-intl.

**Spec:** `docs/archive/superpowers/2026-12-18-terrain-rework-design.md` (частина B). Еталон: `/Users/silentfox/Work/terrain-src/world-proto/index.html` (рядки: `FS` 45–117, `FXS` 140–162, `makeSprites` 178–209, `rebuildStamps`/`drawStamps` 211–224, `dab` 231–234, рух пензля 239–240, генератор 250–261, віньєтка 37). Архітектура: `docs/architecture/terrain.md`.

## Global Constraints

- Еталонні числа беруться з прототипу **дослівно**; єдина дозволена адаптація — нормування від розміру сцени (див. «Одиниці»). Будь-яке інше відхилення від прототипу — лише із записом у ledger і причиною.
- **Одиниці.** `WORLD_REF_EDGE = 1536` (ширина сцени прототипу). «Ref-px» = піксель сцени, зведеної до довгої грані 1536: `refScale(size) = 1536 / max(size.w, size.h)`. Шейдерний `px` = `sceneUv * refRes`, де `refRes = size * refScale(size)` — шуми (`px/110`, `px/23`, `px/140`…), масштаби текстур (200–300), зсув тіні `(4,5)`, сітки штампів (10/26) і розміри спрайтів задаються в ref-px. Сигми розмиття прототипу задані в пікселях маски 768 → у масці довжини `L` це `σ · L / 768`.
- **Товщина ліній від `fwidth`** (обвідка берега 0,6–1,6 / 1–2,2, кільця хвиль 1,3 / 0,9): множити на `uPxScale = max(1, zoom · max(size.w,size.h) / 1536)`, щоб при запіканні 4096 і зумі лінія мала товщину прототипу відносно карти, а при зменшенні не зникала.
- Модель світу — канали `WORLD_CHANNELS` (Task 1); код світу **ніколи** не викликає `getMaterial` для `scene.materials` світу (там id каналів, а не матеріали).
- Бій і локація не змінюються ні візуально, ні поведінково (їхні тести мусять лишитись зеленими без правок, окрім явно названих у задачах).
- Не чіпати `scripts/terrain/stampgen/*` (веде окрема сесія) і каталог штампів.
- UI — HUD-кіт/DS, суцільні фони; тексти — ключі в `messages/{uk,en}/terrain.json`; кирилиця в коді заборонена; нові коментарі лише англійською й лише «чому».
- Файли ≤ 500 рядків (`lib/__tests__/file-size.test.ts`); імпорти `@/…`; `lib/utils` не імпортує `lib/server`; компоненти не імпортують `@/lib/api/*`.
- Тести — по одному процесу: `pnpm test:related <files>` / `pnpm test:run <file>`; повний `pnpm test:run` і `pnpm exec tsc --noEmit` — лише в кінці плану. Лінт: `pnpm exec eslint --fix <files>`.
- Виконавці не запускають білд/сервер/браузер. Браузерні перевірки робить контролер (див. «Браузерні кроки»), скріни — `/Users/silentfox/Work/terrain-src/audit-2026-12-18/steps/B<N>-*.png`, поруч зі скріном прототипу того ж сценарію.
- Нічого не пушити; комміти в `feat/terrain-painter`, `git add` лише своїх файлів (у дереві є чужі зміни `scripts/terrain/stampgen/*`).

## Рішення (зафіксовані в плані)

1. **Сцена світу:** `mode: 'world'`, `materials = [...WORLD_CHANNELS]` (рівно 11, 3 маски RGBA), `base: 'ocean'` (лише для схеми; прохід світу його не читає), `fx: []`. Хуртовина/пекло — канали, а не `scene.fx`. Сцена світу з іншим набором `materials` (старі чернетки) нормалізується в порожній світ того ж розміру/seed/стилю (`normalizeWorldScene`), рядків `terrain_art` немає.
2. **Пензель світу — окремий extra-інструмент** (`world-brush`, `B`), core `material`/`eraser` у світі приховані (`mount.coreTools: ['stamp']`). Канали незалежні: правило I8 (віднімання з вищих каналів) до світу не застосовується. Undo — `api.beginMaskEdit()` (одна дія на мазок, тайлові діфи).
3. **Розмиття:** GPU, сепарабельний гаус, у роздільності маски, з даунскейлом для великих σ (`blurPlan`); результати пакуються в 4 RGBA-текстури через `gl.colorMask`: `fields` = (l0, l1, l2, –), `biomeA` = (desert, snow, forest, mount), `biomeB` = (swamp, jungle, savanna, volcanic), `fx` = (blizzard, hell, –, –). Розмиття виконується лише в `draw`, якщо маски змінились (`uploadMasks` ставить прапор), — тобто не частіше за кадр.
4. **Автоштампи** (ліси, гори) — процедурні спрайти, генеруються в рендерері при `setScene` (стиль), розсипаються на CPU з масок (`scatterAutoStamps`) у `renderer.settle()`, який редактор викликає після відпускання пензля, undo/redo, завантаження й зміни стилю, а `bake`/прев'ю — перед `readPixels`. У сцені не зберігаються. Ручні символи — `scene.stamps` (core-інструмент `stamp` з фільтром `WORLD_SYMBOLS`).
5. **Анімація:** редактор світу крутить кадри з `uTime` (24 fps, `subscribe` з `lib/utils/canvas/ticker.ts`; `useReducedMotion` → статичний кадр). **Запікання світу не містить рухомих членів** — кільця хвиль, відблиски і весь FX-прохід (хуртовина, пекло-вогонь/дим/жарини/світіння) вимкнені (`uAnim = 0`), течія й пульс лави заморожені на `BAKE_TIME = 6`; їх домальовує шар гравця з анімаційної маски (інакше кільця подвоюються: запечені статичні + живі). Гравець без WebGL2 бачить запечену карту без хвиль і FX — прийнятно; reduced motion → шар малює один кадр на `BAKE_TIME`, тож вигляд = редактор у статиці.
6. **Анімаційна маска світу** (≤ 512 px, PNG без премультиплікації `encodeMaskPng`): R = `blur9(land)`, G = `blizzard`, B = `hell`, **A = маркер формату**: 200 = світ/кольоровий, 100 = світ/пергамент; легасі-маски (локація, бій) мають A = 255. Шар гравця читає PNG через `decodeMaskPng` і за A обирає світовий шар або нинішній `AnimatedWaterLayer`.

## Review Focus

1. **Мазок біля краю сцени / пензель більший за маску** — даб обрізається межами маски, без винятку й без запису за межі масиву → тест у Task 1 (`worldDab` на `(−5, −5)` і на `(w+3, h/2)`).
2. **Старий формат світу** (сцена `mode:'world'` з `materials` нинішнього `WORLD_ORDER` або порожніми) відкривається в редакторі → порожній світ того ж розміру/seed/стилю, не падіння й не «все — суша» → тест у Task 1 (`normalizeWorldScene`) і Task 6 (flow відкриває нормалізовану сцену).
3. **Нестандартний розмір:** висока карта 2:3, крихітне прев'ю (довга грань 192), маска 1×N — розмиття, сітка штампів і анімаційна маска не дають NaN/порожнечі/нескінченних циклів → тести в Task 2 (`blurPlan`, `scatterAutoStamps`, `worldAnimMaskPixels` на 2:3 і 192-px масках).
4. **Undo/redo після мазка лісу** повертає й маску, і автоштампи (ліс зникає з полотна, не лише з маски) → тест у Task 6 (`settle` викликано після undo/redo).
5. **Гравець із reduced motion / без WebGL2 / з легасі-маскою локації** — статичний кадр / лише картинка / нинішній `AnimatedWaterLayer` → тест у Task 8.

---

### Task 1: Канали світу, сцена, пензель

**Files:**
- Create: `lib/constants/terrain/world-channels.ts`
- Create: `lib/utils/terrain/world/scene.ts`
- Create: `lib/utils/terrain/world/brush.ts`
- Test: `lib/utils/terrain/world/__tests__/scene.test.ts`, `lib/utils/terrain/world/__tests__/brush.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // world-channels.ts
  export const WORLD_CHANNELS = ['land','forest','mount','desert','snow','swamp','jungle','savanna','volcanic','blizzard','hell'] as const;
  export type WorldChannel = (typeof WORLD_CHANNELS)[number];
  export const WORLD_MASK_COUNT = 3;
  export const worldSlot = (c: WorldChannel) => ({ mask: i >> 2, channel: i & 3 }); // i = WORLD_CHANNELS.indexOf(c)
  export const WORLD_REF_EDGE = 1536;
  export const PROTO_MASK_EDGE = 768;
  export const refScale = (size: { w: number; h: number }) => WORLD_REF_EDGE / Math.max(size.w, size.h, 1);
  export type WorldBrushId = 'land' | 'sea' | Exclude<WorldChannel, 'land'>;
  export const WORLD_BRUSHES: readonly WorldBrushId[]; // order: land, sea, forest, mount, desert, snow, swamp, jungle, savanna, volcanic, blizzard, hell
  // blur sigma in prototype mask px (768): land at three scales, then per channel
  export const WORLD_BLUR = { land: [1, 9, 32], desert: 5, snow: 5, forest: 3, mount: 3, swamp: 5, jungle: 5, savanna: 5, volcanic: 5, hell: 8, blizzard: 10 } as const;
  export const WORLD_TEXTURES = { grass: 'jungle-floor-2', grass2: 'savanna-grass-1', desert: 'desert-dunes-2', snow: 'tundra-1', sea: 'sea-floor-1', rock: 'volcanic-rock-1', bog: 'peat-bog-1' } as const; // files under /assets/textures/<name>.webp
  export const WORLD_SYMBOLS = ['castle','city','town','village','tower','ruins','volcano','palm','hill','tree-dead'] as const;
  export const BAKE_TIME = 6;

  // world/scene.ts
  export function emptyWorldScene(size: {w:number;h:number}, style: TerrainStyle, seed: number): TerrainScene; // emptyScene('world', …, 'ocean') + materials = [...WORLD_CHANNELS]
  export function isWorldChannelScene(scene: TerrainScene): boolean; // mode 'world' && materials deep-equals WORLD_CHANNELS
  export function normalizeWorldScene(scene: TerrainScene): TerrainScene; // channel scene → as is; otherwise emptyWorldScene(scene.size, scene.style, scene.seed) keeping stamps whose type ∈ WORLD_SYMBOLS, paths of kind 'road', labels
  export function worldMaskSet(size: {w:number;h:number}): MaskSet; // createMaskSet(...worldMaskSize(size.w, size.h), WORLD_MASK_COUNT)

  // world/brush.ts — port of prototype dab(): radial gradient stops (0: a, 0.6: a·0.8, 1: 0), composited "source-over" into one channel
  export interface WorldDab { x: number; y: number; r: number } // mask px
  export function worldBrushTarget(brush: WorldBrushId, erase: boolean): { channel: WorldChannel; white: boolean; alpha: (density: number) => number };
  //   'sea' → { channel: 'land', white: erase }, others → { channel: brush, white: !erase }
  //   alpha: land/sea → 0.9 constant; others → density * 0.6
  export function worldDab(set: MaskSet, slot: { mask: number; channel: number }, dab: WorldDab, paint: { white: boolean; alpha: number }): DirtyRect | null;
  //   v' = v + ((white ? 255 : 0) - v) * a(d), a(d) = alpha * g(d/r), g piecewise linear 0→1, 0.6→0.8, 1→0, d ≥ r untouched; returns clipped rect or null if fully outside
  export function worldStrokeDabs(from: {x:number;y:number}, to: {x:number;y:number}, r: number): WorldDab[];
  //   prototype spacing: step = max(1, r/4); dabs at t = step, 2·step … ≤ dist (excludes `from`); empty when dist < step
  ```

- [ ] **Step 1: Failing tests (`brush.test.ts`):**
  - `worldBrushTarget('sea', false)` → `{ channel: 'land', white: false }`, alpha 0.9; `('sea', true)` → white true; `('forest', false).alpha(0.7)` ≈ 0.42; `('land', false).alpha(0.1)` = 0.9.
  - `worldDab` on a 32×32 zero set, slot `worldSlot('forest')`, dab `{x:16,y:16,r:8}`, white, alpha 1: centre = 255, pixel at d=4.8 (0.6r) ≈ 204 (±2), pixel at d ≥ 8 = 0; other three channels of that mask untouched.
  - Two identical white dabs alpha 0.5 at centre: 0 → 128 → 191 (±1) (source-over, not additive).
  - Black dab alpha 0.9 on 255 → 26 (±1).
  - Edge: dab at `(-5,-5,r=8)` and at `(w+3, h/2, r=8)` — no throw, returned rect clipped to `[0,w)×[0,h)` (or `null` when nothing inside); array length unchanged.
  - `worldStrokeDabs({x:0,y:0},{x:10,y:0}, 8)` → x = 2,4,6,8,10; `r = 1` → step 1; `dist < step` → `[]`.
- [ ] **Step 2: Failing tests (`scene.test.ts`):** `emptyWorldScene` has 11 materials in `WORLD_CHANNELS` order, `mode 'world'`, `fx: []`; `worldSlot('blizzard')` = `{mask:2, channel:1}`, `worldSlot('hell')` = `{mask:2, channel:2}`; `normalizeWorldScene` of a scene with `materials: ['sea-shallow','land']` and stamps `[mountain, castle]` → channel scene, keeps only `castle`, same size/seed/style; a channel scene is returned by reference; `worldMaskSet({w:4096,h:2731}).data.length === 3`, `w === 1024`.
- [ ] **Step 3: Run** `pnpm test:run lib/utils/terrain/world` → FAIL (modules missing).
- [ ] **Step 4: Implement** the three files (signatures above; `worldMaskSize` from `lib/utils/terrain/world-size.ts`, `emptyScene` from `lib/utils/terrain/scene.ts`).
- [ ] **Step 5: Run** → PASS; `pnpm exec eslint --fix` on the files.
- [ ] **Step 6: Commit** `feat(terrain): world channel model, scene and brush dab`.

### Task 2: CPU-розмиття, автоштампи, анімаційна маска (чисті функції)

**Files:**
- Create: `lib/utils/terrain/world/blur.ts`, `lib/utils/terrain/world/auto-stamps.ts`, `lib/utils/terrain/world/anim-mask.ts`
- Test: `lib/utils/terrain/world/__tests__/{blur,auto-stamps,anim-mask}.test.ts`

**Interfaces:**
- Consumes: `WORLD_CHANNELS`, `worldSlot`, `WORLD_BLUR`, `PROTO_MASK_EDGE`, `refScale` (Task 1); `mulberry32` (`lib/utils/common/rng.ts`).
- Produces:
  ```ts
  // blur.ts
  export function readChannel(set: MaskSet, c: WorldChannel): Float32Array;            // 0..1, length w*h
  export function gaussBlur(src: Float32Array, w: number, h: number, sigma: number): Float32Array; // 3 box passes (Kovesi box sizes), clamp-to-edge, sigma ≤ 0 → copy
  export const maskSigma = (protoSigma: number, set: { w: number; h: number }) => protoSigma * Math.max(set.w, set.h) / PROTO_MASK_EDGE;
  // GPU plan (used by Task 4): downscale so the per-pass kernel stays ≤ 25 taps
  export function blurPlan(sigmaMaskPx: number): { down: 1 | 2 | 4 | 8; sigma: number; radius: number }; // radius = ceil(3·sigma), sigma = sigmaMaskPx / down

  // auto-stamps.ts — port of rebuildStamps()+drawStamps() selection logic
  export type AutoStampKind = 'tree' | 'pine' | 'mount' | 'mount-desert';
  export interface AutoStamp { kind: AutoStampKind; v: number; x: number; y: number; s: number } // v 0..7 variant; x,y scene units, anchor bottom-centre; s = prototype scale (tree .85+m·.35, mount .8+m·.6)
  export function scatterAutoStamps(set: MaskSet, size: {w:number;h:number}, seed: number, style: TerrainStyle): AutoStamp[];
  ```
  Правила `scatterAutoStamps` (прототип 211–224, у ref-px): `L = blur(land, 9)`, `S = blur(snow, 5)`, `D = blur(desert, 5)` (через `maskSigma`), `F`/`Mo` — сирі `forest`/`mount`. `scat(cellRef, mask, kind)`: `cell = cellRef / refScale(size)` (одиниці сцени), для кожної клітинки `rng = mulberry32(gx*73856093 ^ gy*19349663 ^ cellRef*83492791 ^ seed)`, `x = (gx + rng())·cell`, `y = (gy + rng())·cell`; семпл масок у `(x,y)` (nearest, clamp); пропуск якщо `L < .64` або `rng() > m·1.15`; далі `v = rng()`. Дерева — `cellRef 10` з `F`, гори — `26` з `Mo`. Дерево → `pine`, якщо `S > .4 || v > .8`; гора → `mount-desert`, якщо `style === 'color' && D > .5`. `v` у виході = `floor(v·8)`. Результат відсортовано за `y`.
  ```ts
  // anim-mask.ts — Decision 6
  export const WORLD_ANIM_FORMAT = { color: 200, ink: 100, legacy: 255 } as const;
  export function worldAnimMaskPixels(set: MaskSet, style: TerrainStyle): { w: number; h: number; rgba: Uint8ClampedArray }; // ≤ ANIM_MASK_MAX_PX (512) long edge; R = gaussBlur(land, maskSigma(9)) resampled, G = blizzard, B = hell, A = format
  export function animFormatOf(rgba: Uint8ClampedArray): 'world-color' | 'world-ink' | 'legacy'; // by A of pixel 0: 200/100, anything else legacy
  ```
  `ANIM_MASK_MAX_PX` імпортувати з `lib/utils/canvas/terrain/bake.ts` **не можна** (utils → canvas); перенести константу в `lib/constants/terrain/world-channels.ts` і реекспортувати з `bake.ts`.

- [ ] **Step 1: Failing tests:**
  - `gaussBlur`: constant field stays constant; a single 1.0 pixel in 64×64 with σ=4 — sum preserved (±1 %), peak < 0.05, symmetric left/right; σ=0 → equal copy; 1×N input does not throw.
  - `blurPlan(1)` → `down 1`; `blurPlan(43)` → `down ≥ 4`, `radius ≤ 25`; монотонне `down`.
  - `scatterAutoStamps`: all-zero masks → `[]`; land=1 everywhere + forest=1 on 1536×1024 scene with 768×512 mask → кількість дерев рівно `ceil(1536/10)·ceil(1024/10) = 154·103 = 15862` (при `m = 1` умова `rng() > 1.15` ніколи не спрацьовує, `L = 1` усюди; семпл за межею — clamp), усі `x ∈ [0, size.w + cell)`, `y ∈ [0, size.h + cell)`, відсортовано за `y`; той самий seed → глибоко рівний результат, інший seed → інший; масштабування: сцена 4096×2731 з тією ж маскою дає **ту саму кількість** (сітка в ref-px); snow=1 → усі дерева `pine`; desert=1 + `color` → гори `mount-desert`, `ink` → `mount`; land=0 → `[]` навіть із forest=1; тонка смуга суші (land=1 лише в 3 px від краю) → дерев немає (`L < .64`).
  - Висока сцена 1024×1536 і маска 192×288 — без NaN і з координатами в межах.
  - `worldAnimMaskPixels` на масці 1024×683 → `w=512,h=341`; land=1 → R ≈ 255 у центрі; A = 200/100 за стилем; `animFormatOf` розпізнає 200/100/255 і повертає `legacy` для 0.
- [ ] **Step 2: Run** `pnpm test:run lib/utils/terrain/world` → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): world CPU blur, auto-stamp scatter and anim mask`.

### Task 3: Генератор світу пише канали

**Files:**
- Modify: `lib/utils/terrain/generate/world/index.ts`, `lib/utils/terrain/generate/world/stamps.ts`, `lib/utils/terrain/generate/world/metrics.ts`, `lib/utils/terrain/generate/world/preview.ts`
- Delete if unreferenced after the change: `lib/utils/terrain/generate/world/soften.ts` (+ its test), `WORLD_ORDER`/`slotOf` у `biomes.ts` (перевірити `grep -rn "WORLD_ORDER\|slotOf\|softenBiomes" lib components`)
- Test: `lib/utils/terrain/generate/world/__tests__/{determinism,variety,stamps,rivers}.test.ts` (оновити), new `channels.test.ts`

**Interfaces:**
- Consumes: Task 1 (`emptyWorldScene`, `worldMaskSet`, `worldSlot`), наявні `generateHeights`, `generateClimate`, `priorityFlood`, `traceRivers`, `classifyLand`, `rasterizePath`, `SEA_LEVEL`.
- Produces: `generateWorld(args): { scene, masks }` і `generateWorldDetail` з тими ж сигнатурами; `scene` — канальна сцена (`isWorldChannelScene === true`), `masks.data.length === 3`.

Правила запису (на піксель маски, `u,v` як зараз):
- `land = h > SEA_LEVEL ? 255 : 0` (бінарно, як прототип; берег дає розмиття + шум шейдера). Озера (`lakeDepth > 0.008`) → `land = 0`.
- Біом з `classifyLand(...)` (warp — як зараз) → канал: `desert`→desert 255; `snow`→snow 255; `tundra`→snow 140; `forest-floor`→forest 255; `jungle`→jungle 255 і forest 200; `swamp`→swamp 255 і forest 90; `savanna`→savanna 255; `volcanic`→volcanic 255 і mount 255; `mountain-rock`→mount 255; `grass`/`land` → нічого (база — трава).
- Додатково гори з хребтового шуму, як прототип рядок 254–255: `ridge = 1 − |fbm(u·7+40, v·7+11, 4) − .5|·2`, `mount = max(mount, land · smooth(SEA+.08, SEA+.18, h) · smooth(.62, .8, ridge))` (шум — наявний `fbm(valueNoise(seed+77), …)`).
- `blizzard = snow · smooth(.4, .6, fbm(u·5+9, v·5, 3))`; `hell = 0`.
- `forest = forest · (1 − mount/255)` (ліс не росте на горах, прототип 258).
- Ріки: `rasterizePath` у тимчасовий одноканальний `createMaskSet(w,h,1)` (канал 0, `taper: true`, ширина як зараз), потім `land = land · (1 − river/255)`. `scene.paths` — ріки лишаються даними (`kind:'river'`), рендерер їх не малює.
- Штампи генератора: лише `volcano` (центри вулканів, як зараз у `placeWorldStamps`); ліси/гори/пальми тепер автоштампи. `WORLD_STAMP_TYPES` звузити до `['volcano']` або видалити, якщо тест/імпорти дозволяють.
- `structuralMetrics` переписати на частки каналів (land, forest, mount, desert, snow, swamp, jungle, savanna, volcanic) + кількість рік; `variety.test` (20 seed-ів, ≥ 95 % пар різні) лишається.
- `renderWorldPreview` (CPU-фолбек прев'ю без WebGL2): вода `#2f5c78`, суша `#6b8a3e`, змішування біомів кольорами (desert `#d9b46a`, snow `#eef3f8`, forest `#3d5a2a`, mount `#8a7a5e`, swamp `#4a5a3a`, jungle `#2f6b2a`, savanna `#b8a85a`, volcanic `#4a3a33`) за значенням каналу.

- [ ] **Step 1: Failing test `channels.test.ts`:** згенерований світ (seed 7, 1536×1024) — `isWorldChannelScene`; частка `land` 0.2–0.8; є пікселі `forest` і `mount`; жодного пікселя, де `land=0` і `forest>0`; `blizzard ≤ snow` поелементно; ріка (якщо є) — уздовж її точок `land` < 128 хоча б у 80 % семплів; `scene.stamps` містить лише `volcano`.
- [ ] **Step 2: Run** `pnpm test:run lib/utils/terrain/generate/world` → нові тести FAIL.
- [ ] **Step 3: Implement**; оновити `determinism`/`stamps`/`rivers`/`variety` тести під канали (суть тестів не послаблювати: детермінованість — глибока рівність масок і сцени для однакового seed; ріки — закінчуються в морі/озері).
- [ ] **Step 4: Run** `pnpm test:related lib/utils/terrain/generate/world/index.ts` → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): world generator writes channel masks`.

### Task 4: Прохід світу в рендерері (розмиття + `WORLD_FS` + `WORLD_FX_FS`)

**Files:**
- Create: `lib/utils/canvas/terrain/world/shaders.ts` (`WORLD_FS`, `WORLD_FX_FS`, `BLUR_FS`, `WORLD_VS`)
- Create: `lib/utils/canvas/terrain/world/blur-pass.ts`
- Create: `lib/utils/canvas/terrain/world/pass.ts`
- Modify: `lib/utils/canvas/terrain/renderer.ts` (диспетчер, `draw(view, time?)`, `settle()`, `animated`), `lib/utils/canvas/terrain/assets.ts` (гілка світу), `lib/utils/canvas/terrain/preview.ts` (`settle()` перед `readPixels`)
- Test: `lib/utils/canvas/terrain/world/__tests__/{shaders,blur-pass}.test.ts`, оновити `lib/utils/canvas/terrain/__tests__/{assets,preview}.test.ts`

**Interfaces:**
- Consumes: Task 1/2 (`WORLD_*`, `blurPlan`, `maskSigma`, `refScale`), `gl.ts`.
- Produces:
  ```ts
  // renderer.ts (additions; battle/location paths unchanged)
  interface TerrainRenderer {
      draw(view: TerrainView, time?: number): void;   // time in seconds, default BAKE_TIME
      settle(): void;                                  // world: recompute auto stamps if masks changed since last settle; others: no-op
      readonly animated: boolean;                      // true while the current scene is a world scene
      // setScene / uploadMasks / setStamps / readPixels keep their signatures
  }
  // readPixels on a world scene renders with uAnim = 0 and time = BAKE_TIME (Decision 5)

  // world/pass.ts
  export interface WorldPass {
      setTextures(textures: Map<string, TexImageSource>): void; // keys = WORLD_TEXTURES values
      markMasksDirty(): void;
      drawBase(args: { w: number; h: number; view: TerrainView; scene: TerrainScene; maskTex: WebGLTexture[]; maskSize: {w:number;h:number}; time: number; anim: boolean }): void;
      drawFx(args: same as drawBase): void;            // premultiplied over; includes vignette
      dispose(): void;
  }
  export function createWorldPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): WorldPass | null;

  // world/blur-pass.ts
  export interface BlurTargets { fields: WebGLTexture; biomeA: WebGLTexture; biomeB: WebGLTexture; fx: WebGLTexture }
  export function createBlurPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): { run(maskTex: WebGLTexture[], maskSize: {w:number;h:number}): BlurTargets; dispose(): void } | null;
  export const BLUR_JOBS: readonly { channel: WorldChannel; protoSigma: number; target: keyof BlurTargets; out: 0 | 1 | 2 | 3 }[];
  //   land σ1→fields.r, land σ9→fields.g, land σ32→fields.b, desert→biomeA.r, snow→biomeA.g, forest→biomeA.b, mount→biomeA.a,
  //   swamp→biomeB.r, jungle→biomeB.g, savanna→biomeB.b, volcanic→biomeB.a, blizzard→fx.r, hell→fx.g
  ```

**Блюр (GPU):** на кожну `BLUR_JOBS`: `plan = blurPlan(maskSigma(protoSigma, maskSize))`; H-прохід читає канал маски (`worldSlot`, `uChan` dot) у тимчасову R8/RGBA текстуру розміру `mask/down`, V-прохід пише в ціль (розмір маски, `LINEAR`) з `gl.colorMask` лише на `out`-канал. Гаус-ваги — у шейдері з `uSigma`, `uRadius` (цикл до 25 з `break`), `uDir`. Цілі створюються/перестворюються при зміні розміру маски. `run` викликається з `drawBase` лише якщо `markMasksDirty()` був після останнього `run`.

**`WORLD_FS`** — `FS` прототипу (рядки 45–117) з такими і тільки такими змінами:
- Вхід: `uScene` (розмір сцени), `uView` (x, y, zoom), `uOut`; `vec2 sp = uView.xy + vec2(gl_FragCoord.x, uOut.y - gl_FragCoord.y) / uView.z; vec2 vUv = sp / uScene;` поза `[0,1]²` → `o = vec4(0)` і `return`. `uRes` = `refRes` (Global Constraints), `px = vUv * uRes`.
- Семплери: `l0/l1/l2` → `uFields.r/.g/.b`; `mD,mS,mF,mM` → `uBiomeA.rgba`; `mH` → `uFx.g`; нові `swamp, jungle, savanna, volcanic` → `uBiomeB.rgba`; текстури `tGrass,tGrass2,tDesert,tSnow,tSea,tRock` + `tBog` (усього 4 + 7 = 11 юнітів).
- Ширини від `fwidth` множаться на `uPxScale`: `dpx = abs(f-.5)/max(aa,1e-4)/uPxScale`; `ring(r,t,w)` — `w*uPxScale` замінити так: `d = abs(r-t)/max(fwidth(r),1e-4)/uPxScale`.
- `uAnim` (0/1): множник на `waves` і `gl` (відблиски) у кольоровій гілці, на `waves` у пергаменті; `uTime` для `flow` і `pulse` береться як є (у запіканні = `BAKE_TIME`).
- Нові біоми (кольорова гілка, після `gr` з desert/snow, перед `mo`): `float swp=smoothstep(.42,.58,swamp+(fbm(px/38.+4.)-.5)*.35), jun=…(px/44.+6.), sav=…(px/52.+8.), vol=…(px/36.+2.);` `gr=mix(gr, tex2(tBog,px,220.)*vec3(.62,.7,.5), swp*.85); gr=mix(gr, g*vec3(.55,.82,.45), jun*(1.-snw)); gr=mix(gr, mix(g,vec3(.72,.66,.38),.55), sav*(1.-snw)); gr=mix(gr, tex2(tRock,px,190.)*vec3(.42,.36,.34), vol*(1.-snw));` Пергамент: `swp` — горизонтальне штрихування `step(.7,fract(px.y/4.))*swp*.3` чорнилом, `vol` — `gr*vec3(.88,.8,.72)`, `jun`/`sav` — без змін.
- Віньєтка **не тут**, а в `WORLD_FX_FS`.

**`WORLD_FX_FS`** — `FXS` (140–162) з тим самим входом `sp/vUv`, `px = vUv*uRes`; `fB = uFx.r`, `fH = uFx.g`; весь блок хуртовини/пекла множиться на `uAnim` (у запіканні FX немає, Decision 5); наприкінці віньєтка (завжди): `float e=length((vUv-.5)*2.)/1.41421; float vg = uStyle>.5 ? smoothstep(.55,1.,e)*.45 : smoothstep(.65,1.,e)*.35; vec3 vc = uStyle>.5 ? vec3(70.,40.,10.)/255. : vec3(0); acc = vec4(vc*vg,vg) + acc*(1.-vg);` (CSS `radial-gradient(ellipse at center, transparent 65%, rgba(0,0,0,.35) 100%)` / пергамент `55%`, `rgba(70,40,10,.45)`; еліпс farthest-corner).

**Порядок у `render()` для світу:** `drawBase` → `pathLayer.draw` (дороги; ріки світу не малюються — перевірити, що `path-strokes` пропускає `river`) → штампи (Task 5; поки що лише `scene.stamps`) → `drawFx`. Будівлі для світу не малюються.

**`assets.ts`:** для `scene.mode === 'world'`: текстури — `Object.values(WORLD_TEXTURES)` за шляхом `/assets/textures/<name>.webp` через `cache.loader`, передаються в `renderer.setScene(scene, loaded)` (рендерер віддає їх `worldPass.setTextures`); **жодного** `getMaterial` по `scene.materials`; штампи й дахи — як зараз (`scene.stamps`; `buildings` світу немає).

- [ ] **Step 1: Failing tests:**
  - `shaders.test.ts` (рядкові): `WORLD_FS` містить `uPxScale`, `uAnim`, `tBog`, не містить `uniform sampler2D l0`; кількість `uniform sampler2D` = 11; `WORLD_FX_FS` містить віньєтку (`1.41421`) і `uAnim`; `BLUR_FS` містить `uSigma`, `uDir`.
  - `blur-pass.test.ts`: `BLUR_JOBS` покриває всі 11 каналів, land рівно тричі (σ 1/9/32), жодна пара `(target,out)` не повторюється.
  - `assets.test.ts`: світова сцена з `materials = WORLD_CHANNELS` не кидає (раніше `getMaterial('forest')` кидав би), просить у loader рівно 7 текстур `WORLD_TEXTURES`.
  - `preview.test.ts`: `settle` викликається перед `readPixels` (мок рендерера).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** (рендерер ≤ 500 рядків — світову логіку тримати в `world/`). **Step 4: Run** `pnpm test:related lib/utils/canvas/terrain/renderer.ts lib/utils/canvas/terrain/assets.ts lib/utils/canvas/terrain/preview.ts` → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): world render pass — GPU blur, coast shader, fx and vignette`.
- [ ] **Step 6 (контролер, браузер):** діалог «Згенерувати» на `/dm/world` (кампанія HOMM5) — прев'ю показує берег з обвідкою, мілину/глибину, біоми; поруч прототип з тим самим seed (seed різних генераторів не збігаються — порівнюємо вигляд, не форму). Скріни `B4-preview-{app,proto}.png`. Заміряти час прев'ю.

### Task 5: Процедурні спрайти й автоштампи в рендерері

**Files:**
- Create: `lib/utils/canvas/terrain/world/sprites.ts`, `lib/utils/canvas/terrain/world/tint.ts`
- Modify: `lib/utils/canvas/terrain/renderer.ts` (`setStamps` приймає автоштампи; `settle` рахує їх), за потреби винести побудову атласу в `lib/utils/canvas/terrain/stamp-atlas.ts`
- Test: `lib/utils/canvas/terrain/world/__tests__/{sprites,tint}.test.ts`, `lib/utils/canvas/terrain/__tests__/stamp-atlas.test.ts`

**Interfaces:**
- Consumes: Task 2 `scatterAutoStamps`, `AutoStamp`; `mulberry32`.
- Produces:
  ```ts
  // sprites.ts — port of makeSprites() (prototype 178–209), deterministic: rng = mulberry32(seed ^ (kind index * 7919) ^ v)
  export const SPRITE_SS = 4; // supersample: canvas = proto size × SPRITE_SS, drawn with ctx.scale(SPRITE_SS, SPRITE_SS)
  export const SPRITE_PROTO_SIZE: Record<AutoStampKind, { w: number; h: number }>; // tree 26×28 (ink 24×28), pine 22×32 (ink 20×30), mount 70×56
  export function makeWorldSprites(style: TerrainStyle, seed: number, createCanvas?: (w: number, h: number) => HTMLCanvasElement): Map<string, HTMLCanvasElement>;
  //   keys `auto:<kind>:<v>`; 8 variants of tree, pine, mount; 'mount-desert' (color only) = mount variant passed through desertTint
  export const autoStampName = (kind: AutoStampKind, v: number) => `auto:${kind}:${v}`;

  // tint.ts — CSS `sepia(.6) saturate(1.4) hue-rotate(-8deg)` as one 3×3 matrix (W3C Filter Effects matrices), Safari has no ctx.filter
  export function desertTintMatrix(): number[]; // 9 numbers, row-major
  export function applyDesertTint(data: Uint8ClampedArray): void; // in place, alpha untouched
  ```
  Розмір у сцені: `w = proto.w · sc / refScale(size)`, `h` аналогічно; якір: дерево — низ по центру (`y - h`), гора — `y - h·0.9` (прототип 223–224).
  ```ts
  // renderer.setStamps(stamps, images, auto?: { name: string; x: number; y: number; w: number; h: number }[])
  //   auto entries join the same instance buffer and the same y-sort as catalog stamps (anchor already applied: y = bottom)
  ```
  `settle()` для світу: якщо маски змінились від останнього `settle` (або змінився стиль/seed) → `scatterAutoStamps(lastMaskSet, scene.size, scene.seed, scene.style)` → `setStamps(scene.stamps, lastImages, auto)`. Рендерер тримає посилання на останній `MaskSet` з `uploadMasks` і останню мапу зображень штампів із `setStamps`. Спрайти перебудовуються в `setScene`, лише якщо змінився `style` або `seed`.

- [ ] **Step 1: Failing tests:**
  - `tint.test.ts`: матриця = добуток `hueRotate(-8)·saturate(1.4)·sepia(.6)` (порядок застосування CSS: спершу sepia); білий `(255,255,255)` → у межах `±12` від значення, обчисленого незалежно в тесті за W3C-формулами; альфа не змінюється.
  - `sprites.test.ts` (happy-dom з мок-`createCanvas`, що рахує виклики й розміри): `color` → 32 ключі (tree/pine/mount/mount-desert × 8), `ink` → 24 (без `mount-desert`); розмір полотна `tree` = `26·4 × 28·4`; той самий seed → ті самі виклики `arc`/`lineTo` у тому самому порядку (детермінованість), інший seed → відмінні.
  - `stamp-atlas.test.ts` (якщо атлас винесено): автоштампи і штампи каталогу в одному буфері, відсортовані за `y`; запис без зображення пропускається.
- [ ] **Step 2–4:** Run → FAIL; implement; `pnpm test:related lib/utils/canvas/terrain/renderer.ts` → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): procedural world sprites and auto stamps`.
- [ ] **Step 6 (контролер):** прев'ю генератора з лісами й горами (кольоровий і пергамент) поруч зі скрінами прототипу 01 і 03; `B5-preview-{color,ink}.png`.

### Task 6: Редактор світу — пензель, інструменти, анімація

**Files:**
- Modify: `components/terrain/editor/mount.ts` (`coreTools?`, `initialTool?`, `stampTypes?`), `components/terrain/editor/TerrainEditor.tsx` (фільтр core-інструментів, курсор extra-інструмента, rAF-коалесценція малювання, цикл анімації, `settle`), `components/terrain/editor/BrushOptions.tsx` (`stamp.types?`), `lib/hooks/terrain/useTerrainEditor.ts` (`TerrainToolDef.cursor?`, початковий інструмент), `components/terrain/world/WorldTerrainEditor.tsx`, `components/terrain/world/PathTool.ts` (ріка світу врізає `land`), `lib/hooks/terrain/useWorldTerrainFlow.ts` (`emptyWorldScene`, `worldMaskSet`, `normalizeWorldScene` для `mode === 'world'`; локація без змін)
- Create: `components/terrain/world/WorldBrushTool.ts`, `components/terrain/world/WorldBrushPanel.tsx`, `lib/hooks/terrain/useWorldBrush.ts`
- Modify: `messages/{uk,en}/terrain.json` (`terrain.world.brush.*`)
- Test: `components/terrain/world/__tests__/WorldBrushTool.test.ts`, `components/terrain/world/__tests__/WorldBrushPanel.test.tsx`, `components/terrain/editor/__tests__/TerrainEditor*.test.tsx` (доповнити), `lib/hooks/terrain/__tests__/useWorldTerrainFlow.test.tsx` (доповнити)

**Interfaces:**
- Consumes: Task 1 (`worldBrushTarget`, `worldDab`, `worldStrokeDabs`, `worldSlot`, `WORLD_BRUSHES`, `WORLD_SYMBOLS`, `emptyWorldScene`, `worldMaskSet`, `normalizeWorldScene`), Task 4/5 (`renderer.draw(view, time)`, `renderer.settle()`, `renderer.animated`).
- Produces:
  ```ts
  // mount.ts
  interface TerrainEditorMount {
      coreTools?: CoreTerrainTool[];      // default all three; world passes ['stamp']
      initialTool?: string;               // default 'material' (or first available)
      stampTypes?: readonly string[];     // filters BrushOptions stamp select and useTerrainEditor initial stampType
  }
  // useTerrainEditor.ts
  interface TerrainToolDef { cursor?: (api: TerrainEditorApi) => { size: number; dashed: boolean } | null } // size = radius in scene units
  // useWorldBrush.ts — UI state shared by the tool and the panel (the tool reads it through a ref)
  export interface WorldBrushState { brush: WorldBrushId; erase: boolean; size: number; density: number } // size = radius, scene units; density 0.05..1
  export function useWorldBrush(sceneSize: { w: number; h: number }): { state: WorldBrushState; set(patch: Partial<WorldBrushState>): void; ref: { readonly current: WorldBrushState } };
  //   defaults (prototype): brush 'land', erase false, size = 30 / refScale(size) (diameter 60 ref-px), density 0.7; size range [3, 80] ref-px radius → scene units
  // WorldBrushTool.ts
  export function createWorldBrushTool(state: { readonly current: WorldBrushState }): TerrainToolDef; // id 'world-brush', hotkey 'B', icon Brush, labelKey 'world.brush.tool'
  ```
  Поведінка `world-brush`: `down` → `api.beginMaskEdit()`; кожен `down`/`move` → `edit.write(rect, set => …worldDab…, [slot.mask])` з `worldStrokeDabs` між попередньою й поточною точкою (у пікселях маски: `scale = maskSet.w / scene.size.w`, `r = size·scale`); `up` → `edit.commit()`. Мазок не починає `updateScene`. `cursor` → `{ size: state.size, dashed: state.erase }`.

  Панель (`WorldBrushPanel`, у `mount.panels`, показується лише коли активний `world-brush`): сітка пензлів — `HudToolTile` `variant="compact"` з іконкою lucide (land `LandPlot`, sea `Waves`, forest `Trees`, mount `MountainSnow`, desert `Sun`, snow `Snowflake`, swamp `Droplets`, jungle `Palmtree`, savanna `Wheat`, volcanic `Flame`, blizzard `CloudSnow`, hell `Skull`; якщо іконки немає в установленій версії lucide — найближча наявна), `aria-pressed` для активного, тултіп з назвою; `SwitchField` «Стирати»; `Slider` «Розмір» і «Щільність» (щільність прихована для land/sea, бо альфа стала 0.9); перемикач стилю `HudChipTabs` «Кольоровий / Пергамент» → `api.updateScene({ style })`. Ключі `terrain.world.brush.{tool,erase,size,density,style.color,style.ink,names.<WorldBrushId>}` у `uk` (`Суша, Море, Ліс, Гори, Пустеля, Сніг, Болото, Джунглі, Савана, Вулканічна земля, Хуртовина, Пекло`) і `en`.

  `TerrainEditor`:
  - core-інструменти = `mount.coreTools ?? CORE_TOOLS`; хоткеї прихованих не реагують; `MaterialPalette` і `BrushOptions` — лише для видимих core-інструментів; `BrushOptions` отримує `stamp.types = mount.stampTypes`.
  - курсор: core → як зараз; extra з `cursor` → `def.cursor(api)`; інакше `null`.
  - `redraw` більше не малює синхронно: `uploadMasks` одразу, `draw` — через один `requestAnimationFrame` на кадр (коалесценція). Pointer `up`, undo/redo, завершення `loadTerrainAssets` і зміна `scene.style`/`seed` → `renderer.settle()` перед кадром.
  - анімація: якщо `renderer.animated` і не `useReducedMotion()` → `subscribe((now) => draw(view, (now - t0)/1000), { fps: 24 })`; інакше кадри лише на зміни з `time = BAKE_TIME`.

  `WorldTerrainEditor` для `flow.editorProps.mode === 'world'`: `extraTools = [worldBrush, river, road]`, `coreTools: ['stamp']`, `initialTool: 'world-brush'`, `stampTypes: WORLD_SYMBOLS`, `panels` = `WorldBrushPanel` (+ `mountExtras.panels`). Для `location` — усе як зараз.

  `PathTool` ріка: якщо `api.scene.mode === 'world'` → растр у тимчасовий одноканальний набір і `land = land·(1 − river)` через `edit.write(…, [worldSlot('land').mask])`; інакше — як зараз (`lake`).

  `useWorldTerrainFlow` для `mode === 'world'`: `blank()` = `emptyWorldScene(size, 'color', seed)` + `worldMaskSet(size)`; відкриття збереженої сцени → `normalizeWorldScene`; якщо сцену нормалізовано в порожню — маски `worldMaskSet`, а не завантажені.

- [ ] **Step 1: Failing tests:**
  - `WorldBrushTool.test.ts` (фейковий `api` з реальним `MaskSet` і шпигуном `beginMaskEdit`): мазок `down(100,100)`→`move(160,100)`→`up` пензлем `forest` малює в канал `forest` (маска 0, канал 1) і не чіпає `land`; рівно один `commit`; `sea` з `erase:false` зменшує `land`; `cursor` повертає `{size, dashed: erase}`.
  - `WorldBrushPanel.test.tsx`: клік по «Ліс» ставить `brush:'forest'`; щільність прихована для `land`/`sea`; перемикач стилю викликає `updateScene({style:'ink'})`.
  - `TerrainEditor` тест: з `mount.coreTools: ['stamp']` у тулбарі немає «Матеріал»/«Гумка», клавіша `E` нічого не перемикає, `B` вмикає `world-brush`; курсор extra-інструмента рендериться (`BrushCursor` присутній при hover); після `undo` викликано `renderer.settle` (мок рендерера) — Review Focus 4.
  - `useWorldTerrainFlow` тест: `open('paint')` для нової карти світу дає `initialScene` з `WORLD_CHANNELS` і 3 масками; запис зі старою сценою (`materials: ['sea-shallow','land']`) відкривається нормалізованим (Review Focus 2); `mode: 'location'` — без змін (наявні тести зелені).
- [ ] **Step 2–4:** Run → FAIL; implement; `pnpm test:related` на змінені файли → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): world editor — channel brush, symbol stamps, animated canvas`.
- [ ] **Step 6 (контролер, браузер):** «Намалювати» нову карту: острів пензлем «Суша», ліс, гори, сніг, пустеля, хуртовина, пекло; крупний план берега на 300 %; поруч прототип з таким самим мазком; плавність мазка (без лагу) на масці 1024. Скріни `B6-paint-{app,proto}.png`, `B6-coast-300.png`. Undo прибирає ліс.

### Task 7: Запікання світу

**Files:**
- Modify: `lib/utils/canvas/terrain/bake.ts` (`bakeTerrainImage`: `settle()` перед кроками; світ → `uAnim=0`; `bakeAnimMask` для світу → `worldAnimMaskPixels`), `lib/hooks/terrain/useTerrainBake.ts` (без змін логіки, якщо `bakeAnimMask` інкапсулює вибір)
- Test: `lib/utils/canvas/terrain/__tests__/bake-anim.test.ts` (доповнити), `lib/utils/canvas/terrain/__tests__/bake.test.ts` (створити/доповнити)

**Interfaces:**
- Consumes: Task 2 `worldAnimMaskPixels`; Task 4 `settle`, `readPixels` (світ рендерить з `uAnim=0`, `BAKE_TIME`).
- Produces: `bakeAnimMask(scene, set)` — для `isWorldChannelScene(scene)` → `encodeMaskPng(worldAnimMaskPixels(set, scene.style))` (завжди, навіть без снігу/пекла: R потрібен для хвиль); інакше — як зараз. `animMaskPixels` (легасі) для світової сцени не викликається.

- [ ] **Step 1: Failing tests:** світова сцена → `bakeAnimMask` повертає PNG, декодований `decodeMaskPng` має A = 200 (color) / 100 (ink) і R > 0 на суші; бойова сцена — байт-у-байт як до зміни (наявний тест); `bakeTerrainImage` на мок-рендерері викликає `settle` до першого `readPixels`.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:related lib/utils/canvas/terrain/bake.ts` PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): world bake — static base and world anim mask`.
- [ ] **Step 6 (контролер):** «Зберегти» карту з Task 6 → на сторінці світу запечена картинка; порівняти з редактором (без хвиль/FX до Task 8). Перевірити розмір WebP і час запікання. `B7-baked.png`.

### Task 8: Анімований шар світу для гравців

**Files:**
- Create: `components/terrain/world/WorldAnimLayer.tsx`, `lib/utils/canvas/terrain/world/anim-renderer.ts` (WebGL2: `WORLD_ANIM_FS` = кільця хвиль і відблиски з `WORLD_FS` + весь `WORLD_FX_FS` без віньєтки), `lib/hooks/terrain/useWorldAnimMask.ts` (fetch → `decodeMaskPng` → `{ format, rgba, w, h }`)
- Create: `components/terrain/world/TerrainMapAnimLayer.tsx` — вибір шару за `animFormatOf`
- Modify: `components/world/map/view/MapBaseLayer.tsx` (`AnimatedWaterLayer` → `TerrainMapAnimLayer`)
- Test: `components/terrain/world/__tests__/TerrainMapAnimLayer.test.tsx`, `lib/utils/canvas/terrain/world/__tests__/anim-renderer.test.ts`

**Interfaces:**
- Consumes: Task 2 (`animFormatOf`, `WORLD_ANIM_FORMAT`), Task 4 (шейдерні фрагменти — винести спільні GLSL-функції `h/vn/fbm/ring/flakes` у константу `GLSL_NOISE` у `world/shaders.ts`, щоб не дублювати), `subscribe`, `useReducedMotion`.
- Produces:
  ```ts
  export function TerrainMapAnimLayer(props: { animUrl: string | null | undefined; width: number; height: number }): JSX.Element | null;
  //   world-color / world-ink → <WorldAnimLayer>, legacy → <AnimatedWaterLayer> (unchanged), no url → null
  export function createWorldAnimRenderer(canvas: HTMLCanvasElement, mask: { rgba: Uint8ClampedArray; w: number; h: number; style: TerrainStyle }): { resize(w: number, h: number): void; frame(time: number): void; dispose(): void } | null;
  ```
  `WORLD_ANIM_FS`: `wm = R + (fbm(px/140.)-.5)*.25`, `land = smoothstep(.45,.55,R)`; кольоровий: `waves` (4 кільця, `ring(wm, t, 1.3)`) колір `(.8,.92,.92)` альфа `waves*.6*(1.-land)`, відблиски `gl*.18*(1.-land)*smoothstep(0.,.25,R)` (адитивно білим); пергамент: 6 кілець `ring(wm,t,.9)` чорнилом `(.27,.18,.1)` альфа `waves*.55*(1.-land)`; далі FX (хуртовина з G, пекло з B) як `WORLD_FX_FS`. Вихід — premultiplied, канвас `premultipliedAlpha: true`, поверх зображення. `uRes` = ref-нормування з `width/height` карти; backing-розмір = розмір карти, зведений до довгої грані 1536 (як прототип); `uPxScale = 1`.
  Анімація: `subscribe(..., { fps: 24 })`; `useReducedMotion()` → один кадр на `BAKE_TIME`; без WebGL2 → `null` (картинка лишається).

- [ ] **Step 1: Failing tests:**
  - `TerrainMapAnimLayer.test.tsx` (мок `useWorldAnimMask`): A=200 → рендерить `WorldAnimLayer` (`data-terrain-world-anim`), A=255 → `AnimatedWaterLayer` (`data-terrain-water`), `animUrl` null → нічого (Review Focus 5).
  - `WorldAnimLayer` з `useReducedMotion → true`: `frame` викликано рівно раз із `BAKE_TIME`, `subscribe` не викликано; `createWorldAnimRenderer → null` → компонент повертає `null`.
  - `anim-renderer.test.ts` (рядкові): `WORLD_ANIM_FS` містить `ring(` і `flakes(`, не містить `tSea`/`uFields`.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:related components/world/map/view/MapBaseLayer.tsx` PASS (наявні тести карти світу зелені); eslint.
- [ ] **Step 5: Commit** `feat(terrain): animated world layer for players`.
- [ ] **Step 6 (контролер):** сторінка світу гравцем (тестовий акаунт гравця) і ДМ-ом: хвилі біля берега рухаються, хуртовина/пекло в русі, вигляд = редактор (скрін поруч); `prefers-reduced-motion` (DevTools emulation) — статичний кадр; карта локації (легасі) — вода як раніше. `B8-player-{color,ink}.png`, коротке GIF хуртовини/пекла.

### Task 9: Прибирання, документація, фінальна перевірка

**Files:**
- Modify/Delete: світові матеріали без використання в `lib/constants/terrain/materials/world.ts` — лишити `ocean` і ті, що мають `'battle'` у `modes` (`forest-floor`, `snow`, `swamp`, `tundra`); решту (`sea-shallow`, `lake`, `land`, `desert`, `savanna`, `jungle`, `volcanic`, `mountain-rock`) видалити, **якщо** `grep -rn "'<id>'" lib components app systems` не знаходить споживачів поза світовим генератором/тестами (бойові генератори, `LEGACY_FLOOR_TO_MATERIAL`, i18n-ключі палітри); ключі `messages/*/terrain.json` видалених матеріалів прибрати. `AnimatedWaterLayer` лишається (легасі-локації). Відкладену дрібницю A «дубль `grass` у палітрі світу» закрити: палітри матеріалів у світі більше немає — тест A, послаблений до «at least one», повернути до суворого або видалити, якщо він про світ.
- Modify: `docs/architecture/terrain.md` (розділ «Світ (частина 2)» → «Світ (план B)»: канали, одиниці/нормування, прохід рендерера, автоштампи/`settle`, запікання без рухомих членів, формат анімаційної маски A=200/100/255, шар гравця), `docs/STATUS.md`.
- Modify: `.superpowers/sdd/2026-12-18-terrain-rework-b-world/progress.md` (ledger: рулінги, відхилення від прототипу, відкладене).

- [ ] **Step 1:** прибирання за правилами вище; `pnpm test:related` на змінені файли.
- [ ] **Step 2:** `pnpm cycles`; `pnpm exec tsc --noEmit`; повний `pnpm test:run` (один процес, не паралельно з лінтом) — усе зелене; `pnpm lint:dirs --changed main`.
- [ ] **Step 3:** документація й ledger.
- [ ] **Step 4: Commit** `chore(terrain): drop unused world materials; docs for world rework`.
- [ ] **Step 5 (контролер): Перевірка B зі спеки повністю** — згенерований світ і намальований вручну поруч зі скрінами 01–03, крупний план берега (02), пергамент (03), хуртовина й пекло в русі, запечена картинка в гравця = редактор. Скріни `B9-*`. Потім фінальне рев'ю Opus на diff плану B і одна хвиля виправлень.

## Браузерні кроки (контролер)

- Білд: зупинити старий `next start`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm build:local`; `RATE_LIMIT_ALLOW_MEMORY=1 pnpm exec next start -p 3000` (`run_in_background`). Не правити код під час білду.
- Прототип: `cd /Users/silentfox/Work/terrain-src/world-proto && python3 -m http.server 8765` → `http://127.0.0.1:8765/index.html`.
- Кампанія HOMM5 `cmuylhk0c0001ia06lg5eommv`, `/dm/world`; DM уже залогінений у вікні розширення. Карти, створені для перевірки, видаляти після кроку, якщо власник не просив лишити.
- Кадр інструмента знімків (1512×810) ≠ CSS-пікселі сторінки (1600×857).
