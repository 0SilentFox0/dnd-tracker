# Handoff: генерація відсутніх категорій штампів (у тій самій сесії, що й переробка)

Без worktree: основна папка, гілка `feat/terrain-painter`; генерація — фоновий процес сесії переробки (`HANDOFF-terrain-painter-rework.md`). Нічого не пушити.

## Що є

- Тулінг у репо: `scripts/terrain/stampgen/{spec,gen,run,slice,contact}.py` + `test_slice.py` + `README.md`; каталог — `pnpm terrain:stamps` (`scripts/terrain/build-stamp-catalog.ts` → `lib/constants/terrain/stamps-data.ts`, `public/assets/terrain/stamps/{manifest,meta}.json`).
- 16 категорій × color/ink уже в `public/assets/terrain/stamps/` (mountain, mountain-snow, mountain-range, hill, volcano, tree, tree-dead, pine, pine-snow, palm, castle, tower, ruins, city, town, village).
- Сирі аркуші й попередні скрипти spike (з `run3.py`/`run4.py` — робочі промпти, магента-фон, FLOAT-формула для поселень): `/Users/silentfox/Work/terrain-src/{raw,stampgen,world-proto/stamps}`. Рішення відбору: `docs/research/terrain-painter-spike/stamp-decisions.md`.
- Draw Things (FLUX schnell) HTTP `127.0.0.1:7860/sdapi/v1/txt2img`, ~70–90 с/аркуш 1024², steps 4.

## Що згенерувати (план частини 5, Task 1)

Карта світу/поселення (обидва стилі `color` і `ink`): `swamp-tree`, `bush`, `rock`, `cliff`, `jungle-tree`, `cactus`, `dune`, `crater`, `crystal`, `ice`, `reef`, `ship-wreck`, `dock`, `bridge`, `camp`, `farm-field`, `standing-stone`.
Бій, вигляд згори (`STYLE_TOPDOWN`): `boulder`, `log`, `crate`, `barrel`, `bush-top`, `tree-top`.
Ціль — ≥ 10 придатних варіантів на категорію/стиль. Порахувати аркуші й час до старту, сказати власнику.

## Порядок

1. `spec.py`: додати категорії з ≥ 12 описами варіантів; для поселень/предметів — формула «object floats on flat magenta, no terrain slab» (з `run4.py`), для ink — «cut out along silhouette, no paper rectangle, hatching» (уроки: ink pine давав паперові прямокутники, color-поселення — білий sticker-контур).
2. Пробний аркуш на категорію → показати власнику → масовий прогін у фоні (`nohup`, стан у `state.json`, перезапуск продовжує). Команди, що чекають, — лише foreground в агентах.
3. `slice.py` (key-out, despill, відкидання обрізаних, dHash-дедуп, WebP ≤ 60 КБ, довша сторона 256) → `contact.py` → **контакт-аркуші власнику; імпорт лише відібраних** (минулого разу відбір зробили без нього — не повторювати).
4. `meta.json` (`baseScale`, `footprint` = частка довшої сторони сцени), `pnpm terrain:stamps`, тести `lib/constants/terrain`.
5. Бойова механіка: блокування нових категорій — `STAMP_BLOCKING` (boulder/rock/crate/barrel → рух; cliff → рух+огляд; log → рух; tree-top/bush-top — укриття, якщо механіка вміє, інакше нічого) — узгодити з сесією переробки.
6. Коміти в `feat/terrain-painter` — після відбору власником і з урахуванням змін рендеру штампів у переробці.

## Стан на 2026-12-19 (сесія штампів, перед новою сесією)

Нічого не закомічено (див. `git status`: stampgen-скрипти, `build-stamp-catalog.ts` MIN_VARIANTS 6→3, `stamps.ts` STAMP_BLOCKING, `stamp-assets.test.ts`, `messages/*/terrain.json` → `stamps.*`, нові папки в `public/assets/terrain/stamps/`, `meta.json`, `manifest.json`, `stamps-data.ts`). Комітити лише після «так» власника і лише свої файли.

- **new (r5)**: 18 категорій імпортовано (каталог 34). Відбір: `terrain-src/review/r5-selection.txt`, джерело `terrain-src/staging-v2`. Не імпортовано (чекають доген.): crater, reef, camp, farm-field, barrel (обидва стилі), +1–2 ink/bush (зараз 3).
- **slice.py**: вирізає запечену тінь на ключі (кольоровий напрям = фон); тест `test_shadow_on_key_removed`.
- **meta.json**: baseScale = цільова ширина при сцені 2048 / середня непрозора ширина; footprint = baseScale·ширина·0.93/2048 (скрипт: див. історію сесії; формула відповідає старим категоріям). Масштаб бойових (boulder/log/crate/bush-top/tree-top) редактор ще перевіряє.
- **wm (r6)**: 264 аркуші, нарізка `terrain-src/staging-wm`, контакти `review/r6-contact`, перший відбір `review/r6-selection.txt`. Посилений промпт `WM_NO_BASE` для castle/city/town/village/hill/forest-clump* (FLUX усе одно дає острівці ≈50–70 %).
- `r6-run.sh` у `terrain-src/raw/` — приклад ланцюжка прогонів (EXTRA=N додає аркуші).

