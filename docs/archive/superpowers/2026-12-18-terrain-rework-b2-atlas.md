# Terrain rework B2 — «атласний» вигляд світу: план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** мальований вигляд світу наближається до `ref-world-atlas.png`: рельєф із висоти (тіньовий, сніг і скеля за висотою, опційно гори «встають» під кутом), ліс як суцільні крони, приглушена атласна палітра й темне море, хмари й серпанок, широкі ріки, символи `wm-*`. Плюс відкладені виправлення B (шторм, піщана буря, плитки ефектів).

**Architecture:** модель B (канали масок) + 2 канали (`hills`, `cloud`). Висота не зберігається: новий прохід рельєфу в `world/pass.ts` рахує FBO висоти й тіні з розмитих масок лише при їх зміні; `WORLD_FS` у гілці «Мальований» (`uLook = 1`) бере палітру, рельєф і крони з нових GLSL-модулів (`atlas-glsl.ts`, `canopy-glsl.ts`, `relief-glsl.ts`), гілка «Схема» не змінюється. CPU-копія висоти (`lib/utils/terrain/world/relief.ts`) — для акцентів гір, підйому штампів і оберненої проєкції курсора в R2.

**Tech Stack:** Next.js 16, React 19, TS strict, WebGL2 (`gl.ts`), Vitest (happy-dom для компонентів), next-intl.

**Spec:** `docs/archive/superpowers/2026-12-18-terrain-atlas-look-design.md` (розділи «Світ», «Продуктивність», «Міграція»). База — план B `2026-12-18-terrain-rework-b-world.md` і його ledger `.superpowers/sdd/2026-12-18-terrain-rework-b-world/progress.md`. Еталон — `/Users/silentfox/Work/terrain-src/audit-2026-12-18/ref-world-atlas.png`. Архітектура: `docs/architecture/terrain.md`.

**Порядок задач:** 1 → 12, 14, 13 (Task 14 «Підписи» додано після рішення власника 6 у спеці; Task 13 — завершальна).

## Global Constraints

- Гілка «Схема» (`stampLook: 'schematic'`) і пергамент без явної задачі не змінюються ні візуально, ні тестами; бій і локація — теж.
- Числа атласу (палітра, амплітуди, пороги) — у `lib/constants/terrain/atlas.ts`, не розкидані по GLSL: шейдер отримує їх через `#define`, згенеровані з констант (`atlasDefines()`), щоб тюнінг після браузерного кроку був правкою одного файлу.
- Одиниці B (ref-px, `refScaleOf`, `uPxScale`) — без змін; нове: «fx-px» (Task 1) і «relief-res» (Task 4).
- Канали лише дописуються в кінець `WORLD_CHANNELS`; `LEGACY_WORLD_CHANNEL_COUNTS` отримує попередню довжину.
- Не чіпати `scripts/terrain/stampgen/*`, каталог штампів, `components/world/*`, `world-atlas.css` (чужі незакомічені зміни); `git add` лише своїх файлів.
- UI — HUD-кіт/DS, суцільні фони, мініатюри з підписами (`SwatchTile`); тексти — `messages/{uk,en}/terrain.json`; кирилиця в коді заборонена; коментарі англійською й лише «чому».
- Файли ≤ 500 рядків (`renderer.ts` уже 483 — нове в `world/*`, у рендерері ≤ 10 рядків); імпорти `@/…`.
- **Тести (рішення власника):** виконавець запускає лише свої кілька файлів (`pnpm test:run <file>` / `pnpm test:related <files>`), один процес. Повний `pnpm test:run` — лише один раз у кінці епіка (після плану C); у Task 13 — лише зачеплені файли + `tsc` + `pnpm cycles`. Лінт: `pnpm exec eslint --fix <files>`.
- Виконавці (Sonnet) не запускають білд/сервер/браузер. Браузерні кроки — контролер; скріни `/Users/silentfox/Work/terrain-src/audit-2026-12-18/steps/B2-<N>-*.png` поруч із `ref-world-atlas.png` (той самий світ: генератор `seed 4242`, «Континент», ×3, кольоровий, «Мальований» + один намальований вручну острів).
- Нічого не пушити; коміти в `feat/terrain-painter`.

## Рішення (зафіксовані в плані)

