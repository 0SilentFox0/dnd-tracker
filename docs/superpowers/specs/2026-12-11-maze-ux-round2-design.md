# Maze UX round 2 — дизайн

Джерело: `docs/superpowers/plans/2026-12-11-maze-ux-round2-prompt.md` (фідбек п.1–8 і рішення власника). Три пакети, порядок **a → b → c** (c перевикористовує палітру з b). Кожен пакет — окремий коміт(и) на `feat/procedural-maze`, перевіряється сам. Межі ratchet: `maze-ops.ts` = 500 рядків (ліміт), `lib/schemas/battles.ts` = 706 і `lib/server/battles/operations.ts` = 639 (exempt, рости не можуть) — нові речі йдуть в окремі файли.

## (a) Камера ДМ/гравця + прозорість сітки

### Факти з коду
- У бою зум іде не через `useViewport`, а через `useMapCamera` + `Frame.bounds` з `components/battle/map/useBattleMapFrame.ts`: у fit-режимі `FIT_ZOOM_BOUNDS = {min:1,max:3}`, у режимі камери `cameraBounds()` → `min: 1`.
- На desktop `fitMapView(..., { cover: Infinity })` = **cover-fit**: карта заповнює контейнер і обрізається (`inset`), тому при `zoom = 1` частини лабіринту не видно — це і є п.1.
- `clampAxisOffset` уже центрує контент, менший за вікно, тож `bounds.min < 1` математику не ламає.
- Сітка: `map.opacity` = `strokeOpacity` ліній (`GridMarks.tsx`); задається лише в setup (`MapBackgroundImage` → `RangeRow`, ключ `battleSetup.map.opacity`, неймспейс уже в паку `battle`).

### Рішення
1. **ДМ, будь-яка карта:** `bounds.min = min(1, containZoom(avail, content))`. Це загальне для ДМ (core не називає режим; ДМу завжди корисно бачити всю карту). Гравцям нічого не змінюємо.
2. **Гравець, вікно режиму:** новий шов `MapModeUi.playerWindow?: number` (maze = `20`). Коли `!isDM && playerWindow` (або ДМ у «Очима гравця»): примусовий режим камери, `bounds.min = bounds.max = focusZoom = lockedZoom`, `panLocked`, жести pinch/wheel вимкнені, кнопки зуму й мінімапа не рендеряться, follow завжди ввімкнений і ціль — `selfTarget ?? cameraTarget` (власний герой, інакше поточний хід).
3. **«Не передавати решту мапи» — відхилено:** сцена/дельта спільна для всіх (Pusher + `clientMapOf`), зріз на гравця = окремі дельти й кеш — дорого. Поза вікном нічого не видно (clip `[data-fx-clip]`, `useGridWindow` уже вікнить сітку), дані приходять як і зараз.
4. **Прозорість сітки в бою:** без нового маршруту. `mapLightSchema` → `{ ambientLight?: …nullable(), opacity?: number(0..1) }` + `refine` (хоч одне поле) — заміна рядків, `battles.ts` не росте. `mapLightMutation` застосовує обидва (`applyGridOpacity` поруч з `applyAmbientLight` у `map-ops/scene-ops.ts`). `useMapLightTool` отримує `gridOpacity` + `setGridOpacity`. UI — `RangeRow` під `MapLightPicker` в `AtmosphereBlock` (той самий `shown.has('light')`); значення локальне під час перетягування, мутація лише на commit (pointerup/`onValueCommit`).

### Файли і сигнатури
- `lib/utils/battle/camera/camera.ts`: `containZoom(avail: Size, content: Size, pad?: number): number`; `lockedZoom(avail: Size, fitCellPx: number, cells: number): number` (= `min(avail.w, avail.h) / cells / fitCellPx`, без нижньої межі — менша за вікно карта центрується).
- `components/battle/modes/types.ts`: `playerWindow?: number`; `maze/ui.tsx`: `playerWindow: 20` (константа `MAZE_PLAYER_WINDOW` у `lib/constants/battle.ts`).
- `components/battle/map/useBattleMapFrame.ts`: 5-й параметр `view: { isDM: boolean; lockCells: number | null }`; `cameraMode = needsCamera(fit) || lockCells !== null`.
- `components/battle/map/camera/useBattleMapCamera.ts`: `locked` → `panLocked: true`, `follow.enabled: true`, `target = self ?? current`; `useMapCamera` — нова опція `gestures?: boolean` (false → `usePanPinch({ enabled: false })`).
- `BattleMap.tsx`: читає `ui?.playerWindow` і `viewer` (isDM / asHero уже є в `BattleMapView.camera`), ховає `MapCameraControls`/`MapMinimap` при `locked`.
- `lib/schemas/battles.ts` (заміна рядка), `map-light-mutation.ts`, `scene-ops.ts`, `useMapLightTool.ts`, `AtmosphereBlock.tsx`; `RangeRow` перенести в `components/battle/map/panels/` (або імпортувати з `setup/map/shared`, якщо `ui-layers` дозволяє).

