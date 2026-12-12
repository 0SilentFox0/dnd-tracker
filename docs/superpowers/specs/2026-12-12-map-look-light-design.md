# Вигляд і динамічне світло для звичайних боїв та Art-карт

Статус: реалізовано на гілці `feat/map-look-light`, чекає живої перевірки (Task 9); дизайн узгоджено з власником 2026-12-12. Підпроєкт A із трьох (B — генератор відкритої місцевості, C — нові асети; див. «Поза обсягом»).

## Мета
Те, що вже працює в лабіринті (процедурні текстури підлоги й стін, анімована лава, лампи з тінями від стін, правило видимості `canSee`), стає доступним у **звичайних боях** (будь-яка карта, не лише maze) і в **бібліотеці Art-карт**.

Критерій успіху:
1. ДМ задає вигляд (`look`) карти звичайного бою: підлога/зони/плитка, стіни, лампи; видно текстури, лаву, світло з тінями.
2. На Art-карті з бібліотеки лампи й затемнення живі (перераховуються по стінах), а не запечені в картинку.
3. На карті з `ambientLight = dim | darkness` ворога, якого не видно (немає світла і darkvision), не можна обрати одноцільовою ціллю; області (AoE) цілити можна.
4. Бої без `look` і з `ambientLight` `bright`/відсутнім поводяться як сьогодні. Усі тести лабіринту зелені.

## Рішення
- **`look` (вигляд) і `lights` (джерела світла) — два окремі поля ядра.** `MazeLook`, `MazeLookZone` (`types/battle-grid.ts`) стають `MapLook`, `MapLookZone`; `MazeLight` → `MapLight`. `BattleMapConfig.look?: MapLook` (підлога/стіна/зони/paint) і `BattleMapConfig.lights?: MapLight[]`. Режим-незалежно, бо режим у бою один (`activeMapMode`), а світло потрібне всім картам.
- **Чому окремо.** Наявність `look` означає «малюй процедурну підлогу замість фону». Art-карта з бібліотеки має запечену картинку й лише лампи; якби лампи жили в `look`, бій замінив би картинку текстурою. Окремі поля також мають різні правила злиття з бібліотекою (див. розділ 4).
- **Сумісність без міграції БД.** Старі бої з `maze.look` (разом із `look.lights`) читаються як були: `mapLookOf(map) = map.look ?? maze.look`, `lightsOf(map) = map.lights ?? look.lights` (+ емісивне світло). Режими взаємовиключні: maze-бої й далі пишуть лише `maze.look` (власна панель і op `look`, `look.lights` включно), а нова ядрова панель і мутація `map-look` пишуть `map.look`/`map.lights` лише для боїв без режиму. Спільні презентаційні компоненти панелі працюють через інтерфейс `LookController` (maze-адаптер = op `look`, ядровий = `map-look`). Існуюча `lookOf(maze)` в `modes/maze/look.ts` (повертає `DEFAULT_MAZE_LOOK`) лишається maze-внутрішньою і не збігається за іменем з новою `mapLookOf`.
- **Один тип лампи** `MapLight` (`flicker` з `MazeLight`). `MapArtLight` → `MapLight` з `flicker: 0` при перенесенні світла в заголовок.
- **Туман війни лишається окремим шаром.** Світло — візуальна завіса темряви + лампи + правило `canSee`; `fog-view.ts`, `sensors`, серверна фільтрація токенів не змінюються.
- **Видимість опційна.** `canSee` діє лише при `map.ambientLight` `dim`/`darkness` (так вже написано в `can-see.ts`: карта без світла лишається повністю освітленою). Окремого перемикача немає; кнопка «Динамічне світло» ставить `ambientLight`.

## Reuse (нове лише там, де зазначено)
`MapArtScene`, `paint-floors/walls/light`, `bakeScene`, `deriveMechanics`, `ArtCanvas`/`AnimatedFloorCanvas`/`LightingCanvas`, `modes/maze/{look,look-paint,light}.ts` (переїзд у нейтральні `lib/utils/battle/look/`), `wallsOf(map)`, `vision/{can-see,light,polygon,shadowcast,sight}.ts`, `useFogQuality`, `modeSees`/`modeTargetHiddenText`/`modeLights`, `MazeLookPanel`/`useMazeLook`/`MazeTexturePalette`/`MazeCellPainter` (переїзд), `FloorMaterialPicker`/`WallMaterialPicker`, `map-light` мутація (`ambientLight`, прозорість сітки), `composeArtSave`.
Нове: `mapLookOf`/`lightsOf`, `mapToArtScene`, поле `BattleMapConfig.lights`, ядровий fallback у диспетчерах видимості (гілка `active === null`), перенесення світла Art-сцени в заголовок + правила `mergeLibraryHeader` для `look`/`lights`, опція `paintScene` без динамічного світла, клієнтський фільтр токенів у темряві, ключ `battleActions.targetOutOfSight`, нейтральні UI-обгортки.

## Дизайн

