# Handoff: terrain painter — частини 2–4 (нова сесія)

Гілка `feat/terrain-painter`, ядро (частина 1) закрите: фінальний рев'ю Opus + хвиля виправлень + повторна перевірка чисті; архітектура — `docs/architecture/terrain.md`. Нічого не пушити.

## Що робити

1. Прочитати `docs/archive/superpowers/2026-12-17-terrain-painter-README.md` (worktree, межі файлів, правила) і `docs/architecture/terrain.md` (контракт ядра).
2. Три worktree від `feat/terrain-painter`:
   - `git worktree add ../dnd-tracker-terrain-world -b feat/terrain-world feat/terrain-painter` → план `…-part2-world.md`
   - `../dnd-tracker-terrain-battle` / `feat/terrain-battle` → `…-part3-battle.md`
   - `../dnd-tracker-terrain-location` / `feat/terrain-location` → `…-part4-location.md`
3. Режим як у частині 1: subagent-driven, виконавці Sonnet, без рев'ю кожної задачі, один фінальний рев'ю Opus на частину. Код у трьох worktree можна писати паралельно; **тести — лише по черзі** (власник: кілька сесій ділять машину; перед запуском `ps -Ao command | grep vitest | grep -v -E "grep|vscode"` має бути порожнім). Виконавці запускають тільки власні нові тест-файли; `tsc` (`NODE_OPTIONS=--max-old-space-size=8192`, ~7 хв) і повний suite — контролер, раз у кінці частини.
4. Злиття кожної частини — у `feat/terrain-painter`; потім `feat/terrain-painter` → локальний `main` (push лише на явне «так»).

## Контракт ядра для режимів (не міняти ядро без окремого коміту `core:`)

- `<TerrainEditor>` монтується з `mount: TerrainEditorMount` (JSDoc у `components/terrain/editor/TerrainEditor.tsx`): `extraTools` (`onPointer(e, phase, api)`), `panels`/`toolbarExtras` (можуть бути render-функцією від `TerrainEditorApi`), `battleSave({ scene, masks, coverage })` (брати свіжий `mapVersion`), `ensureOwner()` (створити карту світу при першому збереженні), `onSaved(record)`.
- `TerrainEditorApi`: `scene` (живий геттер), `maskSet`, `tool` (знімок на рендер), `updateScene(patch, { undoable })`.
- Існуючі маски: `useTerrainScene(ref)` → `{ record, masks, masksError, isLoading }`; передати `masks` як `initialMasks` після `isLoading === false`.
- Малювання: матеріал, яким малюють, стає видимим (віднімає з вищих за z каналів), нижчі лишаються підкладкою.

## Перенесені задачі (з фінального рев'ю ядра)

- **Частина 2 (світ):** PNG у завантаженнях світу зараз дозволено для всіх kind — звузити до окремого `kind: 'terrainMask'` з префіксом `<campaign>/terrain/`; підпис/семантика слайдера щільності штампів (`density` = частка заповнення кола, спроби 1..200); перший live-рендер WebGL2 + перевірка StrictMode у `next dev` (редактор не має показати NoWebgl); прибрати allowlist route-scope для простору `terrain`, коли редактор змонтовано; невдале завантаження текстури кешується як `null` без повтору.
- **Частина 3 (бій):** штампи бою (дерева/скелі) ще не дають `blocked`/`sightBlocked`; legacy art-редактор може перезаписати фон terrain.
- Решта дрібниць — таблиця Minor у `docs/research/terrain-painter-spike/core-final-review.md` (копія тріажу в `docs/architecture/terrain.md`, розділ «Відкладене»).

## Перед push у main

- Міграцію `20270114000000_terrain_art` написано вручну (локальна БД розійшлася через `game_sessions` з іншої гілки; SQL перевірено в psql з ROLLBACK). Прогнати `migrate deploy` один раз на чистій БД.

## Частина 5 (штампи) — окремо

Генерацію відкладено власником (Draw Things упав; 93/144 сирих аркушів, перегенерація color hill/city/village/town + ink ще не почата). Рішення й списки — `docs/research/terrain-painter-spike/stamp-decisions.md`, скрипти — `…/stampgen/`. Генерацію веде сесія `stamp-gen`; після завершення — нарізка, контакт-аркуші власнику, копія штампів у репо, потім частина 5 у `../dnd-tracker-terrain-assets`.