1. **Висота виводиться з масок**, не зберігається: `H = base + hills + mountRelief + canopy` (формули — Task 3). Генератор пише `hills` з власної висоти й `mount` як ридж-маску (є).
2. **Канали:** `hills` (група «Штампи суші», пензель щільності як ліс/гори), `cloud` (група «Ефекти»). 27 каналів, 7 масок. Розмиття: `hills` σ 6, `cloud` σ 12; вільних компонент у наявних цілях немає, тож `BLUR_JOBS` отримує одну нову ціль `relief0 = (hills, cloud, –, –)` (sampler `uRelief0`). `TERRAIN_LIMITS` (materials 28, masks 7) уже вміщує 27 каналів.
3. **Прохід рельєфу** — у `world/relief-pass.ts`, викликається з `pass.ts` після розмиття, лише коли маски змінились і не під час мазка (`settle()` і завантаження; під час мазка — стара тінь). FBO: `height` (R16F з `EXT_color_buffer_float`, інакше RG8 16 біт), `shade` RGBA8 = (ламберт, кинута тінь, порожнини, схил). `reliefRes = min(2048, ceil(max(w,h)/2))` по довгій грані.
4. **Світло** — з NW (`L = normalize(-0.55, -0.83, 0.9)`, як `LDIR` прототипу поселення й спрайти), висота сонця ~40°.
5. **R2 (косий рельєф)** — окрема задача з порогом (спека, рішення власника 2): uniform `uLift` (0 = вимкнено). Без проходження порогу `uLift = 0` лишається типовим, код лишається.
6. **Хмари в запіканні нерухомі** (на відміну від інших ефектів): шар гравця їх не анімує й не домальовує — подвоєння нема.
7. **Ріки:** `TerrainPath.ws?: number[]` (ширина в кожній точці, та сама одиниця, що `w`); без `ws` — нинішнє звуження.

## Review Focus

1. **Старий збережений світ** (21/25 каналів, `stampLook: 'painted'`) відкривається: маски доповнені нулями, рельєф лише з гір, без падіння і NaN → тест у Task 2 (`padWorldMasks` 25→27) і Task 3 (`reliefLow` на масках без `hills`).
2. **Порожній світ / суцільна суша / маска 1×N / прев'ю 192** — висота й тінь без NaN, прохід рельєфу не ділить на нуль → тести Task 3–4.
3. **Мазок не блокує кадр** — прохід рельєфу не запускається в `uploadMasks` під час мазка, лише в `settle` → тест у Task 4 (лічильник викликів).
4. **R2: пензель на схилі** малює під курсором (`groundFromScreen`), штамп на горі стоїть на схилі, а не висить → тести Task 8 + браузер.
5. **Гілка «Схема» незмінна** — рядкові тести B на `WORLD_FS` зелені без правок; `uLook = 0` не читає `uShade`.

---

### Task 1: Виправлення B — шторм, піщана буря, плитки ефектів

**Files:**
- Modify: `lib/utils/canvas/terrain/world/fx2-glsl.ts`, `lib/utils/canvas/terrain/world/shaders.ts` (`GLSL_FX`, `GLSL_FLAKES`, `WORLD_FX_FS`), `lib/utils/canvas/terrain/world/anim-renderer.ts` (той самий uniform), `lib/utils/canvas/terrain/world/pass.ts`, `lib/utils/canvas/terrain/world/swatches.ts`
- Test: `lib/utils/canvas/terrain/world/__tests__/{fx2,swatches}.test.ts` (доповнити/створити)

**Interfaces — Produces:**
```ts
// shaders: new uniform `uFxPx` = max(1, 1 / (1.5 · screenPxPerRefPx)); particle layers (rain, flakes, sand grains, embers, motes) sample at `px / uFxPx`
// so a particle is never thinner than ~1.5 screen px; large-scale fields (haze, clouds, banks) keep ref-px.
export const fxPxScale = (view: { zoom: number }, scene: TerrainScene): number; // pass.ts, pure, exported for tests
// swatches.ts
export const FX_SWATCH = { worldScale: 1, refWindow: 300 } as const;           // swatch shows ~300 ref-px
export function fxSwatchTime(id: WorldFxChannel): number;                      // storm → a time inside the flash phase of cell (0,0); others 3
```
Шторм: дощ — довші смуги (`smoothstep(.1,.6,f)`), товщина лінії в fx-px 1,2, імовірність краплі 0,3 → 0,45, альфа 0,45 → 0,8; затемнення під хмарами 0,4 → 0,55; блискавка — клітинка 700 ref-px → 420. Піщана буря: альфа ×0,75 → ×1, «вуаль» кольору ґрунту 0,25 → 0,4, смуги 0,3 → 0,45, піщинки — у fx-px.