### Тести
- `camera.test.ts`: `containZoom` для cover-контенту 1200×1200 у 900×700 → 0.583; ≥1 не повертає; `lockedZoom` (900×700, fitCell 20, 20 кл.) → 1.75.
- `useBattleMapFrame` (новий або в наявному тесті камери): ДМ → `bounds.min < 1`; гравець з `lockCells: 20` → `min === max`, `cameraMode === true`; без `playerWindow` — без змін (регресія).
- `useMapCamera.test.tsx`: `gestures: false` — wheel/pinch не змінюють зум; follow на self.
- `map-light`: схема приймає `{opacity: 0.3}`, відхиляє `{}`; мутація пише `map.opacity`, не чіпає `ambientLight`.
- `maze/ui` контракт: `MAP_MODE_UI.maze.playerWindow === 20`.

### i18n / ризики
- i18n: 0 нових ключів (`battleSetup.map.opacity`).
- Ризики: телефон 375 px → 18.75 px/клітинку (рішення власника, перевірити живцем); hex/rotated phone — `lockedZoom` рахує від `fitCell` уже з урахуванням повороту; DM `zoom < 1` + `snapPx` фокусу — перевірити переліт `recenter`.

## (b) Бічна панель «Вигляд», пензель, світло, скруглені стіни

### Модель «плитка» у `look`
Рішення: **`MazeLook.paint?: Record<chunkKey, string>`** — ті самі RLE-чанки 16×16 (`encodeTileChunk`/`decodeTileChunk`, префікс `r1:`), що й `MapArtScene.floors`; `0` = «немає фарби, береться `floor`». Зони лишаються в типі/схемі лише для старих боїв (читаються), UI нових не створює; «Зона» пише прямокутник у `paint`.
- Пріоритет у `floorAt`: `paint` → `zones` (legacy) → `floor`.
- Чому не `cells: Record<cellKey, code>`: 40×40 повністю розфарбований = ~19 KB JSON проти ≤ 9 чанків × ≤ 1.4 KB = **≤ 12 KB** найгірше; типово (кілька плям) — **< 1 KB**. Ліміт зон (12) тоді неважливий.
- Egress: op `look` і зараз повертає всю `map` у дельті (домінує `maze.walls`, ~15–25 KB на 40×40), і кожен клієнт її тягне. Тому пензель **шле один op на штрих** (pointerup), не на клітинку; «Усе» — одна операція. `paint` додає до мапи ≤ 12 KB у найгіршому випадку.
- Схема (`maze-parts.ts`): `paint: z.record(chunkKey regex, z.string().max(MAP_ART_LIMITS.floorChunkChars).startsWith('r1:')).refine(≤ 9 ключів).optional()`. Сервер (`look`-хендлер): `decodeTileChunk` у try (→ `rejectAction(MAZE_TEXTS.zoneOutside)`), кожен код `0 || isFloorCode`, чанк у межах `cols/rows`.
- `maze-ops.ts` на ліміті 500 → хендлер `look` виноситься в `lib/server/battles/mutations/maze/maze-look-op.ts`; `fitLook` (resize) обрізає `paint` (обнулити клітинки ≥ size, перекодувати, викинути порожні чанки).
- Продуктивність: `lookFloorGrid(look): (x, y) => number` з `WeakMap`-кешем за об'єктом `look` (декодує чанки раз); його використовують `mazeToArtScene` і `light.ts` (емісивна вибірка) замість прямого `floorAt`.