### 1. Дані
- `mapLookOf(map)`, `lightsOf(map)` (= `map.lights ?? look.lights` + емісивне світло підлоги, `EMISSIVE_FLOOR_CODES`, ліміти `lookLights`/`emissiveLights`). Кеші `lookFloorGrid`, `mazeLitCells` ключуються за об'єктом `look`.
- Zod: схеми з `lib/schemas/maze-parts.ts` → `look-parts.ts`; `look` і `lights` додаються і в `battleMapSchema` (зараз `look` є лише всередині maze-схеми, `lib/schemas/battles.ts`), і в схему заголовка бібліотечної карти (`battleMapInputSchema`). Ліміти `lookZones`, `lookLights`, `lookPaintChunks` лишаються; maze-схема використовує ті самі.
- `mazeToArtScene` → `mapToArtScene(map, opts)`: стіни = `map.walls ∪ modeWalls(map)` (без зачинених дверей: їх малює `DoorsLayer`; ґрати лишає `WallsLayer`, який при `look` малює лише ґрати), не `maze.walls`; тіні й видимість далі беруть повний `wallsOf(map)` (зачинені двері блокують світло); `{ frame: true }` лишається для maze. Форма/маска й `blocked` поза формою лишаються maze-логікою; для звичайної карти маски немає.

### 2. Рендер у звичайному бою
- `MapStage`: сцена = `art ?? (map.look ? mapToArtScene(map) : ui.artScene?.(map))`; фон-картинка не малюється лише коли є `look` (самі `lights` її не замінюють). Сітка, токени, двері, туман — як були.
- `WallsLayer` не малює SVG-стіни, коли їх малює `ArtCanvas` (як зараз для `artBaked`).
- `LightingCanvas` бере `lightsOf(map)`; `modeLights` лишається перекриттям режиму. Полігон видимості кешується за `[lights, wallsOf(map)]` (зачинені двері й зламані стіни змінюють тіні без нової логіки). Лава/мерехтіння — за `useFogQuality()`.

### 3. Видимість (клієнт і сервер)
- У звичайному бою `activeModeWithConfig(map)` повертає `null` (немає режиму), тож `modeSees`/`modeTargetHiddenText` у `modes/engine.ts` зараз дають `true`/`null`. Додаємо гілку для `active === null`: якщо `ambientLight` ∈ {`dim`,`darkness`} — ядровий `litSees`: `canSee(viewer, cell, { inView, staticLit, emitters учасників, map, cellFeet })`, де `inView` = `visibleFrom(map, from, radius = більша сторона карти)` по `wallsOf(map)` (кеш на глядача), `staticLit` = клітинки в радіусі ламп `lightsOf(map)` з `lineClear` по стінах. Maze має хуки й іде своїм шляхом (конус, власна геометрія).
- Усі наявні споживачі вже ходять через диспетчери (перевірено: `grid/reach-check` (`attackReachError`), `spell/targeting/resolve`, `flows/spell-pick`, `validation/ability-targets`, ланцюгові цілі `attack/process/chain`) — нових викликів не додаємо. `aimHiddenText` (області) у звичайному бою лишається `null`: приціл у темряву дозволений.
- Текст відмови: наявний ключ `battleActions.maze.targetOutOfSight` лежить у maze-просторі й посилається з `MAZE_TEXTS`, а ядро режим не імпортує, тож додається **один** нейтральний ключ `battleActions.targetOutOfSight` (uk «Ціль поза полем зору», en «The target is out of sight», обидві локалі, тест ключів). Перевірити бюджет ratchet `[id]/battles`.
- **Токени в темряві:** сервер уже редагує позиції за туманом (`fogHiddenIds`/`withoutPosition`), але світло туманом не є. У v1 вороже налаштовані токени, яких жоден гравець-глядач не бачить за `canSee`, ховаються (союзники й самі глядачі лишаються видимими), **лише на клієнті** для гравців (як `deriveMazeView` у лабіринті), окремим клієнтським фільтром у шляху токенів `MapStage`; позиції в темряві лишаються в мережевій відповіді. Серверну редакцію за світлом свідомо не робимо (див. «Поза обсягом» і ризики). Затемнення клітинок малює `LightingCanvas`.

