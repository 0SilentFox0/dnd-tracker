# План: 6 правок власника до «Асхана»

Спека — `docs/archive/superpowers/2026-12-19-ashan-owner-fixes-design.md` (рішення D1–D6, корені #4/#5, питання). Гілка `feat/terrain-painter`, без worktree, нічого не пушити. Виконавці — Sonnet-субагенти; фінальне рев'ю — Opus один раз у кінці.

## Правила для кожного виконавця

- **Не чіпати** незакомічене чуже: `lib/constants/terrain/{stamps-data,stamps}.ts`, `public/assets/terrain/stamps/**`, `messages/*/terrain.json`, `scripts/terrain/{stampgen/*,build-stamp-catalog.ts}`, `lib/constants/terrain/__tests__/stamp-assets.test.ts`, `components/world/**` (крім `EditorBuildMap.tsx`), `docs/research/terrain-painter-spike/stamp-decisions.md`, `HANDOFF-terrain-stamps-gen.md`, worktree `dnd-tracker-c`. `git add` — лише свої шляхи, ніколи `-A`/`.`.
- Наші файли (можна): `lib/constants/terrain/atlas.ts`, `lib/utils/canvas/terrain/**`, `lib/utils/terrain/world/**`, `scripts/terrain/look/*`, `scripts/maps/*`.
- Візуал перевіряємо тільки циклом «правка → `pnpm build:local` → `pnpm start` (:3000) → браузер у **своїй** вкладці». Важкі процеси (next build, vitest, eslint) — по одному. Тести — лише `pnpm test:related <файли>`, повний прогін — раз у T6.
- Генератор світу на Асхані не запускати. Save на Асхані дозволено (бекап + protect є). Перед кожною ін'єкцією сцени — свіжий `backup --apply`.
- Шейдери: нова поведінка — під `#if <X>_ON`, де `inkarnate` = 0. Нові defines дописувати лише в хвіст `atlasDefines`, пін `fixtures/atlas-defines-inkarnate.txt` оновлювати тільки дописаними рядками (diff пін-файлу = лише додані рядки в кінці).
- Скріни класти в `~/Work/terrain-src/audit-2026-12-18/steps/OF-<task>-*.jpg`, звіт — у ledger `ashan-owner-fixes-report.md`.

## Порядок і паралельність

```
T0 (гейт + бекап) ─┬─ T1 ink/посадка символів ─┐
                   ├─ T2 Хереш/Іроллан fx ─────┼─ білд B1 ─ T3 вода ─ [коміт wm] ─ T5 сцена Асхана ─ T6 доки+рев'ю
                   ├─ T4 зірка ────────────────┘
                   └─ T3a діагностика води (браузер, без коду, до B1)
```

- **T1, T2, T4 незалежні:** файли не перетинаються, код і тести можна писати паралельно. Білд/браузер — **один спільний** (B1) після всіх трьох, перевіряють по черзі.
- **T3a** — лише браузер на поточному білді; йде першою (до будь-якого білду), паралельно з кодом T1/T2/T4.
- **T3 (правка води)** — після T2 (спільні `atlas.ts`, `atlas-glsl.ts`, `anim-renderer.ts`).
- **T5** чекає **коміту `wm-*` сесією штампів** (з відбором власника) і завершених T1–T3.

## T0. Гейт і бекап (контролер, без виконавця)

1. `git status` / `git log` — чи закомітила сесія штампів `wm-*`. Записати кількості варіантів `color`/`ink` для `wm-castle`, `wm-city`, `wm-mountain`, `wm-mountain-range`, `wm-mountain-snow`, `wm-forest-clump`, `wm-tree-broadleaf`.
2. Передати сесії штампів (через власника/контролера): `ink/mountain-range/04,05` — паперовий прямокутник (87/84 % непрозорих). Перевірити `ink/tower/03`, `ink/castle/00`, `ink/ruins/06` (73–75 %). Запропонувати в їхньому `stamp-assets.test.ts` перевірку «непрозорих > 75 % → fail».
3. `pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/maps/terrain-backup.ts backup --map cmvrfobu10001la08ihans388 --apply` → новий каталог у `~/Work/terrain-src/backup/`.

## T1. Ink і посадка ручних символів (#3 код, #4)

Файли: `lib/utils/canvas/terrain/shaders.ts` (лише `STAMP_FS`/`STAMP_VS`), `stamp-draw.ts`, `stamp-batch.ts`, `lib/utils/terrain/world/painted-pick.ts`, за потреби `lib/utils/canvas/terrain/renderer.ts` (лише прокидання семплера в `buildStampBatch`), тести поруч у `__tests__/`.

- `painted-pick.ts`: `export const isMountSymbol = (t: string) => /^(wm-)?mountain/.test(t)`.
- `stamp-batch.ts`:
  - `hue`: лише коли `graded && scene.style === 'color'`, інакше 0.
  - тінт ручного штампа = `sampler(x, y).tint` (ґрунт під ногами), де `sampler` — той самий `createBiomeSampler(set, blurred)`, що будує килим у `settle`. Не будувати другий: прокинути з місця, де `carpet-scatter` його вже має, або повернути його з розсипу разом з `auto`. Якщо семплера нема (не-світ, schematic) — `tints[isMountSymbol(t) ? 'mount' : 'base']`.
  - `s.t.startsWith('mount')` → `isMountSymbol(s.t)`.
- `STAMP_FS`: `uniform float uInk;`. При `uInk > .5` пропустити hue-блок, `STAMP_DESAT`, `STAMP_TINT_MIX`, `STAMP_MUL` і `seat`-змішування з ґрунтом. Лишити rim (`SEAT_EDGE_DARK`) і прохід тіні. `drawStampPass` ставить `uInk = scene.style === 'ink'`.
- Тести (`stamp-batch.test.ts`, `stamp-draw`/шейдер-пін, якщо є):
  - ink-сцена зі штампом `hue: 105` → `hue` в інстансі = 0; color → 105;
  - `wm-mountain-range` отримує mount-гілку (запасний тінт), `wm-castle` — base;
  - ручний штамп із семплером → тінт = значення семплера в точці (фейковий семплер);
  - `STAMP_FS` містить `uInk`; `atlasDefines('inkarnate')` = пін.
- Приймання (білд B1, Асхан у ink і color + D): у ink замки Karthal/Nar Ankar/Ranaar — штрих без заливки; рамка Хереша ще може лишатися (ассет, лікує T5). У color замки зберігають `hue`, гори не рожеві, тон близький до ґрунту під ними. D без змін. Кропи `OF-T1-{ink,color}.jpg` поруч з `OWNER-12-19-ashan-parchment.png` і еталоном.

## T2. Хереш — світлячки, Іроллан — магічний ліс (#1, #2)

Файли: `lib/constants/terrain/atlas.ts`, `lib/utils/canvas/terrain/world/{atlas-glsl.ts,shaders.ts,anim-renderer.ts}`, новий `world/motes-glsl.ts`, `lib/utils/terrain/world/{anim-mask.ts,carpet-sets.ts,carpet-scatter.ts,stamp-grade.ts}`, `scripts/terrain/look/ashan-masks.py`, тести поруч.

- **Анім-маска** (`worldAnimMaskPixels`): секція 3 — `B = round(necrotic·255)`, `A = 255 − round(glowmoss·255)`. `animFormatOf` не змінюється (формат-байт той самий; старі маски B=0, A=255 → нуль). Коментар формату оновити одним рядком.
- **`motes-glsl.ts`:** `vec4 motes(vec2 px, float t, float necro, float elf)` повертає premultiplied RGBA: комірки ~`MOTE_CELL` ref-px, у кожній ≤ 1 точка з імовірністю ∝ густині, дрейф (повільне коло + підйом), пульс `sin`. Колір: necro → `MOTE_NECRO` (зелений ≈ .55,1,.45), elf → `MOTE_ELF` (тепле золото ≈ 1,.92,.6). У ink — `uStyle > .5` → темна крапка з малою альфою. Defines `MOTE_*` — хвіст `atlasDefines`. `MOTES_ON` = 0 для `inkarnate`, щоб байт-у-байт не змінювати старі карти.
- **Редактор:** FX-прохід світу (`WORLD_FX_FS` у `world/shaders.ts`) додає `motes(...)·uAnim`. Густини беруться з цілей розмиття: `necrotic` = `uBiomeD.r`, `glowmoss` = `uBiomeC.a` (перевірити в `blur-pass.ts`). Запікання (`uAnim` = 0) їх не містить.
- **Гравець:** `WORLD_ANIM_FS` читає `texture(uMask3, vUv).b` / `1. − .a` і додає `motes` поверх `fx`/хвиль (`#if MOTES_ON`).
- **Статика `bright`** (`ATLAS_TONES.bright`): `palette.necro` темніший і холодніший (стартово ≈ .36,.32,.27), зеленкуваті тріщини `NECRO_GLOW_*` (`#if NECRO_GLOW_ON`) у гілці `nec` `atlasLand`. Для `gmo` під `#if ENCHANT_ON` — світла підстилка `PAL_ENCHANT` (≈ .78,.86,.5) з м'яким ореолом, а не темна бірюза.
- **Килим:** `CarpetCtx.weights` += `glowmoss` (з `carpet-scatter.ts` через `own('glowmoss')`). `forestEntries`: `weights.glowmoss > .5` → `SETS.forest.enchanted` (у `ATLAS_CARPET.sets.forest`: `wm-tree-broadleaf` .6, `wm-forest-clump` .4, без хвойних; ланцюг запасних → `tree`). `stamp-grade.ts`: `BiomeKey` += `glowmoss`, тінт світлий золотисто-зелений (≈ .8,.88,.55). Ключ кешу розсипу (`scatter-key.ts`) уже бере маски — перевірити, що зміна `glowmoss` його інвалідує.
- **`ashan-masks.py`:** `ch_ref['glowmoss'] = zr['irollan'] * forest_mask * L` (м'який край, `box(…, 3)`). Решту каналів не чіпати.
- Тести:
  - `anim-mask.test.ts`: пакування B/A секції 3, стара маска (A=255, B=0) → нуль;
  - `carpet-sets.test.ts`: glowmoss .8 → лише `wm-tree-broadleaf`/`wm-forest-clump` (або запасні `tree`), glowmoss 0 → як раніше;
  - `stamp-grade.test.ts`: тінт glowmoss;
  - пін inkarnate (лише дописані рядки);
  - `WORLD_ANIM_FS`/`WORLD_FX_FS` компілюються за обох тонів (наявний GL-тест-стаб або тест рядка: містить `motes(`).
- Приймання (білд B1): поки сцену не переін'єктовано, `glowmoss` на Асхані ще порожній. Іроллан перевіряється пензлем `glowmoss` у редакторі **без Save** (або на тест-карті D-копії); Хереш — одразу (канал `necrotic` уже є). Видно зелені світлячки в редакторі (2 кадри з різницею 1 с), ґрунт Хереша некротичний. Кропи `OF-T2-*.jpg`.

## T3. Вода (#5): спершу підтвердити, потім правити

**T3a, діагностика (браузерний агент, без коду, на поточному білді; якщо `.next` нема — це перший білд).**

1. Вкладка DM: `matchMedia('(prefers-reduced-motion: reduce)').matches` — записати (H3).
2. Редактор Асхана, color: два скріни прибережної смуги з інтервалом 3 с при fit і при зумі ×4. Різниця пікселів у смузі 0–12 px від берега (H1, H2). Те саме в ink (H2). Те саме на D (inkarnate) — контроль.
3. Сторінка світу Асхана (вигляд гравця, без редактора): мережа `world/view` → `map.animUrl` є? DOM `canvas[data-terrain-world-anim]` є? Різниця кадрів (H4, H1). Перевірка справжнім гравцем потребує логіну власника (viksam8000) — попросити або позначити «не перевірено».
4. Звіт: яка гіпотеза підтверджена, числа різниці кадрів.

**T3b, правка (виконавець після T2; файли `atlas.ts`, `world/atlas-glsl.ts`, `world/shaders.ts` — лише `GLSL_WAVES`, `world/anim-renderer.ts`, тести).** Застосовувати лише пункти для підтверджених гіпотез:

- H1: в `atlasWater` під `#if GLOW_ON` друге змішування хвиль **після** сяйва кольором `WAVE_COLOR_BRIGHT` (define, ≈ `PAL_SEA_SHALLOW*.82`). Без сяйва — як було. У `WORLD_ANIM_FS` колір хвиль за тоном (`toneShader` уже підставляє defines тону). Повільний дрейф відкритого моря для painted (`#if SEA_DRIFT_ON`): fbm-блиски/зсув `tSea`, ΔV ≤ .04, і в редакторі (`uAnim`), і в шарі гравця.
- H2: `WAVE_SPEED` (define, множник фази в `waves4` і в ink-кільцях). Стартово ×2.5, щоб кільце зсувалось ≥ 1 екранного px/с при fit. Значення для `inkarnate` — за відповіддю власника на питання 3 (до відповіді: `bright` ×2.5, `inkarnate` ×1).
- H3: код не міняти. Сказати власнику, що в ОС увімкнено «зменшити рух». Опційно: тонкий «живий» мінімум для води навіть за reduced-motion — **лише** за рішенням власника.
- H4: з'ясувати, чому `animUrl` не віддається (`map-handlers.ts`: збіг `bakedUrl`/`imageUrl`), і виправити окремим `fix(world)`-комітом з тестом хендлера.
- Тести: пін inkarnate (дописані рядки), рядкові тести шейдера (є `WAVE_COLOR_BRIGHT`/`WAVE_SPEED`), наявні тести `anim-renderer`.
- Приймання (білд): різниця кадрів за 3 с у прибережній смузі помітна при fit і в color, і в ink. Хвилі видно поверх сяйва, сяйво й море не змінили кольору (`compare.py --profile ashan`: море W/N, `glow_v` у порогах). D без змін (якщо inkarnate ×1). Кропи + GIF 3 с `OF-T3-*.gif`.

## T4. Зірка entry point (#6)

Файл: `components/world/editor/page/EditorBuildMap.tsx` (+ `__tests__/EditorBuildMap.test.tsx`, якщо є подібні — інакше новий, happy-dom). Варіант A спеки (до відповіді власника).

- `CompassRose` малювати з фіксованою позицією `{ left: '4%', bottom: '4%', width: '3.2%', aspectRatio: '1' }` без `translate(-50%,-50%)` і без `entryX/Y`. Клас `atlas-compass` лишити (CSS не чіпати).
- Точка входу: `<TargetMark point={{ x: d.map.entryX, y: d.map.entryY }} />` лише коли `tool === 'entry'`. Перевірити назву інструмента в `useWorldEditorTools`/`WorldToolbar` (там є `onEntry`).
- Гілку C не змінювати. Її запечена роза в правому нижньому куті лишається до відповіді власника (питання 1).
- Тести: роза має `left: 4%`, `bottom: 4%` і не залежить від `entryX`; мітка входу є лише при `tool === 'entry'`.
- Приймання (білд B1): Асхан, D, «Demo city»/Blackmont (HOMM5): центр чистий, роза в лівому нижньому куті, з інструментом входу видно мітку, клік ставить точку (мітка переїжджає). Скріни `OF-T4-*.jpg`.

## T5. Сцена Асхана: `wm-*` символи, glowmoss, ін'єкція, цикл (#3 дані, #4а, #2 дані)

**Старт лише після коміту `wm-*` сесією штампів** і T1–T3. Файли: `scripts/terrain/look/{ashan-layout.json,ashan-scene.py,ashan-masks.py}` (masks уже змінено в T2), `lib/constants/terrain/atlas.ts` (лише тюнінг `bright`).

- `ashan-scene.py`: читати і `color`, і `ink` маніфест. `v` має бути менше за мінімальну кількість варіантів обох стилів — інакше помилка з назвою штампа (без тихого `% n`). Для кожного обраного ink-варіанта рахувати частку непрозорих пікселів (альфа > 200); > .75 → помилка. Тест: `scripts/terrain/look/test_ashan_scene.py` (pytest-стиль, як `stampgen/test_slice.py`, але у своїй папці): нестача варіанта → помилка; «паперовий» ink-варіант → помилка.
- `ashan-layout.json`: `castle` → `wm-castle` (Tor Murghal, Karthal, Nar Ankar), `city` → `wm-city` (Talonguard, Stoneheim, Al Safir), `mountain*` → `wm-mountain*` (23 шт.), «Syris Thalia tree» → `wm-forest-clump`. `town/tower/ruins` — як є (питання 4). Варіанти обирати за силуетом з контакт-аркуша (`stampgen/contact.py` лише читати/запускати, не правити) під еталон; `hue` лишити лише для color.
- Ін'єкція (браузерний агент, шлях D8): свіжий бекап (T0.3) → `ashan-masks.py` (з glowmoss) + `ashan-scene.py` → аплоад масок `upload-url` (kind `terrainMask`) → `PUT world/maps/cmvrfobu10001la08ihans388/terrain` з поточним `expectedSceneVersion`, сцена = поточна з сервера + нові `stamps`/`masks` (labels, paths, `atlasTone`, `stampLook` не змінювати) → редактор → Save (запікання). Генератор не відкривати.
- Цикл (≤ 3 білди): тюнінг `ATLAS_TONES.bright` (`stampSeat` ao/cast/groundMix, `palette.necro`, `MOTE_*`, `PAL_ENCHANT`) за кропами Хереша, Іроллану, Грімхельму, Ранаару поруч з еталоном. Після кожного білду — `compare.py --profile ashan`.
- Приймання (таблиця «Приймання» спеки повністю) + регрес: `land_iou` не нижче .918, острови ≥ 26, море W/N і `glow_v` у порогах, кадр ≤ 8 мс, консоль чиста, D без змін. Скріни `OF-T5-{compare,crops,ink}.jpg` і кадр ink у тому ж ракурсі, що й `OWNER-12-19-ashan-parchment.png`.

## T6. Документи, повний прогін, рев'ю

- `docs/architecture/terrain.md`, розділ «тон `bright` і Асхан»: `uInk`, тінт символів із ґрунту, `isMountSymbol`, секція 3 анім-маски (B = necrotic, A = 255 − glowmoss), `motes`, `forest.enchanted`, `WAVE_*`, зірка в куті. Також `HANDOFF-terrain-rework-b2.md` (стан + що з питань відкрито) і `docs/STATUS.md`.
- `pnpm test:run` один раз (чужі ратчети сесії штампів — відомі, не наші).
- Рев'ю Opus diff-у T1–T5 одним агентом → хвиля фіксів (Sonnet) → смоук-білд.
- Коміти: окремий на задачу (`feat(terrain): …`, `fix(world): …`), лише свої шляхи; без push.

## Ризики

1. Сесія штампів змінює кількість `wm`-варіантів після T5 → штампи зникають. Пом'якшення: T5 лише після їхнього коміту з відбором власника; `ashan-scene.py` падає на невалідному `v`.
2. Семплер ґрунту для ручних символів недоступний у `buildStampBatch` без зайвої роботи. Пом'якшення: повернути його з `settle` разом з `auto`; ніколи не будувати другий розмитий набір.
3. `motes` у FX-проході — додаткова вартість кадру. Пом'якшення: одна комірка на піксель, ранній вихід при густині 0; бюджет 8 мс міряти в T2/T5.
4. Злиття з C: `anim-mask.ts` (різні ханки). Інших спільних файлів у T1–T5 нема.