- [ ] **Step 1: Failing tests:** `fxPxScale` для ×3, зум «вписати» (екранний px ≈ 3,3 ref-px) → ≈ 2,2; для зуму 400 % ×1 → 1 (не < 1). `fxSwatchTime('storm')` — час, для якого `stormFlash(t, cell(0,0)) > 0` (TS-дзеркало формули фази `per`/`ph` з GLSL, експорт `stormFlashPhase`); рядкові: `GLSL_FX2` містить `uFxPx`, не містить `*.45),acc);}` для дощу. Плитка: `worldSwatchScene('storm')` має `worldScale` відсутній (×1) і `size` такий, що `refScale · 96 ≈ 300`.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:run lib/utils/canvas/terrain/world/__tests__/{fx2,swatches}.test.ts` PASS; eslint.
- [ ] **Step 5: Commit** `fix(terrain): visible storm rain and sandstorm; effect swatches show the effect`.
- [ ] **Step 6 (контролер):** ефекти на ×3 «вписати» і 200 %: дощ видно смугами, піщана буря — щільна охриста завіса, блискавка спалахує; плитки туману/шторму/чарів відрізняються від ґрунту. `B2-1-{storm,sandstorm,swatches}.png`.

### Task 2: Канали `hills` і `cloud`, інструменти, розмиття

**Files:**
- Modify: `lib/constants/terrain/world-channels.ts` (канали, `LEGACY_WORLD_CHANNEL_COUNTS = [11,16,21,25]`, `NATURE_BRUSHES += 'hills'`, `WORLD_FX_CHANNELS += 'cloud'`, `WORLD_BLUR.hills = 6`, `cloud = 12`), `lib/utils/canvas/terrain/world/blur-pass.ts` (`BLUR_JOBS`: ціль `relief0 = (hills, cloud, –, –)`), `lib/utils/canvas/terrain/world/pass.ts` (sampler `uRelief0`), `lib/utils/terrain/world/scene.ts` (`padWorldMasks`), `components/terrain/world/{WorldStampTools.ts,WorldToolPanels.tsx}`, `lib/utils/canvas/terrain/world/swatches.ts` (`hills`, `cloud`), `messages/{uk,en}/terrain.json`
- Test: `lib/utils/terrain/world/__tests__/scene.test.ts`, `lib/utils/canvas/terrain/world/__tests__/blur-pass.test.ts`, `components/terrain/world/__tests__/WorldToolPanels.test.tsx`

- [ ] **Step 1: Failing tests:** `WORLD_CHANNELS.length === 27`, `worldSlot('hills')` = `{mask:6, channel:1}`, `worldSlot('cloud')` = `{mask:6, channel:2}`; `padWorldMasks` сцени з 25 каналами дає 7 масок і нулі в нових каналах, а сцена з 21 — теж 7; `BLUR_JOBS` містить `hills` і `cloud` у цілі `relief0`; панель «Штампи суші» показує плитку «Пагорби», «Ефекти» — «Хмари» з підписами.
- [ ] **Step 2–4:** FAIL → implement → `pnpm test:run` на 3 файли PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): hills and cloud world channels`.

### Task 3: Висота на CPU і константи атласу

**Files:**
- Create: `lib/constants/terrain/atlas.ts`, `lib/utils/terrain/world/relief.ts`
- Modify: `lib/utils/terrain/generate/world/index.ts` (пише `hills`: `255·smooth(SEA+.04, SEA+.12, h)·(1 − mount/255)·0,8`)
- Test: `lib/utils/terrain/world/__tests__/relief.test.ts`, `lib/utils/terrain/generate/world/__tests__/index.test.ts` (доповнити)

