# Handoff: генерація відсутніх категорій штампів (нова сесія, паралельно з переробкою)

Гілка для коду/ассетів — окремий worktree від `feat/terrain-painter` (напр. `../dnd-tracker-terrain-stampgen`, `feat/terrain-stampgen`). Нічого не пушити.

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
6. Злиття в `feat/terrain-painter` лише після узгодження з сесією переробки (вона може змінювати рендер штампів).