### Панель і інструменти
- Модалку `MazeLookDialog` прибрати. Кнопка «Вигляд» у `MazeToolbar` перемикає інструмент `paint`; панель `MazeLookPanel` рендериться через наявний слот `EditPalette` (`BrushSettingsCard`), коли `tool ∈ {paint, light}`; Esc закриває (наявний `useEscape`). На desktop — колонка ~w-72 з прокруткою, на телефоні — як решта карток слоту.
- Розділ «Текстури»: перемикач `Підлога | Стіни` + **одна** сітка свотчів `MazeTexturePalette` (лише картинка, `title`/`aria-label` = назва, без підпису й без категорій/пошуку; підлога — `FLOOR_MATERIALS` з `assetUrl`, стіни — `WALL_MATERIALS.texture`). Перевикористати `TileAssetImage`; `FloorMaterialPicker` редактора Art не чіпати.
- Пензель підлоги: `Клітинка | Зона | Усе`. «Усе»: клік по свотчу одразу шле `look` (`floor`, `paint: {}`, `zones: []`). «Клітинка»: свотч = поточна фарба, штрих по мапі (оверлей `MazeCellPainter` за зразком `MazeEdgeEditor`, `usePointerDrag`, локальне превʼю клітинок, `panLocked`), на кінці — `paintCells(cells)`. «Зона»: два кліки (наявна логіка `zoneFrom`) → `paintRect`. Стіни: клік по свотчу одразу `paintAll({ wall })`.
- Розділ «Світло»: пресети смолоскип/ліхтар/місяць (`MAZE_LIGHT_PRESETS`), повзунок радіуса (1..`MAZE_LIMITS.lightRadius`), колір (`<input type="color">`); вибір вмикає інструмент `light`, клік по мапі ставить лампу з поточними параметрами, клік по наявній — прибирає (як зараз). Кнопка «Динамічне світло» лишається в тулбарі й дублюється в розділі.
- Кнопка «Скинути» (`look: null`) — внизу панелі.

### Сигнатури
- `lib/utils/battle/modes/maze/look-paint.ts` (чисте): `paintCells(look, cells: GridPoint[], code, dims): MazeLook`, `paintRect(look, rect, code, dims): MazeLook`, `lookFloorGrid(look): (x: number, y: number) => number`, `fitPaint(paint, size)`. Перевикористати `encodeFloors`/`decodeFloors` з `map-art/floors.ts`.
- `lib/hooks/battle/modes/maze/useMazeLook.ts` (винести з `useMazeTools`, що вже 430 рядків): `{ look, brush, setBrush, target, setTarget, floor, pickFloor(code), pickWall(id), paintCells(cells), light: { preset, radius, color, set(patch) }, reset() }`; `MazeToolState`: `pendingZoneFloor` → `paint: { brush: 'cell'|'zone'|'all'; floor: number }`, `pendingLight` лишається.
- `MazeTool`: `'zone'` → `'paint'`.

### Скруглені кути стін (`lib/utils/canvas/map-art/paint-walls.ts`)
Зараз кожен сегмент — окремий повернутий `fillRect` з `lineCap: 'butt'`, а в `joints` поверх кутів ляпається квадрат `1.3t` — це «квадратики». Еталон (прототип) малює всі стіни як **одну маску**, текстура не обертається з сегментом, рамка/тінь беруться з маски. Алгоритм:
1. Для кожного матеріалу — один `Path2D`: кожен `WallRun` = підшлях (`moveTo` + `lineTo`…, `closePath` для `closed`). Окремо список дисків: вершини `tee` і `end` (радіус `t/2`); `jamb` — без диска (пласкі торці біля дверей лишаються).
2. Тінь+AO: `stroke` усіх шляхів чорним, `lineWidth t`, `lineJoin 'round'`, `lineCap 'butt'` + диски, з наявними `shadow*`; другий прохід — `shadowBlur 0.3·cellPx`, `offset 0`, `rgba(0,0,0,.35)` замість градієнтних прямокутників AO.
3. Контур: `stroke` чорним `lineWidth t + 2o` (`o = max(1, 0.04·cellPx)`) + диски радіуса `t/2 + o`.
4. Текстура: `strokeStyle = pattern` (світові координати, без `rotate`), `lineWidth t`, `lineJoin 'round'`; диски — `fill` тим самим патерном. Квадрати `joints` видалити повністю.
5. Фаска (якщо є `env.createLayer`): шар розміру clip → маска (кроки 1 без тіні) → `rim(dx,dy,colour)` як у прототипі (маска мінус зсунута маска, `source-in` колір): світла `(+o,+o)` 0.32, темна `(−o,−o)` 0.38. Без `createLayer` фаска пропускається. `ArtCanvas` починає передавати `createLayer` (експортувати `layerFactory` з `bake.ts`).
Зачіпає і бібліотечні арт-карти (спільний пейнтер) — це бажано; запечені карти не змінюються до перезапікання.