**Interfaces — Produces:**
```ts
// atlas.ts
export const RELIEF = { base: 0.12, baseSigma: 32, hills: 0.22, mount: 1, spinePow: 1.5, ridgeMix: 0.45, canopy: 0.05, liftK: 0.04 } as const; // heights in 0..~1.4
export const ATLAS_LIGHT = [-0.55, -0.83, 0.9] as const;
export const ATLAS_PALETTE = { seaDeep: [0.09,0.16,0.19], seaShallow: [0.2,0.32,0.33], grass: [0.38,0.42,0.24], dry: [0.58,0.52,0.33], rock: [0.42,0.39,0.35], snow: [0.9,0.92,0.93], beach: [0.72,0.66,0.5], coastInk: [0.1,0.09,0.07], forestDark: [0.1,0.16,0.08], forestLight: [0.27,0.33,0.15] } as const;
export const ATLAS_GRADE = { desat: 0.18, warm: 0.04, lift: 0.03, haze: 0.25 } as const;
export function atlasDefines(): string; // '#define RELIEF_BASE 0.12\n…' for GLSL
// relief.ts — low-frequency height at mask resolution (no ridge noise): stamp lift, ridge accents, R2 inverse mapping
export interface ReliefField { w: number; h: number; data: Float32Array; max: number }
export function reliefLow(set: MaskSet, worldScale?: number): ReliefField;
//   base = RELIEF.base · smooth(.5, 1, blur(land, σ baseSigma)); hills = RELIEF.hills · blur(hills, 6);
//   mount = RELIEF.mount · blur(mount, 3)^spinePow; sea (blur(land, σ1) < .5) → 0
export function reliefAt(f: ReliefField, u: number, v: number): number;      // bilinear, clamped
export function ridgePeaks(f: ReliefField, minH: number, cell: number): { u: number; v: number; h: number }[]; // local maxima in cell×cell windows
```
- [ ] **Step 1: Failing tests:** море → 0; пляма `mount` 255 радіусом 40 px → максимум у центрі, монотонно спадає до краю; смуга `mount` (мазок 200×20) → `ridgePeaks` дає вершини вздовж осі смуги (|v − осі| < 3 px); без `hills` (стара сцена) — значення скінченні; маска 1×64 і 192×128 — без NaN; генератор `seed 4242` пише `hills > 0` на ≥ 5 % суші і `hills = 0` під горами > 200.
- [ ] **Step 2–4:** FAIL → implement → тести PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): world relief height (CPU) and atlas constants`.

### Task 4: Прохід рельєфу (GPU): висота, тінь, порожнини, схил

**Files:**
- Create: `lib/utils/canvas/terrain/world/relief-pass.ts`, `lib/utils/canvas/terrain/world/relief-glsl.ts`
- Modify: `lib/utils/canvas/terrain/world/pass.ts` (`markMasksDirty` ставить `reliefDirty`; `settleRelief()` викликається з `renderer.settle`; `drawBase` прив'язує `uHeight`, `uShade`), `lib/utils/canvas/terrain/renderer.ts` (≤ 5 рядків: `settle` → `worldPass?.settleRelief()`)
- Test: `lib/utils/canvas/terrain/world/__tests__/relief-pass.test.ts`

**Interfaces — Produces:**
```ts
export const reliefRes = (size: { w: number; h: number }): { w: number; h: number }; // long edge min(2048, ceil(max/2)), aspect kept, ≥ 8
export const packHeight = (h: number): [number, number];   // 16-bit in two bytes, h clamped 0..2
export const unpackHeight = (r: number, g: number): number;
export interface ReliefPass {
    run(args: { fields: BlurTargets; scene: TerrainScene; seed: number }): void; // height FBO then shade FBO
    readonly height: WebGLTexture; readonly shade: WebGLTexture;
    readHeight(): ReliefField;            // once per run, for R2/accents (RG8 path or R16F readPixels)
    dispose(): void;
}
export function createReliefPass(gl: WebGL2RenderingContext, triVao: WebGLVertexArrayObject): ReliefPass | null;
// relief-glsl.ts
export const HEIGHT_FS: string;  // base + hills·fbm + mount spine·(1-ridgeMix + ridgeMix·ridged(anisotropic along tangent of ∇blur(mount))) + canopy (Task 6 adds)
export const SHADE_FS: string;   // R lambert(ATLAS_LIGHT), G cast shadow (16 steps toward light, step = 1.5 texels), B cavity (h − blur5(h)), A slope
```
Ридж уздовж мазка: дотична `t = normalize(perp(∇m))` з розмитої `mount`; шум семплиться в базисі `(t, n)` зі стисненням 3:1 уздовж `t`.

- [ ] **Step 1: Failing tests:** `reliefRes({w:4096,h:2731})` → `2048×1366`, `({w:192,h:128})` → `96×64`, `({w:1,h:64})` → ≥ 8 по кожній осі; `unpackHeight(...packHeight(x)) ≈ x` (±1/65535) для 0, 0,37, 1,4, 2 і кламп для 3; мок-GL: `markMasksDirty` + 5 × `drawBase` → `run` викликано 0 разів; `settleRelief` → 1 раз; повторний `settleRelief` без змін → 0; рядкові: `SHADE_FS` містить `for(int i=0;i<16`, `HEIGHT_FS` містить `RELIEF_SPINE_POW`.
- [ ] **Step 2–4:** FAIL → implement → тести PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): world relief pass — height, hillshade, cast shadow, cavity`.

### Task 5: Атласна гілка `WORLD_FS`: палітра, рельєф, вода, берег, сніг

**Files:**
- Create: `lib/utils/canvas/terrain/world/atlas-glsl.ts`
- Modify: `lib/utils/canvas/terrain/world/shaders.ts` (у кольоровій гілці: `if(uLook>.5){col=atlasColor(...);}else{…B як є…}`), `lib/utils/canvas/terrain/world/pass.ts` (`uLook` з `stampLookOf(scene)`, `uShade`, `uHeight`)
- Test: `lib/utils/canvas/terrain/world/__tests__/shaders.test.ts` (доповнити)

**Interfaces — Produces:** `export const GLSL_ATLAS: string` — `vec3 atlasLand(...)`, `vec3 atlasWater(...)`, `vec3 atlasGrade(vec3)`. Правила:
- ґрунт: текстури B × палітра атласу (знебарвлення до `ATLAS_GRADE.desat`), × `mix(.55, 1.15, lambert)` × `(1 − .45·castShadow)` × `(1 − .3·cavity)`;
- скеля: `smoothstep(.35,.6,slope)` → `rock` + текстура `volcanic-rock-1` як люмінанс;
- сніг: `snowLine = .75 − .45·snowMask`; `smoothstep(snowLine, snowLine+.08, h)·(1 − smoothstep(.5,.75,slope))`;
- берег: `h < .06` біля берега → `beach`, `h > .25` → скеля з тінню, тонка обвідка `coastInk` 0,6–1,2 px, піна × 0,35;
- вода: `seaDeep`/`seaShallow`, мілина вдвічі вужча (поріг `w` .02→.42 → .10→.42), глибина темніє з відстанню від берега (`fields.b`), текстура `sea-floor-1` як люмінанс × .6, хвилі-кільця × .5;
- `atlasGrade`: знебарвлення, теплі півтони, підняті тіні, серпанок `ATLAS_GRADE.haze · smoothstep(.6, 1.2, h)`.

- [ ] **Step 1: Failing tests (рядкові):** `WORLD_FS` містить `uLook` і `atlasColor(`; гілка схеми (вміст між `else{` і кінцем кольорової гілки) байт-у-байт дорівнює тексту B (фікстура з поточного файлу до правки); `GLSL_ATLAS` не містить літералів палітри (лише `ATLAS_*` з `atlasDefines`); наявні тести B на шейдери — зелені.
- [ ] **Step 2–4:** FAIL → implement → тести PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): atlas palette, hillshade, snow and coast for the painted world`.
- [ ] **Step 6 (контролер, браузер):** світ `seed 4242` поруч із `ref-world-atlas.png`: гори мають об'єм і тінь на SE, сніг на вершинах, море темне з вузькою мілиною, палітра приглушена. Тюнінг — лише `atlas.ts` (без нового диспатчу; записати фінальні числа в ledger). Замір кадру (DevTools Performance, 5 с): ≤ 8 мс. `B2-5-{fit,zoom-mountains,coast}.png`.

### Task 6: Ліс як крони-регіон

**Files:**
- Create: `lib/utils/canvas/terrain/world/canopy-glsl.ts`
- Modify: `atlas-glsl.ts` (виклик `canopy(...)` поверх ґрунту), `relief-glsl.ts` (`HEIGHT_FS` += `RELIEF_CANOPY · smooth(.35,.6,forest)`), `lib/utils/terrain/world/auto-stamps.ts` (атлас: дерева лише на краю), `lib/constants/terrain/painted-density.ts` (якщо потрібна окрема щільність краю)
- Test: `lib/utils/terrain/world/__tests__/auto-stamps.test.ts` (доповнити), `lib/utils/canvas/terrain/world/__tests__/shaders.test.ts`

**Interfaces — Produces:**
```glsl
// canopy-glsl.ts: vec4 canopy(vec2 px, float forest, float conifer, float jungle, float lambert) → rgb + coverage
// Voronoi crowns 5–8 ref-px; crown normal = hemisphere from cell distance, lit by ATLAS_LIGHT; gaps → forestDark·.5;
// tone jitter per cell ±12 %; conifer = smaller star-ish crowns, darker; coverage = smoothstep(.35,.6,forest + edge noise)
```
```ts
// auto-stamps.ts (painted only): forest candidate kept iff edge(x,y) = blurForest in (0.3, 0.7) or (interior && rng() < 0.08)
export const FOREST_EDGE = { lo: 0.3, hi: 0.7, interior: 0.08 } as const;
```
- [ ] **Step 1: Failing tests:** суцільний квадрат лісу 300×300 ref-px, `painted` → дерев у внутрішньому квадраті (відступ 40 px) ≤ 10 % від кількості в B для того ж seed; на краю (смуга 20 px) — ≥ 70 % від B; `schematic` → рівно як B (той самий список); рядкові: `GLSL_CANOPY` містить `vor(` і `ATLAS_FOREST_DARK`.
- [ ] **Step 2–4:** FAIL → implement → тести PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): forest canopy region with edge trees in the atlas look`.
- [ ] **Step 6 (контролер):** «Elderwood»-подібний масив (намальований пензлем «Ліс» 100 %) поруч з еталоном: суцільна темна маса, світліший край, тінь на SE, окремі дерева по краю. `B2-6-forest.png`.

### Task 7: Акценти гір на гребенях, пагорби

**Files:**
- Modify: `lib/utils/terrain/world/auto-stamps.ts` (атлас: гори = `ridgePeaks(reliefLow(set), .35, 3·MOUNT_CELL)`; пагорби — `wm-hill`/`hill` за маскою `hills` рідко, лише де `mount < .2`), `lib/utils/terrain/world/painted-pick.ts` (сніжна гора за `h > snowLine`, а не за маскою `snow`)
- Test: `lib/utils/terrain/world/__tests__/{auto-stamps,painted-pick}.test.ts`

- [ ] **Step 1: Failing tests:** смуга гір 600×60 → у атласі акцентів ≤ 1/3 від кількості гір B, усі в межах 10 px від осі; вершина з `h > snowLine` → категорія `*mountain-snow`; пляма `hills` 255 без гір → ≥ 1 пагорб, під горами — 0; `schematic` — як B.
- [ ] **Step 2–4:** FAIL → implement → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): mountain accents on ridge peaks and hills in the atlas look`.

### Task 8: R2 — косий рельєф (гори «встають»)

**Files:**
- Modify: `lib/utils/canvas/terrain/world/atlas-glsl.ts` + `shaders.ts` (на початку `main` у мальованому вигляді: пошук точки ґрунту), `lib/utils/canvas/terrain/stamp-batch.ts`/`shaders.ts` (вершинний шейдер штампів: підйом із `uHeight`), `lib/utils/canvas/terrain/world/roads.ts` (`ROAD_VS`: той самий підйом), `lib/utils/terrain/world/relief.ts` (`liftPx`, `groundFromScreen`), `components/terrain/world/worldPaint.ts` + точка входу координат курсора інструментів світу (`useTerrainEditor`/оверлей — лише для `mode: 'world'`, `uLift > 0`)
- Test: `lib/utils/terrain/world/__tests__/relief.test.ts`, `components/terrain/world/__tests__/worldPaint.test.ts`

**Interfaces — Produces:**
```ts
export const liftScene = (h: number, size: { w: number; h: number }) => h * RELIEF.liftK * size.h; // scene units, upward
export function groundFromScreen(f: ReliefField, size: { w: number; h: number }, p: { x: number; y: number }): { x: number; y: number };
//   front-most ground point g with g.x = p.x, g.y − liftScene(H(g)) = p.y; search g.y in [p.y, p.y + maxLift], step = 0.5 mask px, nearest-to-viewer (largest g.y) hit
```
GLSL: `for(int i=0;i<48;i++)`: `y' = y + i·step`, `step = maxLift/48`; перший з кінця (найбільший `y'`), для якого `y' − lift(H(y')) ≤ y`, — точка ґрунту; далі всі вибірки в ній. `uLift = 0` → цикл пропускається.

- [ ] **Step 1: Failing tests:** `groundFromScreen` на пласкому полі → та сама точка; на конусі висотою 1 — точка під курсором на південному схилі має `g.y > p.y`, а `g.y − lift(H(g)) ≈ p.y` (±0,5 px); курсор над вершиною «за горою» (північ) повертає точку на схилі, а не за ним; `worldPaint` з увімкненим підйомом передає в даб `groundFromScreen(p)`; рядкові: `WORLD_FS` містить `uLift`, `ROAD_VS` і вершинний шейдер штампів — `uHeight`.
- [ ] **Step 2–4:** FAIL → implement → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): oblique relief — mountains rise, stamps and roads follow, cursor maps to ground`.
- [ ] **Step 6 (контролер, поріг — рішення власника 2):** кадр редактора на «вписати» ≤ 16 мс, запікання 4096 ≤ 2 с, пензель на схилі малює під курсором, штампи не висять. Пройдено → `DEFAULT_LIFT = RELIEF.liftK` для мальованого вигляду; ні → `0`, запис у ledger з цифрами. `B2-8-{oblique,flat}.png` поруч з еталоном.

