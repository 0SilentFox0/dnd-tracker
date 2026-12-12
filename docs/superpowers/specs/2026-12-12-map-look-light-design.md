# Вигляд і динамічне світло для звичайних боїв та Art-карт

Статус: дизайн узгоджено з власником 2026-12-12, спека на перегляді. Підпроєкт A із трьох (B — генератор відкритої місцевості, C — нові асети; див. «Поза обсягом»).

## Мета
Те, що вже працює в лабіринті (процедурні текстури підлоги й стін, анімована лава, лампи з тінями від стін, правило видимості `canSee`), стає доступним у **звичайних боях** (будь-яка карта, не лише maze) і в **бібліотеці Art-карт**.

Критерій успіху:
1. ДМ задає вигляд (`look`) карти звичайного бою: підлога/зони/плитка, стіни, лампи; видно текстури, лаву, світло з тінями.
2. На Art-карті з бібліотеки лампи й затемнення живі (перераховуються по стінах), а не запечені в картинку.
3. На карті з `ambientLight = dim | darkness` ворога, якого не видно (немає світла і darkvision), не можна обрати одноцільовою ціллю; області (AoE) цілити можна.
4. Бої без `look` і з `ambientLight` `bright`/відсутнім поводяться як сьогодні. Усі тести лабіринту зелені.

## Рішення
- **`look` у ядрі.** `MazeLook`, `MazeLight`, `MazeLookZone` (`types/battle-grid.ts`) стають `MapLook`, `MapLight`, `MapLookZone`; `BattleMapConfig.look?: MapLook`. Режим-незалежно, бо режим у бою один (`activeMapMode`), а світло потрібне всім картам.
- **Сумісність без міграції БД.** `lookOf(map) = map.look ?? maze.look`; maze-мутація `look` пише в `map.look`; старі бої читаються як були. Зворотний шим живе, доки в проді є бої з `maze.look` (прибрати окремою задачею).
- **Один тип лампи** `MapLight` (`flicker` з `MazeLight`). `MapArtLight` → `MapLight` з `flicker: 0` при перенесенні світла в заголовок.
- **Туман війни лишається окремим шаром.** Світло — візуальна завіса темряви + лампи + правило `canSee`; `fog-view.ts`, `sensors`, серверна фільтрація токенів не змінюються.
- **Видимість опційна.** `canSee` діє лише при `map.ambientLight` `dim`/`darkness` (так вже написано в `can-see.ts`: карта без світла лишається повністю освітленою). Окремого перемикача немає; кнопка «Динамічне світло» ставить `ambientLight`.

## Reuse (нове лише там, де зазначено)
`MapArtScene`, `paint-floors/walls/light`, `bakeScene`, `deriveMechanics`, `ArtCanvas`/`AnimatedFloorCanvas`/`LightingCanvas`, `modes/maze/{look,look-paint,light}.ts` (переїзд у нейтральні `lib/utils/battle/look/`), `wallsOf(map)`, `vision/{can-see,light,polygon,shadowcast,sight}.ts`, `useFogQuality`, `modeSees`/`modeTargetHiddenText`/`modeLights`, `MazeLookPanel`/`useMazeLook`/`MazeTexturePalette`/`MazeCellPainter` (переїзд), `FloorMaterialPicker`/`WallMaterialPicker`, `map-light` мутація (`ambientLight`, прозорість сітки), `composeArtSave`.
Нове: `lookOf`/`lightsOf`, `mapToArtScene`, ядровий fallback у диспетчерах видимості, перенесення світла Art-сцени в заголовок, нейтральні UI-обгортки.

## Дизайн

### 1. Дані
- `lookOf(map)`, `lightsOf(map)` (= `look.lights` + емісивне світло підлоги, `EMISSIVE_FLOOR_CODES`, ліміти `lookLights`/`emissiveLights`). Кеші `lookFloorGrid`, `mazeLitCells` ключуються за об'єктом `look`.
- Zod: схеми з `lib/schemas/maze-parts.ts` → `look-parts.ts`, підключаються до `battleMapSchema`; ліміти `lookZones`, `lookLights`, `lookPaintChunks` лишаються. Maze-схема реекспортує/використовує те саме.
- `mazeToArtScene` → `mapToArtScene(map, opts)`: стіни з `wallsOf(map)` (стіни, ґрати, зачинені двері), не з `maze.walls`; `{ frame: true }` лишається для maze.

### 2. Рендер у звичайному бою
- `MapStage`: сцена = `art ?? (lookOf(map) ? mapToArtScene(map) : ui.artScene?.(map))`; при `look` фон-картинка не малюється. Сітка, токени, двері, туман — як були.
- `WallsLayer` не малює SVG-стіни, коли їх малює `ArtCanvas` (як зараз для `artBaked`).
- `LightingCanvas` бере `lightsOf(map)`; `modeLights` лишається перекриттям режиму. Полігон видимості кешується за `[lights, wallsOf(map)]` (зачинені двері й зламані стіни змінюють тіні без нової логіки). Лава/мерехтіння — за `useFogQuality()`.