### 4. Art-бібліотека
- `composeArtSave` (`lib/utils/battle/map-art/compose.ts`, викликається з `app/api/campaigns/[id]/maps/[mapId]/art/route.ts`) кладе в заголовок карти `lights` (з `scene.lights`, `flicker: 0`) і початковий `ambientLight` зі `scene.ambient.darkness` (`> 0.66` → `darkness`, `> 0.15` → `dim`, інакше без поля). Пороги — константи `ART_AMBIENT_THRESHOLDS`. `look` Art-карта **не** отримує.
- **Правила злиття з бібліотекою** (`mergeLibraryHeader`, `map-storage/merge-header.ts`): `lights` і `look` — звичайні ключі заголовка (тристоронній merge: змінене бібліотекою береться, незмінене лишає бойове; ДМ-лампи, додані в бою, переживають оновлення, доки бібліотека не змінила список). `ambientLight` лишається в `BATTLE_KEYS` (бойовий): береться з бібліотеки лише при створенні бою з карти, а `map-update` його не змінює (як `weather`/`motion`); у бою ним керує ДМ через «Світло карти». Це наслідок, який треба показати в UI Art-редактора: затемнення, змінене пізніше, не змінює вже створені бої.
- `paintScene` отримує опцію без `paintLight`-світла й затемнення (`darkness`, glow ламп); колірний тон `ambient.tint` лишається в запіканні (статичний колір-грейдинг). Опція діє і для `bakeScene`, і для `ArtCanvas` редактора, щоб не було подвійного світла. Текстури, стіни, предмети лишаються в картинці. `artBaked` лишається прапором. Уже запечені карти не змінюються до наступного запікання (їхній намальований глоу залишається; динамічне світло з'явиться після перезапікання).
- Редактор Art малює перегляд світла тим самим `LightingCanvas` із `scene.lights` і `scene.ambient`.

### 5. UI
- `MazeLookPanel`, `useMazeLook`, `useMazeCellStroke`, `MazeLampMarkers`, `MazeToolbar` (кнопка «Динамічне світло», інструменти `light`/`zone`) → `components/battle/map/look/` і `lib/hooks/battle/look/`; maze лишає тонку обгортку.
- Підключення: setup звичайного бою (крок мапи) і шторка ДМ → «Атмосфера». i18n: переїзд namespace, нові ключі мінімальні; бюджет ratchet `[id]/battles` перевірити (раніше був впритул).
- У UI перемикача «Динамічне світло»: попередження, що ворогів у темряві не можна цілити одноцільово без darkvision/світла.

## Поза обсягом
- **B — генератор відкритої місцевості** (біом → плями текстур, розкид предметів з укриттями, лампи; результат `MapArtScene`). Окрема спека після A.
- **C — нові асети:** рендер CC0 3D-моделей (Kenney Nature/Fantasy Town/Survival/Graveyard/Furniture) зверху в штампи + матеріали ambientCG/Poly Haven. Результати дослідження ліцензій — у розмові 2026-12-12; ліцензії перевірити повторно перед додаванням у репо (`public/assets/textures/LICENSES.md`). Декалі й підземні предмети — прогалини.
- Генерація процедурних лабіринтів — вже зроблена, не змінюється.
- Серверна редакція позицій токенів за світлом (туман її робить, світло в v1 ні): приховування лише клієнтське, як у лабіринті. Гравець із DevTools може побачити позиції в темряві; для кооперативного трекера прийнятно, але фіксуємо як відоме обмеження.

## Тести та перевірка
- Unit: `mapLookOf`/`lightsOf` (старий maze-формат і новий), `mapToArtScene` зі стінами/дверима карти, ядровий fallback `modeSees`/`modeTargetHiddenText` (гілка `active === null`: bright без змін; dim/darkness з darkvision, з лампою, зі стіною), `composeArtSave` (`lights` і початковий `ambientLight`, пороги, `look` не створюється), `mergeLibraryHeader` (`lights`/`look` тристоронньо, `ambientLight` бойовий), бейк без динамічного світла (tint лишається), схеми (ліміти, `look`/`lights` у заголовку), клієнтський фільтр токенів, тест ключів `battleActions.targetOutOfSight`.
- Регресія: усі maze-тести зелені; ratchets `cycles`, `system-imports-exempt`, `utils-no-server-imports`, i18n.
- Порядок прогонів за CLAUDE.md: `test:changed`/`test:related` у роботі, один повний `test:run` перед мерджем.
- **Жива перевірка** на `next start` (не dev), реальний бекенд, через Sonnet-субагента: звичайний бій з `look` і лавою; темрява + лампа за стіною; атака по ворогу в темряві (без/з darkvision); Art-карта з лампою після перезапікання; maze-бій без змін.

## Ризики
- **Геймплей:** на картах, де ДМ уже поставив `ambientLight` `dim`/`darkness`, з'являється відмова цілити невидимого. Пом'якшення: попередження в UI, поведінка змінюється лише на таких картах.
- **Art-карти зі `staticLit`/лампами:** при `darkness` без ламп усі клітинки темні без darkvision. Редактор показує перегляд світла.
- **Дрейф шиму `maze.look`/`look.lights`:** старі бої читаються через `mapLookOf`/`lightsOf`; видалення шиму — окрема задача після вичищення даних.
- **Позиції в темряві витікають у мережі** (клієнтське приховування, як у лабіринті); див. «Поза обсягом».
- **Продуктивність `canSee`:** у лабіринті вже відомо, що `seesTargetLit` перебудовує світлове середовище на кожен виклик (квадратично); у звичайних боях з великими картами й багатьма цілями кешувати `visibleFrom` на глядача і `staticLit` за `[lights, wallsOf]`.
- **Світло Art-карти після зміни в бібліотеці:** лампи оновлюються через merge, затемнення (`ambientLight`) ні, доки ДМ не змінить його в бою.
- **Розмір змін:** ~18 файлів переїзду + нові шви; виконувати пакетами (дані → рендер → видимість → Art → UI), по пакету один прогін тестів.