### Тести
- `look-paint.test.ts`: `paintCells` одна клітинка → `floorAt` повертає код лише там; `paintRect` 3×2 через межу чанка (x=15..17); «Усе» очищає `paint`; `fitPaint` обрізає; `lookFloorGrid` кешує за ідентичністю.
- `maze-look-op.test.ts`: битий base64 / невідомий код / чанк поза мапою → reject; legacy `zones` ще приймаються.
- `maze-schema.test.ts`: `look.paint` переживає збереження бою; >9 чанків відхиляється.
- `paint-walls.test.ts` (новий, mock-ctx як у `paint-scene.test.ts`): текстура йде через `stroke` з `lineJoin === 'round'`; немає `fillRect` розміру `1.3t`; диск (`arc`) на `tee`/`end`, нема на `jamb`; кількість підшляхів = кількість runs; без `createLayer` — не падає.
- `MazeLookPanel.test.tsx`: свотч у режимі «Усе» одразу викликає `send({op:'look'})`; свотчі без текстового підпису (`title` є); перемикач пензля; розділ світла викликає `setTool('light')`.
- Оновити `useMazeTools.test.ts` (zone → paint), видалити тести `MazeLookDialog`.

### i18n
Перевикористати: `battleDm.maze.look.{floor,wall,applyAll,applyZone,reset,lights,torch,lantern,moon}`, `maps.editor.art.{lightRadius,lightColor}` (пак `battle` уже містить `maps`). Новий лише `battleDm.maze.look.applyCell` («Клітинка»/«Cell»); видалити невживаний `battleDm.maze.hints.zone` (якщо зникає) — бюджет `[id]/battles` 105.62 має лишитися незмінним; якщо `scope-size` впаде — питати власника.

### Ризики
- Пензель на дотик: оверлей перехоплює pan — лише коли брush=`cell`.
- Світовий патерн цегли на вертикальних стінах лежить «горизонтально» — як в еталоні; якщо власнику не сподобається, повернути обертання лише для прямих runs.
- Перф `stroke` з патерном по ~3000 ребрах — один виклик на матеріал, дешевше за поточні per-segment `save/rotate`.

## (c) Тип карти «Лабіринт» у setup бою

### Рішення
- Генерація **на клієнті в setup** чистим `generateMaze` (`lib/utils/battle/modes/maze/generate.ts`) без учасників (`positions: [], starts: []`, `exit: null` → випадковий вихід, seed — `crypto.randomUUID()`). Бій створюється з готовим `map.maze` (його вже валідує `mazeSchema`); на старті наявний `placeParticipants → modePlaceAll → placeMazeParticipants` розставляє учасників (вже так працює в `post-mutation.ts`). Сервер нічого нового не генерує; `start-battle-handler.ts` не змінюється (перевірити тестом).
- Карта: `startPlainGrid()` (`background: null, plainGrid: true`) + `setMode('maze', true)` + `setSize(size, size)`. `look` завжди виставляється (типовий `DEFAULT_MAZE_LOOK` або обраний), щоб превʼю йшло через `artScene → ArtCanvas`.
- Лампи до старту: пресет + кількість (0..8), розкидані детерміновано `scatterMazeLights(grid, maze, preset, count, seed)` по глухих кутах/рівномірно; точне розміщення — уже в бою панеллю (b). (Клік-розміщення в setup потребувало б нового setup-інструмента в ядрі — свідомо ні.)
- В бою «Згенерувати» лишається (до першого кроку), тож DM може перегенерувати.

### Шви (core не називає режим)
- `MapModeUi.SetupPanel?: ComponentType<{ map: BattleMapConfig; onChange(next: BattleMapConfig): void }>` — `ModeSection` рендерить його під `SetupToggle`, коли режим активний.
- `MapModeUi.quickStart?: ComponentType<{ onPick(): void }>` або `{ icon, label }` — `MapQuickStart` додає плитки режимів; action `{ mode: MapModeKey }` → `startPlainGrid` + `setMode(key, true)` + `select('mode')`.
- `useBattleMapEditor.actions.replaceMap(next)` (одна обгортка над `setMap`), щоб панель режиму не тягнула внутрішні сетери.