### Рішення власника (2026-12-19)
1. Імпорт wm — окремими `wm-*` категоріями, старі не замінювати. Відсіяти ВСІ варіанти з острівцем ґрунту чи водою під штампом (напр. color/wm-mountain 05 у списку — прибрати; color/wm-village майже весь).
2. Догенерувати: color wm-village/town/port/volcano — окремими будівлями/спорудами без ґрунту; ink/wm-port; crater, reef, camp, farm-field, barrel в обох стилях (crater ≈35°, не строго згори; farm-field/reef — м'які краї); 1–2 ink/bush.
3. st дозволено: проба `--set st --trial` (raw/r7, лише color) → огляд → масовий; потім st-houses (9 аркушів).
4. Поселення в редакторі — на вибір і штампи, і процедурні будинки (передано сесії редактора).
Сесія редактора («Аудит terrain painter») просить не чіпати `lib/utils/terrain/world/*`, `lib/constants/terrain/atlas.ts`, `lib/utils/canvas/terrain/world/*`, worktree `dnd-tracker-c`.

## Стан на 2026-12-19, вечір (кінець сесії генерації)

Генерація завершена, Draw Things вільний. Нічого не закомічено; власник: **один коміт** (wm + st + st-houses + 5 замків) лише після перевірки всіх штампів і його «так». Не мої й не в коміт: `components/world/*`.

- **Імпортовано в робочу копію** (каталог 64 категорії, `lib/constants/terrain` зелені): wm-* (відбір `terrain-src/review/r6-final.txt`, суворий — без острівців/води; `c`-префікс = варіант із `staging-r6c`), crater/reef/camp/farm-field/barrel + 2 ink/bush (`review/r6c-selection.txt`), заміна паперових ink/mountain-range 04/05 (колишні 10/11). Скрипт імпорту wm + meta: `terrain-src/review/import_wm.py` (копія логіки: baseScale за аналогом старої категорії, footprint = bs·w·0.93/2048).
- **Нарізано, чекає відбору** (`terrain-src/staging-r7`, контакти `review/r7-contact`):
  - st-* (21 кат., лише color, промпт з `WM_NO_BASE`) і st-house* (9 кат., по 1 аркушу — пробні для порівняння з процедурними будинками, не обов'язково в каталог);
  - wm-castle-necro/dwarf/elf, wm-camp-orc, wm-palace-east (color+ink, ціль 2–3 варіанти; MIN_VARIANTS=3);
  - wm-hill, wm-ruins (color, нові seed; зараз у каталозі їх немає — color 1 і 0).
- **Блокер st**: `build-stamp-catalog.ts` вимагає обидва стилі ≥3 → для `st-*` потрібен виняток «лише color» (+ тест). Імена: запит каже `st-waterwheel/st-barrels/st-anvil`, а `lib/utils/canvas/terrain/settlement/painted/sprites.ts` (код редактора) чекає `st-watermill/st-barrel/st-forge` — узгодити з сесією «Аудит terrain painter» перед імпортом.
- **Далі**: відбір (разом із сесією редактора) → імпорт → meta/підписи/STAMP_BLOCKING (wm-castle-* і wm-palace-east → sight; wm-camp-orc → {}) → `pnpm terrain:stamps` → тести → «так» власника → коміт → повідомити сесію редактора (вона оновить painted-stamps/assets тести й замки Асхана).
- **Узгоджено з сесією редактора (2026-12-19):** st імпортувати під назви з `sprites.ts:11` — `st-waterwheel`→`st-watermill`, `st-barrels`→`st-barrel`, `st-anvil`→`st-forge`; виняток «st-* лише color» у `build-stamp-catalog.ts` погоджено; st-house* не брати до рішення власника. Гілка зараз `5b6d329b9`; у `messages/*/terrain.json` уже є закомічені ключі UX-редактора — комітити лише свої `stamps.*` (`git add -p` або `scripts/terrain/look/stage-i18n-keys.py <file> stamps`).

## Стан на 2026-12-19, ніч (відбір r7 → імпорт)

- Відбір: `terrain-src/review/r7-selection.txt` (суворий, з позначками спірних), імпорт + meta: `terrain-src/review/import_r7.py`. Каталог 89 категорій (color 510, ink 495).
- st-* (19, лише color, назви з `sprites.ts`): watermill/barrel/forge з waterwheel/barrels/anvil; st-grave = grave 04,05 + sign 07,08. Не взято: st-campfire, st-tree-birch (мало чистих), st-house* (рішення власника). Виняток «st-* лише color» — `COLOR_ONLY_PREFIX` у `build-stamp-catalog.ts` + тест.
- Замки: wm-castle-dwarf/elf/necro, wm-palace-east (STAMP_BLOCKING sight); wm-camp-orc не взято (усі color на острівцях). wm-hill, wm-ruins — нові категорії (color r7 + ink staging-wm).
- Відомі падіння не від r7: `assets.test.ts` (painted-категорії wm-forest-clump-conifer/wm-mountain-range) і `stamp-batch.test.ts` snow — код/тести сесії редактора.