### Task 9: Атмосфера — хмари, серпанок, віньєтка атласу

**Files:**
- Create: `lib/utils/terrain/generate/world/clouds.ts`
- Modify: `atlas-glsl.ts` (`atlasClouds`: банки з `cloud` + `fbm`, освітлена верхня кромка, тінь на землі зі зсувом до SE, у базовому проході — входять у запікання), `shaders.ts` (`WORLD_FX_FS`: віньєтка атласу), `lib/utils/terrain/generate/world/index.ts` + `params.ts` (`clouds: boolean`, типово `true`), `components/terrain/world/GenerateWorldDialog.tsx` (`SwitchField` «Хмари»), `messages/{uk,en}/terrain.json`
- Test: `lib/utils/terrain/generate/world/__tests__/clouds.test.ts`, `components/terrain/world/__tests__/GenerateWorldDialog.test.tsx`

**Interfaces — Produces:**
```ts
export function autoClouds(set: MaskSet, relief: ReliefField, seed: number): void; // writes `cloud`: band along the north edge (8–14 % of height, fbm-ragged) + puffs over peaks h > .9
```
- [ ] **Step 1: Failing tests:** `autoClouds` пише `cloud > 0` у верхніх 14 % і ≈ 0 нижче 20 % (без вершин); вершина `h > .9` у центрі → пляма `cloud` над нею; детермінованість від seed; діалог: вимкнений «Хмари» передає `clouds:false`; анімаційна маска світу не містить `cloud` (шар гравця не домальовує).
- [ ] **Step 2–4:** FAIL → implement → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): atlas clouds, haze and vignette`.
- [ ] **Step 6 (контролер):** верхній край з хмарами як в еталоні, пензель «Хмари» малює банку з тінню; запечена картинка в гравця має ті самі хмари, вони не рухаються й не подвоюються. `B2-9-{clouds,player}.png`.

### Task 10: Широкі ріки

**Files:**
- Modify: `types/terrain.ts` (`TerrainPath.ws?: number[]`), `lib/schemas/terrain.ts` (`ws` довжини `pts`), `lib/utils/terrain/generate/world/{rivers,index}.ts` (ширина від накопиченого потоку: `w_i = riverW · (1 + 2·sqrt(flow_i / flowMax))`, гирло ×1,5), `lib/utils/canvas/terrain/world/roads.ts` (`buildRoadMesh` читає `ws`; річковий FS — палітра атласу в мальованому вигляді: вода `seaShallow`→`seaDeep` до середини, темна лінія берега, відблиск), `components/terrain/world/PathTool.ts` (ріка: ширина від початку до кінця ×1 → ×2,2 за замовчуванням)
- Test: `lib/utils/canvas/terrain/world/__tests__/roads.test.ts`, `lib/utils/terrain/generate/world/__tests__/rivers.test.ts`, `lib/schemas/__tests__/terrain*.test.ts`

- [ ] **Step 1: Failing tests:** меш ріки з `ws = [2, 6]` має ширину 2 на початку і 6 у кінці (±0,1); без `ws` — як B; генератор: `ws` неспадна вздовж ріки, остання ≥ 2× першої для рік довжиною ≥ 20 клітинок; схема відхиляє `ws.length ≠ pts.length`; `PathTool` ріки пише `ws`.
- [ ] **Step 2–4:** FAIL → implement → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): wide rivers that grow downstream`.