### 3. Видимість (клієнт і сервер)
- Диспетчери `modeSees`/`modeTargetHiddenText` у `modes/engine.ts`: якщо режим хука не має (`NORMAL_MODE`) і `ambientLight` ∈ {`dim`,`darkness`} — ядровий `litSees`: `canSee(viewer, cell, { inView: visibleFrom по wallsOf(map), staticLit: ліхтарі look, emitters учасників, map, cellFeet })`. Maze лишає власну геометрію (конус, туман лабіринту).
- Усі споживачі вже ходять через диспетчери (`attackReachError`, вибір цілей заклинань, `assertAbilityTargets`, легендарні дії) — нових викликів не додаємо. `aimHiddenText` (області) світла не враховує.
- Текст відмови — наявний ключ `targetOutOfSight`/`targetHiddenText` (нових i18n-ключів не потрібно).
- Токени, яких глядач не бачить за `canSee`, ховаються на клієнті для гравців (як `deriveMazeView` у лабіринті): `fog/participant-visibility.ts` додатково застосовує `canSee`, коли `ambientLight` ∈ {`dim`,`darkness`}; затемнення клітинок малює `LightingCanvas`. Точну точку врізки уточнити в плані (читати `participant-visibility.ts` перед змінами).

### 4. Art-бібліотека
- `composeArtSave` кладе `scene.lights` і `scene.ambient` у заголовок карти: `look.lights` (`flicker: 0`) і `ambientLight` (`darkness > 0.66` → `darkness`, `> 0.15` → `dim`, інакше `bright`). Порогові значення — константи `ART_AMBIENT_THRESHOLDS`.
- `bakeScene` більше не викликає `paintLight` (світло живе окремо); текстури, стіни, предмети лишаються в картинці. `artBaked` лишається прапором. Уже запечені карти не змінюються до наступного запікання.
- Редактор Art малює попередній перегляд світла тим самим `LightingCanvas` (щоб ДМ бачив результат, що буде в бою).

### 5. UI
- `MazeLookPanel`, `useMazeLook`, `useMazeCellStroke`, `MazeLampMarkers`, `MazeToolbar` (кнопка «Динамічне світло», інструменти `light`/`zone`) → `components/battle/map/look/` і `lib/hooks/battle/look/`; maze лишає тонку обгортку.
- Підключення: setup звичайного бою (крок мапи) і шторка ДМ → «Атмосфера». i18n: переїзд namespace, нові ключі мінімальні; бюджет ratchet `[id]/battles` перевірити (раніше був впритул).
- У UI перемикача «Динамічне світло»: попередження, що ворогів у темряві не можна цілити одноцільово без darkvision/світла.

## Поза обсягом
- **B — генератор відкритої місцевості** (біом → плями текстур, розкид предметів з укриттями, лампи; результат `MapArtScene`). Окрема спека після A.
- **C — нові асети:** рендер CC0 3D-моделей (Kenney Nature/Fantasy Town/Survival/Graveyard/Furniture) зверху в штампи + матеріали ambientCG/Poly Haven. Результати дослідження ліцензій — у розмові 2026-12-12; ліцензії перевірити повторно перед додаванням у репо (`public/assets/textures/LICENSES.md`). Декалі й підземні предмети — прогалини.
- Генерація процедурних лабіринтів — вже зроблена, не змінюється.
- Серверна фільтрація токенів за світлом (egress/безпека): не змінюємо; приховування лише клієнтське, як у fog.

## Тести та перевірка
- Unit: `lookOf` (старий/новий формат), `lightsOf`, `mapToArtScene` зі стінами/дверима карти, ядровий fallback `modeSees` (bright без змін; dim/darkness з darkvision, з лампою, зі стіною), `composeArtSave` (світло й `ambientLight` у заголовку, порогові значення), бейк без світла, схеми (ліміти).
- Регресія: усі maze-тести зелені; ratchets `cycles`, `system-imports-exempt`, `utils-no-server-imports`, i18n.
- Порядок прогонів за CLAUDE.md: `test:changed`/`test:related` у роботі, один повний `test:run` перед мерджем.
- **Жива перевірка** на `next start` (не dev), реальний бекенд, через Sonnet-субагента: звичайний бій з `look` і лавою; темрява + лампа за стіною; атака по ворогу в темряві (без/з darkvision); Art-карта з лампою після перезапікання; maze-бій без змін.

## Ризики
- **Геймплей:** на картах, де ДМ уже поставив `ambientLight` `dim`/`darkness`, з'являється відмова цілити невидимого. Пом'якшення: попередження в UI, поведінка змінюється лише на таких картах.
- **Art-карти зі `staticLit`/лампами:** при `darkness` без ламп усі клітинки темні без darkvision. Редактор показує перегляд світла.
- **Дрейф шиму `maze.look`:** старі бої читаються через `lookOf`; видалення шиму — окрема задача після вичищення даних.
- **Розмір змін:** ~18 файлів переїзду + нові шви; виконувати пакетами (дані → рендер → видимість → Art → UI), по пакету один прогін тестів.