### Файли і сигнатури
- `components/battle/modes/types.ts`, `components/battle/modes/maze/ui.tsx` (+ `SetupPanel`, `quickStart`).
- `components/battle/modes/maze/setup/MazeSetupPanel.tsx`: форма = винесені з `MazeGenerateDialog` поля `MazeGenerateFields` (складність-пресети, форма, розмір, `MazeCountsFields`) + `MazeTexturePalette` з (b) + лампи; кнопка «Згенерувати» (і авто-генерація при першому відкритті).
- `lib/hooks/battle/modes/maze/useMazeSetup.ts`: `useMazeSetup({ map, onChange }) → { form, setForm, generate(), error }`; `generate` = `generateMaze` + `withConfig` + розмір; помилка (`MAZE_TEXTS.*`) показується через наявний `text()`.
- `lib/utils/battle/modes/maze/setup.ts` (чисте): `mazeSetupMap(map, input: MazeGenerateInput & { look: MazeLook; lamps: { preset; count } }, seed): BattleMapConfig | { error }`, `scatterMazeLights(...)`.
- `components/battle/setup/map/MapQuickStart.tsx`, `BattleMapStep.tsx` (`quickStart`), `sections/ModeSection.tsx`, `lib/hooks/battles/setup/useBattleMapEditor.ts` (`replaceMap`).

### Тести
- `setup.test.ts`: `mazeSetupMap` дає `cols=rows=size`, `plainGrid`, `background: null`, `maze.walls` непорожні, `look` заданий, вихід на краю, усе досяжне (`allReachExit` з усіх клітинок форми); детермінованість за seed; `scatterMazeLights` ≤ count, у межах форми, без дублікатів.
- `useMazeSetup.test.ts`: зміна розміру → нова генерація з новим `cols/rows`; помилка генерації не міняє мапу.
- `MazeSetupPanel.test.tsx` / `ModeSection`: панель зʼявляється лише при активному режимі; quick start «Лабіринт» вмикає режим і плоску сітку.
- Сервер: створення бою з setup-лабіринтом проходить `battleMapSchema`; `start` розставляє героїв на клітинки всередині форми (наявний тест `placeMazeParticipants` + один інтеграційний на start).

### i18n
Перевикористати `battleDm.maze.title` (плитка quick start), ключі `battleDm.maze.generate.*` (поля), `maps.editor.art.lights`. Новий максимум 1 ключ (`battleDm.maze.setup.lamps` «Лампи: {count}»). Бюджет — як у (b).

### Ризики
- Превʼю setup (`BattleMap` без `SceneProvider`): `MapLayers` режиму може читати контекст сцени — превʼю має йти лише через `artScene` (тому `look` обовʼязковий); перевірити, що `MazeLayers` у setup не падає без провайдера.
- Збереження в бібліотеку (`SaveToLibraryButton`) з `maze` — бібліотека не зберігає поля режимів; кнопку для лабіринту приховати або попередити (перевірити поточну поведінку).
- `inlineMaxEdges` 7200 — 40×40 лабіринт ~2–3 тис. ребер, запас є.

## Порядок і межі для Sonnet
1. **(a)** — один імплементер: камера + `map-light` opacity. Не чіпає maze-код, крім `playerWindow` у `ui.tsx`.
2. **(b)** — два кроки одним імплементером: (b1) модель `paint` + сервер + `look-paint` + `paint-walls`; (b2) панель/пензель/світло + видалення діалогу. b2 залежить від b1.
3. **(c)** — після b (палітра); не змінює серверних мутацій.
Після кожного пакета: `pnpm cycles`, `pnpm exec tsc --noEmit` (один раз), eslint по змінених файлах, `pnpm test:related <files>`; наприкінці — `pnpm test:ratchets`, `vitest --changed=main '--project=!ratchets'`, `/simplify` (1 агент), Opus review, docs (`map-modes.md`: розділ «Вигляд» — `paint`, панель, `playerWindow`, setup), живий прогін.

## Статус реалізації

Реалізовано пакети (a), (b1), (b2), (c) + simplify. Відхилення від спеку: скруглені кути малюються через `beginPath` замість `Path2D`; світло в панелі йде через `tools.look.light`; у setup використано quickStart-плитку (`QuickStartTile`); `setSize` не додавався; у (c) нових i18n-ключів 0 (бюджет uk `[id]/battles` не збільшено). Не злито, не запушено; чекає живої перевірки й Opus review.