### Task 11: Пам'ять і продуктивність

**Files:**
- Modify: `lib/utils/canvas/terrain/world/ground-array.ts` (шари 512², mip), `lib/constants/terrain/world-channels.ts` (`GROUND_LAYER_EDGE = 512`), `lib/utils/canvas/terrain/world/pass.ts` (лічильник GPU-байтів у `dev`: `worldPassBytes()`)
- Test: `lib/utils/canvas/terrain/world/__tests__/ground-array.test.ts`

- [ ] **Step 1: Failing tests:** `createGroundArray` у мок-GL викликає `texStorage3D` з `512, 512, 18`; `worldPassBytes({w:4096,h:2731})` ≤ 160 МБ (оцінка за формулами спеки).
- [ ] **Step 2–4:** FAIL → implement → PASS; eslint.
- [ ] **Step 5: Commit** `perf(terrain): smaller ground array; world GPU budget`.
- [ ] **Step 6 (контролер):** зум 400 % — текстура ґрунту не розмита помітно сильніше, ніж до зміни (скрін поруч). Якщо гірше — ledger, повернути 1024 лише для трави (шари 0–1).

### Task 12: Символи `wm-*` і переклади

**Files:**
- Modify: `lib/constants/terrain/world-channels.ts` (`WORLD_SYMBOLS` += `wm-city`, `wm-town`, `wm-village`, `wm-castle`, `wm-ruins`, `wm-port`, `wm-temple`, `wm-tower`, `wm-compass`; `PAINTED_SYMBOL_ALIAS = { city: 'wm-city', town: 'wm-town', village: 'wm-village', castle: 'wm-castle', ruins: 'wm-ruins', tower: 'wm-tower' }`), `lib/utils/terrain/world/symbols.ts` (у мальованому вигляді палітра показує `wm-*` замість аліасованих, якщо категорія є в каталозі; інакше — старі), `lib/utils/terrain/generate/world/stamps.ts` (те саме для генератора), `messages/{uk,en}/terrain.json` (`terrain.stamps.<id>` для всіх `wm-*` і морських категорій — відкритий пункт ledger B)
- Test: `lib/utils/terrain/world/__tests__/symbols.test.ts`, i18n-тест ключів (наявний для `terrain.stamps.*`)

- [ ] **Step 1: Failing tests:** каталог-фікстура з `wm-city` → `landSymbols('color','painted')` містить `wm-city` і не містить `city`; без `wm-city` — містить `city`; схема — завжди старі; кожна категорія `WORLD_SYMBOLS ∪ SEA_STAMP_CATEGORIES ∪ WM_CATEGORIES` має ключ `terrain.stamps.<id>` в обох мовах.
- [ ] **Step 2–4:** FAIL → implement → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): atlas world symbols when the wm set is in the catalog`.

### Task 14: Підписи регіонів у рендері й запіканні (виконується перед Task 13)

Зараз `LabelTool` пише `scene.labels`, а рендерер їх не малює. Спека, рішення власника 6 (типово — запікати).

**Files:**
- Create: `lib/utils/canvas/terrain/world/labels.ts`
- Modify: `types/terrain.ts` (`TerrainLabel.kind?: 'region' | 'area' | 'sea'`, `spacing?: number` em), `lib/schemas/terrain.ts`, `lib/utils/canvas/terrain/world/pass.ts` (текстура шару підписів поверх кадру: перемальовується при зміні `labels`/виду; у `readPixels` — у роздільності запікання), `lib/utils/canvas/terrain/bake.ts` (перед запіканням `await document.fonts.load` для `Cormorant SC` і `Alegreya` italic, тайм-аут 3 с, `console.error('[terrain] …')`), `components/terrain/world/{LabelTool.ts,WorldToolPanels.tsx}` (вибір `kind`, розмір S/M/L), `messages/{uk,en}/terrain.json`
- Test: `lib/utils/canvas/terrain/world/__tests__/labels.test.ts`, доповнити тести `LabelTool`

**Interfaces — Produces:**
```ts
export const LABEL_FONTS = { region: '700 {px}px "Cormorant SC"', area: '700 {px}px "Cormorant SC"', sea: 'italic 500 {px}px "Alegreya"' } as const; // self-hosted (app/fonts.css)
export function drawLabels(c: CanvasRenderingContext2D, labels: readonly TerrainLabel[], t: { scale: number; ox: number; oy: number; style: TerrainStyle }): void;
//   colour: cream (.93,.89,.78) with a dark halo (lineWidth 0.18·px, rgba(20,16,10,.75)); ink: ink colour, paper halo; letter spacing via per-glyph advance + spacing·px; rotation r
```
- [ ] **Step 1: Failing tests** (мок-контекст): `drawLabels` малює ореол (`strokeText`) перед заливкою (`fillText`) для кожного гліфа; `sea` використовує курсивний шрифт; `spacing 0.2` збільшує сумарну ширину на `0.2·px·(n−1)`; поворот `r` викликає `rotate`; схема приймає `kind`, відхиляє невідомий.
- [ ] **Step 2–4:** FAIL → implement → PASS; eslint.
- [ ] **Step 5: Commit** `feat(terrain): engraved region labels in the world render and bake`.
- [ ] **Step 6 (контролер):** три підписи (регіон, місцевість, море) поруч з еталоном; запікання містить підписи тим самим шрифтом. `B2-14-labels.png`.

### Task 13: Пергамент-рельєф, прибирання, документація (+ Task 9 плану B)

**Files:**
- Modify: пергаментна гілка `WORLD_FS` (штрихування схилів із `uShade.a`, пунктир хмар; лише якщо `uLook > .5`), `docs/architecture/terrain.md` (розділ «Світ»: атлас, рельєф, канали 27, R2, хмари, ріки `ws`), `docs/STATUS.md`, ledger B2 `.superpowers/sdd/2026-12-18-terrain-rework-b2-atlas/progress.md`
- Плюс **Task 9 плану B** (прибирання матеріалів світу, документація B) — у тому ж кроці.

- [ ] **Step 1:** пергамент — рядковий тест + браузер; прибирання за правилами B Task 9; `pnpm test:related` на змінені файли.
- [ ] **Step 2:** `pnpm cycles`; `pnpm exec tsc --noEmit`; **без** повного `pnpm test:run` (лише в кінці епіка).
- [ ] **Step 3: Commit** `docs(terrain): atlas look architecture; cleanup`.
- [ ] **Step 4 (контролер):** фінальна перевірка B+B2 зі спеки: згенерований і намальований світ поруч з `ref-world-atlas.png`, пергамент, ефекти в русі, запечене в гравця = редактор. `B2-13-*`. Потім фінальне рев'ю Opus на diff B+B2 і одна хвиля виправлень.

## Браузерні кроки (контролер)

- Як у плані B: зупинити старий `next start`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm build:local`; `RATE_LIMIT_ALLOW_MEMORY=1 pnpm exec next start -p 3000` (`run_in_background`); код не правити під час білду.
- Кампанія HOMM5 `cmuylhk0c0001ia06lg5eommv`, `/dm/world`, вкладена тестова карта світу; після кроку видаляти тестові карти/маркери.
- Кожен видимий крок — скрін у `steps/B2-<task>-*.png` і поруч `ref-world-atlas.png` у тому ж повідомленні власнику; тюнінг чисел — лише `lib/constants/terrain/atlas.ts`, один коміт `tune(terrain): atlas values after browser check` на крок.
- Замір кадру — DevTools Performance 5 с на «вписати» і 200 %; цифри — у ledger.
