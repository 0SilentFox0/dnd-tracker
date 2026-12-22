# Terrain painter

Малярський редактор місцевості: матеріали малюються пензлем у масках, штампи розкидаються, WebGL2 композитить усе й запікає у WebP. Ядро (частина 1) живе в `feat/terrain-painter`; режими світу/локації/бою (частини 2–4) і асети (частина 5) монтують його через контракт нижче. Спека — `docs/archive/superpowers/2026-12-17-terrain-painter-design.md`, плани — `docs/archive/superpowers/2026-12-17-terrain-painter-*.md`.

## Формат сцени

`TerrainScene` (`types/terrain.ts`, `v: 1`, міграції — `migrateTerrainScene` у `lib/utils/terrain/scene.ts`): `mode` (`world|location|battle`), `size`, `style` (`color|ink`), `seed`, `base`, `materials[]`, `masks[]` (URL PNG), `stamps`, `paths`, `labels`, `fx`, опційно `buildings` і `battle` (`cols`/`rows`, стіни, двері, світло, `cellOverrides`).

**Правило слота маски:** матеріал з індексом `i` лежить у масці `floor(i / 4)`, канал `i % 4` (`materialSlot`, максимум 16 матеріалів = 4 маски RGBA). Порядок `materials[]` = z-порядок шарів: більший індекс малюється вище. `masks[]` у сцені — лише URL останнього збереження; кількість шарів визначає живий `MaskSet`, а не довжина `masks[]`.

## Таблиця `terrain_art`

Один рядок на карту: `scene`, `scene_version`, `baked_url`, `baked_scene_version`, `anim_url`, FK `world_map_id` / `battle_map_id` (унікальні). SQL `CHECK`: рівно один з FK не null; `ENABLE ROW LEVEL SECURITY`. Міграція `20270114000000_terrain_art` написана вручну.

## Збереження і запікання

Сервіс — `lib/server/terrain/art-service.ts` (`getTerrain`, `saveTerrain`, `saveBattleTerrain`, `bakeTerrain`); різниця світ/бій — у `TerrainBinding` (`binding.ts`, `world.ts`, `battle.ts`). Сцену пишуть **лише** через `saveTerrain`.

1. Клієнт: змінені тайли масок → PNG → Storage (контент-адресні імена, `maskKey`), потім `PUT scene` з `expectedSceneVersion`.
2. Невідповідність версії → **409**. Рядок карти береться `FOR UPDATE` (`lockOwner`), тож save/save, save/bake і перший save серіалізуються.
3. Запікання в браузері → аплоад WebP (+ `anim_url`) → `POST bake` з `sceneVersion`. Якщо версія вже не актуальна — відповідь `{ stale: true }`, результат відкидається, нічого не пишеться. Ідемпотентно за `sceneVersion`.
4. Бій: `PUT` = `saveTerrain` + `saveMapTx` (похідна механіка, `ArtMapPatch`) в **одній транзакції**; механіка не залежить від успіху запікання. Bake бою перебудовує вхід збереження з заголовка + знімка, тож поля карти не губляться; `animUrl` перевіряється на належність кампанії, непотрібні фони чистяться `removeUnreferencedBackgrounds`.
5. Світ: bake в одній транзакції оновлює `terrain_art` і `WorldMap` (`imageUrl`/`width`/`height`), Pusher-подія. Aspect зберігається, маркери не зсуваються.
6. Роути: `app/api/campaigns/[id]/world/maps/[mapId]/terrain[/bake]` і `.../maps/[mapId]/terrain[/bake]` (бій). Чужа кампанія → 403/404 (`loadOwned`); URL масок і запеченого мусять бути зі сховища кампанії.
7. Клієнт: `lib/api/terrain.ts`, хуки `lib/hooks/terrain/` (`terrainKeys`, `useTerrainScene`, `useTerrainMasks`, `useTerrainSave`, `useTerrainBake`, `useTerrainEditor`). Save чистить кеш масок за збереженими URL і скидає `dirtyMasks`; успішний non-stale bake інвалідує запити карт бою/світу.

## Маски: DM-only, PNG без premultiply

Маски вантажаться лише в редакторі ДМ і **ніколи не віддаються гравцям**; гравці отримують запечену WebP і `anim_url` (≤ 512 px, `ANIM_MASK_MAX_PX`). Маска — RGBA PNG **без** премультиплікації альфи (канал = окремий матеріал, альфа теж дані). Canvas `toBlob`/`drawImage` премультиплікує й калічить низькі значення, тому в `lib/utils/canvas/terrain/png.ts` свої `encodeMaskPng`/`decodeMaskPng` (без canvas; декодер пише в звичайний `Uint8Array`), а `loadMaskSet` у `load-masks.ts` ними і читає. `image/png` додано до `WORLD_MAP_UPLOAD_TYPES` (для всіх світових аплоадів, див. відкладене).

## Рендерер і запікання

`lib/utils/canvas/terrain/`: `gl.ts` (WebGL2, `getGl2` → `null` без підтримки: редактор показує `NoWebgl`, перегляд працює), `shaders.ts` (шар матеріалу з текстурою, краєм `none|soft|coast|rock`, тінню; штампи), `uniforms.ts` (`buildLayerUniforms`; шар без текстури маски пропускається), `renderer.ts` (`createTerrainRenderer`; `dispose` не викликає `loseContext`, StrictMode-безпечно), `bake.ts`.

`bakeTerrainImage({ renderer, scene, masks, steps })`: `renderer.setScene(scene)` + оновлення масок → рендер у розмірі кроку → WebP (`encodeWebp`) → якщо більше ліміту, наступний крок. Кроки — чиста `bakeSteps` (`lib/utils/terrain/bake-size.ts`): світ — довга грань 4096/3072/2048 і ≤ 16 Мпкс (`WORLD_MAP_*`); бій — `bakeCellPx` з кроком ×0.75 до `BAKE.minCellPx` (32), ліміт `BAKE.maxBytes` 8 МБ. Усі кроки завеликі → `TerrainBakeTooLarge`. Текстури й штампи вантажаться в рендерер до запікання (штампи за шляхом варіанта, розмір натуральний × `s`, якір — низ по центру). Розмір маски: бій = розмір сцени, інакше довга грань 1024 (`defaultMaskSize`).

## Механіка бою

`deriveTerrainMechanics` (`lib/utils/terrain/mechanics.ts`) — єдиний шлях з масок у механіку; покриття клітинки — `cellCoverage` (середнє каналу по клітинці). Правила:

- матеріал із покриттям **> 50 %** дає свої прапорці; рівно 50 % або немає більшості → `base`;
- `cellOverrides` ДМ мають пріоритет (`'none'` = без механіки); ключі клітинок `x:y`;
- `blocks` → `blocked`, `blocksSight` → `sightBlocked`; `difficult`/`obscured`/`cover`/`damage` → `TerrainCell` у `map.terrain`;
- `kind`: `difficult` → `'difficult'`, `damage` → `'hazard'`, лише `obscured`/`cover` → `'feature'`; тултіп — ключі `battle.map.featureTitle.*`;
- похідні клітинки мають `origin: 'art'`; пересохранення замінює лише їх, ручні клітинки (`prevTerrain`) виграють; результат зливається з `deriveMechanics` і пишеться `saveMapTx`. Схема `lib/schemas/battles.ts` приймає `feature`, `origin`, `cover`.

### Бій: редактор, збереження, конвертація, генератор (частина 3)

- **Матеріали бою** — `lib/constants/terrain/materials/battle.ts` (`BATTLE_MATERIALS`, режим `battle`; `LEGACY_FLOOR_TO_MATERIAL` за кодом плитки map-art). Глибока вода й прірва `blocks`, мілка вода/бруд/завал `difficult`, лава `damage 2d10 fire`, висока трава `obscured`, туман `obscured`+`blocksSight`, `obstacle` лише `blocks`.
- **Конвертація** — `lib/utils/terrain/convert/from-map-art.ts`: найчастіший матеріал → `base`, до 16 інших → маски 16 px/клітинку (м'який край 2 px назовні, `hardEdges` вимикає); стіни/двері/світло/ambient → `battle.*`; `blocked` і підлоги штампів → `cellOverrides`, спрайти → штампи `legacy:<id>`. Невідомий код підлоги → `base`. Запис лише після «Зберегти».
- **Механіка** — `deriveTerrainMechanics` знає сітку (`grid`) і штампи (`STAMP_BLOCKING` + `footprint`); покриття: квадрат — `cellCoverage`, гекс — піксели всередині полігона (`battleCoverage`). Збереження: `buildBattleTerrainSave` (`compose-battle-save.ts`) → `composeArtSave` + `terrain`/`sightBlocked`; активні бої тримають закріплену `mapVersion`, тож пересохранення не рухає учасників.
- **Редактор** — `components/terrain/battle/`: `BattleTerrainEditor`/`BattleTerrainSurface` монтують ядро через `mount` (`extraTools` стіни/двері/світло/клітинка, `panels`, `overlay` із сіткою й підсвіткою механіки, `battleSave`, `ensureOwner`, `startDirty`). Легасі-арт зберігання відхиляє карти з `terrain_art` (409); `ArtPanel` для таких карт показує лише запуск масок. Після збереження хост перечитує карту (`useRefreshBattleMap`) і перебудовує чернетку.
- **Генератор** — `lib/utils/terrain/generate/battle/` (`randomBattleParams`, `generateBattleTerrain`): проходи легасі-генератора (`GenParams.variety`: октави, частки, множник штампів) дають клітинкові рішення, які растеризуються в маски через шумове викривлення (краї не квадратні); `isPlayable` (механіка + зв'язність) відкидає карту й пробує під-seed (≤ 8). Прев'ю й Accept беруть один і той самий результат (`useMapGenerator` → `draft.generated`).
- **Анімація** — `terrainAnimUrl` — PNG-маска `bakeAnimMask` (R будь-яка анімована, G вода, B лава; `animKindOf`, явний `material.animKind` має пріоритет над евристикою `pulse`); `TerrainAnimLayer` малює її на живій карті, світ читає R.
- **Стіни на запеченій карті** — терейн-запікання ставить `artBaked` + `terrainBaked` (заголовок мапи, `saveMapTx` опція `terrainBaked`): `WallsLayer` малює стіни/решітки живими, тоді як легасі-запікання (лише `artBaked`) малює їх у картинку. Оверлей редактора (`BattleOverlay`) завжди малює стіни, прорізи й світла з `battle.*`.
- **Ідентифікатори матеріалів** — `forest-floor`, `snow`, `swamp`, `tundra` визначені один раз у `world.ts` з `modes: ['world','battle']`; бойові сім'ї підлоги їх пропускають, `LEGACY_FLOOR_TO_MATERIAL` вказує на ті самі id. Тест `catalog.test.ts` зливає всі набори.
- **Легасі-штампи** — `legacy:<id>` (штамп map-art за id або спрайт заблокованої клітинки) резолвиться `stampImage` у файл + розмір у клітинках; редактор і запікання малюють їх тим самим атласом.
- **Збереження** — `getSaveBase` читає свіжу копію мапи з сервера (`useFreshMapSaveBase`), не чернетку хоста; `battleSave` може бути асинхронним. Збереження терейну скидає `gridOffset` старої картинки й ставить `backgroundCols/Rows` під запечену картинку. `cellOverrides` мають пріоритет над блокуванням штампів. Активний бій, пов'язаний із новою версією мапи (`record-map.ts`), покладається на закріплену `mapVersion`; окремого engine-тесту перепідключення немає. Старі `terrainAnimUrl` лишаються, поки на них посилається заголовок, версія чи сцена (`removeUnreferencedBackgrounds`).
- **Хост-правки** — відкрити редактор масок можна лише коли чернетка мапи/легасі-арту збережена (`host.dirty`); панелі `background`/`edges` для мапи з терейном приховані (лишається `cells`).

## Порядок малювання (I8)

Пензель матеріалу (`lib/utils/terrain/mask/brush.ts`, режим paint) додає суму до каналу матеріалу **і віднімає її з каналів із більшим індексом** у тому ж дабі: намальований матеріал стає видимим, а нижчі канали лишаються підкладкою. Тому `useTerrainEditor.paintAt` знімає знімок і бруднить усі маски від намальованої й вище. Стирання чіпає лише свій канал. Undo/redo — тайлові діфи (`mask/tiles.ts`, `TILE = 64`) у `createHistory` з бюджетом 64 МБ.

## Контракт монтування редактора

`TerrainEditor` (`components/terrain/editor/`) приймає `owner?`, `mode`, `initialScene`, `initialMasks?`, `mount?: TerrainEditorMount`, `onClose`. Режими розширюють його лише через `mount`, ядро не патчать:

- `extraTools[].onPointer(phase, point, api)`, `toolPanel`, `stylePanel`, `toolbarExtras` (вузол або render-функція; `toolbarExtras` лишено в типі, але режими його більше не використовують) отримують `TerrainEditorApi`: актуальна `scene`, `maskSet`, активний `tool`, `updateScene(patch, { undoable? })` (за замовчуванням пише крок undo);
- `overlay(api, { size })` малює шар над полотном (той самий бокс, `pointer-events: none`, перемальовується разом із редактором); `size` — розмір сцени, тож `<svg viewBox>` у одиницях сцени збігається з полотном;
- **Правка масок з інструмента режиму** — лише через `api.beginMaskEdit()`: `write(area, fn)` знімає тайли під `area` (усі маски або `masks`), виконує `fn(maskSet)`, бруднить маски для збереження й перемальовує; `commit()` пише **один** крок undo. `api.ensureMaterial(id)` дає індекс слота (додає матеріал/маску) або `-1`, коли зайнято всі 16 слотів; палітра тоді блокує нові матеріали з підказкою.
- Шляхи `scene.paths[]` (`road`/`wall`) малює рендерер штрихами (обвідка + ядро, `path-strokes.ts`, палітра матеріалу шляху або дефолт за видом, обидва вигляди); `river` лише маскою.
- `battleSave({ scene, masks, coverage })` викликається під час збереження й будує `BattleMapSaveInput` зі **свіжої** `mapVersion` (bake її збільшує);
- `startDirty` вмикає Save до будь-якої правки (згенерована, ще не збережена сцена);
- `ensureOwner(): Promise<TerrainOwnerRef>` створює карту при першому збереженні, якщо `owner` не передано;
- `onSaved(record)` — після кожного успішного збереження, до запікання; `onClose` — лише після запікання.

`toolPanel` — вміст лівої панелі для активного `api.tool` (режим сам повертає потрібне; панель під заголовком інструмента), `stylePanel?` — права панель «Стиль карти» (закрита за замовчуванням, клавіша `Y`, кнопка в шапці зʼявляється лише коли вона є). `TerrainToolDef.group` (`terrain|objects|lines|atmosphere|text|erase`, порядок груп — `TOOL_GROUPS`) визначає групу в стрічці, `hintKey?` — однорядковий опис у заголовку панелі інструмента; `onHover` — окремий необов'язковий метод `TerrainToolDef`, див. нижче.

## Оболонка редактора (план A, `feat/terrain-painter`)

Спека — `docs/archive/superpowers/2026-12-18-terrain-rework-design.md` (частина A), аудит — `2026-12-18-terrain-rework-audit.md`, план — `docs/archive/superpowers/2026-12-18-terrain-rework-a-shell.md`.

- **Viewport** (`lib/utils/terrain/viewport.ts`, чисті функції `fitViewport`/`zoomAt`/`panBy`/`clampViewport`/`toScene`/`zoomLimits`; хук `useTerrainViewport`): `zoom` = backing-пікселі полотна на одиницю сцени (та сама одиниця, що `TerrainView.zoom`), тож рендерер, оверлей і курсор рахують від одного числа. Межі: min = `min(fit, dpr) * 0.5`, max = `4 * dpr`; backing обмежений `MAX_BACKING_PX = 3072` (cap множить dpr). Pan — середня кнопка або Space+ЛКМ, **не** під час активного штриха (`strokeActive`); `clampViewport` тримає центр сцени в межах полотна. Поки користувач не зумив, зміна розміру/dpr перераховує fit; після зуму — зберігає центр. Клавіші `0` (fit) і `1` (1:1) живуть у редакторі, не в хуку. Колесо — нативний `passive: false` листенер.
- **`TerrainCanvas`** (`components/terrain/editor/`): суцільний фон, pointer-події (`down/move/up/hover`), `BrushCursor`, `ZoomControls`. **Оверлей режиму** — той самий вузол у боксі розміру сцени з CSS `transform: translate(-view*cssScale) scale(cssScale)` (`cssScale = zoom / dpr`), тож `<svg viewBox>` у одиницях сцени збігається з полотном при будь-якому pan/zoom.
- **Кільце пензля** (`BrushCursor`): діаметр = `2 * brush.size * cssScale` (даб малює радіусом `brush.size`); пунктир — для стирання; приховане під Space і для `extraTools` (`cursor = null`).
- **`TerrainToolDef.onHover(point | null, api)`** — окремо від фаз `onPointer`: hover не має down/up і не повинен писати історію чи бруднити маски; `null` = курсор залишив полотно. Викликається лише для активного `extraTool`; інструменти режимів (будівлі, світло) малюють превʼю без хаків у фазі `move`.
- **Ізоляція клавіш** (`lib/utils/terrain/editor-open.ts` + `useEditorKeys`): `markTerrainEditorOpen()` — лічильник відкритих редакторів, `isTerrainEditorOpen()` читають **листенери сторінок** (battle `useActionHotkeys`/`useHudVisibility`, world `useViewHotkeys`/`useMapDrawing`/`useRemoveMarker`, `MapWorkbench`, `ArtStampsLayer`) і виходять рано. Новий сторінковий hotkey-листенер, що може жити під редактором, **мусить** перевіряти прапор. Редактор слухає `keydown` у capture і `stopPropagation` лише для клавіш, які `handle` обробив (Esc, Ctrl+Z, інструменти, `0`/`1`); решту (Space-pan, Radix-клавіатура, введення) не ковтає. Ігноруються `isTyping`, власні `listbox/menu` і чужі `dialog/alertdialog/popper`. **Фокус:** при відкритті фокус на корінь редактора; `focusin` ззовні повертає його, крім власних попапів і чужих шарів; при закритті фокус повертається на попередній елемент, якщо він ще в DOM. Перший hotkey одразу після відкриття з діалогу генератора може губитись (фокус ще в Radix).
- **Підтвердження скасування:** Esc/Cancel при `editor.dirty` показує `useConfirm` («Discard»); під час збереження/запікання закриття заблоковане (`busy`).
- **Вхід на сторінці світу** (`TerrainEntryHostProvider` у `lib/hooks/terrain-location/TerrainEntryHost.tsx`, `TerrainEntryOutlet` у `components/terrain/location/`, обидва на `dm/world/page-client.tsx`): сесія редактора живе на рівні сторінки, тож закриття панелі/діалогу, що її запустили, редактор не розмонтовує. `start(args, kind)` ігнорується, поки сесія активна; `end()` — при закритті. `useTerrainEntryHost` (запуск) і `useTerrainEntrySession` (outlet) вимагають провайдера. Діалог «Нова карта» — у списку карт. Вкладена карта (є `parentMarkerId`) може бути регіоном (`mode: 'world'`, генератор світу зі стартовим масштабом «Регіон») або поселенням (`'location'`): сегмент `NestedMapModeToggle` над «Намалювати/Згенерувати», режим — `useNestedEntryMode` (збережена сцена > вибір > іконка батьківського маркера `SETTLEMENT_MARKER_ICONS`: замок/місто/село → поселення, інакше регіон); `useTerrainEntryFlow` приймає явний `mode`. Сервер режиму карти не обмежує: `saveTerrain` валідує лише сцену.
- **Прев'ю генератора** (`lib/utils/canvas/terrain/preview.ts`, `renderTerrainPreview`): справжній рендерер на offscreen-полотні, а не CPU-набросок. Кеш зображень спільний між викликами, але **GL-текстури — свіжий `Set` на кожен рендер** (текстури належать одному GL-контексту). Рендерер `dispose` + `WEBGL_lose_context.loseContext()` у `finally` (інакше витік контекстів); без WebGL2 або при винятку — `fallback`; `cancelled()` скидає застарілі рендери (результат `1×1`).
- **Розкладка** (`MapEditorShell`): шапка = ✕ + назва (`mount.mapName`) + чип режиму · стрічка (`TerrainToolbar`: `HudToolbar framed`, групи за `TOOL_GROUPS` у `role=group` з волосяною лінією, `HudToolTile compact-key` з хоткей-кутиком) · undo/redo · `HotkeyPopover` (`?`) · кнопка «Стиль карти» (`Y`, лише коли є `stylePanel`) · Cancel/Save. Зліва `aside` `w-[300px]` без акордеонів: `ToolPanelHeader` (іконка, назва, kbd, hint) + матеріали (`MaterialPalette`, лише для `material`) + `mount.toolPanel` + пензель (`BrushOptions`, core-інструменти). Праворуч `StylePanel` 320px (≥1280 у потоці, менше — `SideSheet`), відкритість — `useMapEditorUi` (`createStorageFlag('terrain-style-panel')`, за замовчуванням закрита); далі `TerrainCanvas` із `ZoomControls`.
- **UX редакторів (2026-12-19):** `useMapEditorUi` віддає `layout` (`wide` ≥1280 | `desktop` ≥1024 | `tablet` ≥640 | `phone`). `wide`: три колонки; `desktop`: «Стиль карти» — `SideSheet`; `tablet`: ліва панель — `SideSheet side="left"` (кнопка в шапці, стрічка скролиться горизонтально); `phone`: шапка (✕, назва, Стиль, Save), стрічка — нижній док, опції — нижній лист із «підглядом» (`max-h-24`, розгортається до `55vh`). Листи рендеряться умовно від `layout`, тож зникають при зміні брейкпоінта й розмонтуванні редактора (тест `MapEditorShell.test.tsx`). Перемикач малювати/стирати — один `PaintEraseSwitch` для поселень і світу. Картки стилів світу — статичні кадри (див. «Реліз епіку»); плитки ґрунту поселень річка/дорога — смуга по діагоналі, гавань — з причалом (`swatches.ts`); згорнута група палітри показує до 4 мініатюр (`GroupedPalette.renderPreview`). Заголовок редактора світу бере назву карти з `flow.args.name` (`mount.mapName`).
- **Відкрито:** мініатюри палітри показують текстури спільних core-матеріалів (Grass = sand, Dirt = planks, Water зелена, Ocean sand) — зачіпає й бій; дублікат `grass` у палітрі світу (замінюється в частині B); на сторінках, що не хостять редактор, `BattleLogButton` (L), `QuickAttackCard` (Enter), `usePinGesture` (Escape) прапор не перевіряють.

## Локації

Вкладена карта маркера (`parentMarkerId`) відкривається в режимі `location` (`SettlementEditor` через `TerrainEditorMount`, `mode: 'location'` у `useWorldTerrainFlow`); вибір редактора й генератора — `useTerrainEntryFlow` (`lib/hooks/terrain-location/`), генератор вантажиться ліниво (`useLocationGenerator.load`). Прототип-еталон — `terrain-src/world-proto/location.html`; генератор повторює його дослівно (RNG, числа, порядок викликів), відхилення записані в ledger епіка C.

### Модель

- `scene.settlement` (`Settlement`, `types/terrain.ts`, `settlementSchema` у `lib/schemas/terrain.ts` з `TERRAIN_LIMITS.settlementItems/settlementPts`) — єдине джерело істини: будинки, ділянки, дороги, поля, мур із вежами й брамами, ріка/берег/ставки, пристані, мости, дерева, декор, ятки, картуш. Старе `scene.buildings` і SDF-прохід будівель прибрано.
- Одиниці: модель живе в «одиницях поселення» su (піксель прототипу), `w,h` у su; рендер множить на `k = scene.size.w / settlement.w` (`settlementScale`). Інструменти переводять точку сцени в su діленням на `k`. Вкладена карта має аспект 7:5; розмір — довга грань «Малий 1000 / Середній 1400 / Великий 2000» su (`settlementSize`).
- Округлення при серіалізації: координати до 0.1, а `a, ps, j, tone, ht` до 0.001 (інакше ламаються кути й `ps`).
- Генератор `generateSettlement` (`lib/utils/terrain/generate/settlement/`: `context`, `water`, `village`, `town`, `wards`, `specials`, `stalls`, `trees`) — чистий і детермінований від `seedKey|protoType` і `W×H`; golden-тести перевіряють збіг із прототипом (10 сіл і 28 моделей усіх типів: хутір, село, містечко, місто, столиця). Той самий seed-рядок у прототипі й застосунку дає ту саму модель. Хутір ≤ 0.75×село + 2 (відхилення від плану 0.5); спецоб'єкти поза картою відфільтровуються; крайній аспект 3:1/1:3 перевіряється тестом.

### Два вигляди

Вигляд — `scene.stampLook` (`'schematic' | 'painted'`, те саме поле, що в світу; схема дозволяє його для `location`, відхиляє для `battle`). Модель, генератор, валідація, інструменти, маски ґрунту, вода й анімаційна маска **спільні**; різниться лише художник `paintTop` (і палітра ґрунту в `paintBase`).

- **Схема** — вигляд прототипу згори (top-down): дахи з тінями, мур із круглими вежами, поля, пристані.
- **Мальований** — планометрична коса ¾ проєкція: план незмінний, вертикалі йдуть угору на `liftSu(ht) = ht·HT_SU·OBLIQUE_LIFT` (`HT_SU = 14`, `OBLIQUE_LIFT = 0.7`); видимі південні стіни з процедурними фасадами/вікнами, підняті площини дахів, мур різаний на сегменти ≤ 40 su, «стоячі» об'єкти одним списком, відсортованим за `y` основи (`standingList`). Світло NW (`LDIR` прототипу). Хіт-тест і примара — за силуетом (основа ∪ основа − підйом, `pickStanding`), найближчий до глядача — більший `y` основи.
- Типовий вигляд **нового** поселення — мальований (`DEFAULT_SETTLEMENT_LOOK`); сцени без `stampLook` (старі) читаються як «Схема». Стиль `ink` (пергамент) малюється завжди схематично (`renderLookOf`).
- Перемикач у редакторі (`SettlementLookSwitch`) — `updateScene(..., { undoable: false })`: не додає кроку undo, не змінює `settlement` (те саме посилання), нічого не зсуває. Запікається вибраний вигляд.
- Спрайти `st-*` (дерева, реквізит, човни, вітряки): `SPRITE_FOR` мапить об'єкт на `st-*`, варіант стабільний за `id % variants`, якір — низ-центр основи, човни лише дзеркаляться. Якщо `STAMP_CATALOG` не має `st-*` (`has() = false`) — процедурний фолбек (дерева, реквізит, вітряки, човни, пристані прототипу, піднятий у косу проєкцію). Станом на C у каталозі спрайтів немає — малюється фолбек; ассети замовлені через `REQUEST-settlement-sprites.md`.

### Рендер

`TerrainRenderer` для `mode: 'location'` делегує в `SettlementPass` (`lib/utils/canvas/terrain/settlement/pass.ts`): (a) GL-вода — фрагментний шейдер прототипу дослівно (`water-shader.ts`), текстури води/течії будуються на CPU в su (`water-tex.ts`); (b) Canvas2D-вміст (`paintBase` → `paintTop`, вода вирізана `destination-out`) кешується в позаекранному полотні (`contentRes = min(2, 4096 / max(W,H))` px/su) і вивантажується як premultiplied-текстура; (c) віньєтка прототипу. `paintBase` перемальовується лише при зміні «базових» колекцій (поля, дороги, ділянки, площі, ріка, берег, ставки, замок, ятки, стиль, ґрунт), `paintTop` — на кожну зміну. Різкість: якщо `zoom·k > contentRes·1.25`, через 150 мс без змін виду видима область перемальовується (`sharp.ts`, `needsSharp`/`visibleRectSu`). Фолбек без `ctx.filter` (`filter.ts`): тіні — одноколірні, розмивається лише альфа. Запікання (`readPixels`) малює вміст заново в роздільності кроку, вода — з `time = BAKE_TIME`. Пензель ґрунту (C6): маски матеріалів локації (`cobble`, `road-dirt`, `plaza`, `garden`, `field`; вода — `river`, `harbor-water`) дають `groundAlpha` з м'яким шумним краєм між ґрунтом і полями (`ground-masks.ts`).

### Анімація води для гравців

Формат анімаційної маски: `A = 150` (колір) / `A = 50` (ink), `animFormatOf` → `kind: 'settlement'`; R = вода мінус мости/пристані/човни, G/B = течія, ≤ 512 по довгій грані (`settlementAnimMaskPixels`). Гравець бачить запечену картинку з шаром `SettlementAnimLayer`/`createSettlementAnimRenderer` (CPU-розмиття R із sigma у пікселях маски).

### Редактор

- Інструменти (`useSettlementTools`, `settlementTools.ts`): `settlement-place` (палітра, `initialTool`) і `settlement-erase`; ядро — лише `material` (`T`) і `eraser` (`X`) через `coreTools`/`coreHotkeys`. Світових інструментів ріки/дороги в локації немає: дорога — пункт палітри, вода — пензлем ґрунту.
- Палітра (`PALETTE`, `SettlementPalettePanel`): житло (мікс, мала/велика/Г-подібна хата, садиба), громада (таверна, кузня, крамниці, колодязь, церква, собор, храм, ринкова зала), укріплення (вежа, мур, замок), вода (вітряк, водяний млин, пристань), дорога, дерево. Мініатюри рендеряться справжнім художником (`renderSettlementSwatch`, кеш за `style+look`).
- Постановка: `makeBundle` → `validate` (причина відмови: `edge`, `occupied`, `water`, `road`, `field`, `wall`, `tree`, `needWater`) → `commitBundle` (id перепризначаються). Примара — `SettlementGhostOverlay`/`drawSettlementGhost`: зелена/червона обвідка основи, у мальованому ще й піднятий будинок з `globalAlpha .65`; причина відмови показується в статусі. `Alt` ставить попри причину, крім `needWater`. Груповий мазок («Хати (мікс)», режим «Група») зрізає дерева й скасовується **одним** `Ctrl+Z` (`updateScene(..., { before })` на відпускання; під час мазка `undoable: false`). Мур — перетяг із прилипанням до веж, дорога — шлях із точок кожні 6 su, пристань — перетяг до берега. Гумка: клік (мальований — за силуетом, найближчий до глядача) або радіус (`eraseAt`, r = brush/2 у su). Клавіші `R`/`V`/`G`/`Esc` — `mount.onKey`.
- Генератор у діалозі: тип (хутір…столиця), seed, стиль (колір/ink), розмір, прапорці «мур», «ріка», «узбережжя», «лише ландшафт»; «Інший варіант» міняє seed, прев'ю — справжнім рендерером.

### Відомі обмеження (C)

Спрайтів `st-*` ще немає (фолбек); мальований вигляд: стіни/човни/пристані простіші за референс (`ref-oblique-*`), без скель/плато; компас у прев'ю діалогу завжди «N» (мітки не прокинуті в `renderTerrainPreview`); час `paintTop` у мальованому не заміряно. Повний перелік — ledger `.superpowers/sdd/2026-12-19-terrain-c/progress.md`.

## Світ (план B)

Монтується в редакторі світу: `useWorldTerrainFlow` (`lib/hooks/terrain/`) + `WorldTerrainEditor` (`components/terrain/world/`) через `TerrainEditorMount`; кнопки «Намалювати» / «Згенерувати» — у `NewWorldMapDialog` і `WorldMapSettings`. Flow узагальнений (`mapId?`, `parentMarkerId?`, підставний `generate` і діалог), щоб локації перевикористали його для вкладених карт.

- **Матеріали** `lib/constants/terrain/materials/world.ts` (океан, озеро, суша, `forest-floor`, `tundra`, `snow`, `swamp`; решту біомних матеріалів прибрано — світ малює канали `WORLD_CHANNELS`, а не палітру матеріалів; `lake` лишився для ріки `PathTool`, `land` — база сцени); `grass/dirt/stone/water/deep-water` приходять із ядра. Палітра може мати >16, у сцені — максимум 16 (`ensureMaterial` → `-1`, палітра блокує нові з підказкою).
- **Інструменти** (`R` ріка, `D` дорога; `T`/`F` не підключені, див. відкладене): фабрики `createPathTool/createLabelTool`; правка масок лише через `api.beginMaskEdit()` (undo, dirty). Ріка пише канал `lake` зі звуженням (`rasterizePath`, `catmullRom` у `lib/utils/terrain/paths/` — загальні, їх бере й частина локацій), дорога лише дані в `paths[]` і штрих у рендерері (`path-strokes.ts`). fx-канали виділяються з кінця (слот 15 вниз); `ensureMaterial` їх не займає.
- **Генератор** `lib/utils/terrain/generate/world/`: висоти (fBm + суходіл за `worldScale`: ×1 один материк, ×2 материк + острови, ×3 1-2 континенти + архіпелаги, ×4 чотири континенти; `calibrateLand` зсуває висоти до цільової частки суші, `landmassStats` у `metrics.ts` перевіряє розміри), клімат (широта, вітер, орографія), біоми за таблицею Віттекера без rank-transform, `soften.ts` (м'які переходи через "over"-альфи, суша лишається непрозорою), ріки через priority-flood (кожна ріка завершується в морі/озері/іншій ріці, висота вздовж ріки не росте), штампи через `scatterStamps` (`footprint` каталогу — частка довшої сторони сцени, `scatterStamps` приймає `size`): `mountain`/`mountain-snow`/`volcano`/`tree`/`pine`/`palm` за біомом і температурою. `structuralMetrics` + тест різноманітності (20 seed-ів, ≥95% пар). Підвантажується ліниво (`lazy.ts`).
- **Збереження нової карти:** `ensureOwner` спершу вантажить маленький placeholder і створює `WorldMap` (PUT сцени потребує наявної карти), результат мемоїзується — повторні/конкурентні збереження не створюють другу карту; перший bake підміняє картинку й розмір, сервер видаляє placeholder. Наявна карта: aspect `width/height` зберігається (маски: довша сторона 1024, сцена 4096); генерація над наявною картою питає підтвердження.
- **Версія й заміна:** flow сидить кеш `terrainKeys.scene` записом сервера (`fetchQuery`) перед відкриттям/генерацією, тож `expectedSceneVersion` береться з нього; `useTerrainSave` вирішує «маска збережена» за URL власної сесії (`lastSaved`), не за кешем. «Намалювати» поверх завантаженої картинки й «Згенерувати» поверх наявної карти питають підтвердження (оригінал після збереження видаляється зі сховища). Файли масок/anim чистяться при видаленні піддерева, при застарілому bake і кроном `sweepAllOrphanTerrainFiles` (24 год).
- **Перегляд:** `GET world/view` додає `map.animUrl` (лише публічне, і лише коли `bakedUrl` збігається з `imageUrl` карти — після заміни картинки вода не грає); `AnimatedWaterLayer` накладає воду поверх картинки (маска води з RGB → alpha, `prefers-reduced-motion` = один кадр, без WebGL2 — лишається картинка). Маски гравцям не віддаються.
- **Файли:** PNG-маски й anim — `kind: 'terrainMask'` у `<campaign>/terrain/` (PNG дозволено лише для них); повторний bake видаляє попередні anim і картинку.

## Межі файлів для частин 2–5

Частини 2–4 **не змінюють** спільні файли ядра (`types/terrain.ts`, `lib/utils/terrain/{scene,mask,mechanics}`, рендерер); потрібна зміна — окремий коміт `core:` у `feat/terrain-painter`.

| Що | Де |
|---|---|
| Набір матеріалів режиму | `lib/constants/terrain/materials/{world,location,battle}.ts` |
| Генератор | `lib/utils/terrain/generate/<mode>/` |
| UI режиму | `components/terrain/<mode>/` |
| i18n | `terrain.<mode>.*` у `messages/*/terrain.json` |
| Асети (частина 5) | штампи `public/assets/terrain/`, маніфест `stampManifestSchema` (`lib/schemas/terrain.ts`), `STAMP_DATA` |

## Відкладене

- **Аплоад PNG:** звужено схемою до `terrainMask`; mime-типи самого бакета ще містять `image/png`.
- **Штампи бою → `blocked`/`sightBlocked`:** поки не живлять механіку, частина 3.
- **Route-scope allowlist** `terrain` лишається лише для `[id]/dm/maps*` (бій, частина 3); для `[id]/dm/world` прибрано — редактор світу змонтовано.
- **Міграція** написана вручну (локальна БД дрейфувала) — перед пушем у `main` один раз прогнати на чистій БД.
- **StrictMode:** життєвий цикл рендерера перевірено побудовою, тест подвійний виклик ефекту не відтворив — підтвердити наживо в dev (частина 2).
- GL наживо не запускався: рендер, шейдери й швидкодія масок 1024 px × 4 шари перевіряються в частині 2.
- **Підписи (`T`) і ефекти (`F`) світу:** `scene.labels` малюються (інструмент підпису є в редакторі світу, див. «Світ: вигляд атласу»); `scene.fx` ніхто не рендерить, інструмент ефектів не підключений.
- **Типи штампів світу** (`WORLD_STAMP_TYPES` у `generate/world/stamps.ts`) = категорії каталогу; збережені сцени зі старим типом `forest` не рендеряться (каталог його не знає).
- **Генерація світу** виконується в основному потоці (прев'ю і повна); Worker — пізніше.
- Штампи: 16 категорій × `color`/`ink` у `public/assets/terrain/stamps/`; каталог збирає `pnpm terrain:stamps` (папки + `stamps/meta.json`), інструменти — `scripts/terrain/stampgen/`; відбір — `docs/research/terrain-painter-spike/stamp-decisions.md`; дахи — `public/assets/terrain/textures/roof-*.webp`.

## Світ: ґрунти, стилі автоштампів, розміри (план B, 6h)

- **Канали світу** (`WORLD_CHANNELS`, 21 канал у 6 масках): до водних додано `badlands`, `ash`, `steppe`, `glowmoss`, `crystal`. Старі сцени з 11/16 каналів оновлюються на місці (`normalizeWorldScene`, маски добиваються `padWorldMasks`). Ліміти схеми: світ — 24 матеріали / 6 масок, локація й бій лишаються 16 / 4.
- **Ґрунти = справжні текстури.** Усі ґрунтові текстури (`WORLD_GROUND_LAYERS`, 18 шарів 1024²) лежать в одному `sampler2DArray` `uGround` (`world/ground-array.ts`, mip, REPEAT, відсутній шар = сірий); у шейдері індекс шару — літерал. Розмиття канальних масок упаковане у 6 RGBA-цілей (`fields`, `biomeA/B/C`, `fx` — crystal у `fx.a`, `water`); у базовому шейдері 8 семплерів (бюджет 16). Пріоритет (останній перемагає): grass < savanna < steppe < jungle < swamp < desert < badlands < ash < volcanic < glowmoss < crystal < snow. Вулканічна земля має яскравість ≥ 0.55 від трави (множник у шейдері). Світний мох і кристали мерехтять лише в анімаційному проході (`uAnim`), у запіканні їх нема. Генератор лише злегка: холодно-сухо → steppe, спекотно й дуже сухо → badlands, схили вулканів → ash; glowmoss/crystal ним не пишуться.
- **Ефекти світу (6):** blizzard, hell + fog, storm, sandstorm, arcane (канали 22–25, маска 7). Розмиття: нові чотири в цілі `fx2` (7-ма RGBA), `fx` лишився (blizzard, hell, lagoon, crystal). GLSL нових — `world/fx2-glsl.ts` (`fx2Accum`, `fxAll` = `fxAccum` + `fx2Accum`), усі множаться на `uAnim` (у запіканні вимкнені). Анімаційна маска — PNG подвійної висоти: верхня половина як раніше (A = маркер 220/120 + scale−1), нижня R=fog G=storm B=sandstorm A=arcane; старі маски 200/100 читаються як 2-ефектний шар (`AnimFormat.fx2 = false`).
- **Формат анімаційної маски v3 (240/140):** три секції однієї висоти — база, fx2, і третя з R = «спокійна вода» (`max(deep, ice)`, кільця хвиль над нею гаснуть як у редакторі). A = 240/140 + scale−1, **+4** = painted-вигляд (`stampLook`): тоді гравцький шар малює атласний колір хвиль (`WAVE_COLOR`, без блисків), а `fx2Land` підсилює шторм/піщану бурю над сушею. Хвилі — спільний `GLSL_WAVES` (`waves4`) для редактора, річок і `WORLD_ANIM_FS`. Старі маски 220/120 і 200/100 читаються як раніше (calm = 0, schematic). Помилку компіляції шейдера видно в консолі: `[terrain] world anim shader`.
- **Автоштампи**: `scene.stampLook` (`painted` за замовчуванням, відсутнє = painted | `schematic`). `painted` бере зображення каталогу (`tree`, `pine`, `pine-snow`, `tree-dead`, `mountain`, `mountain-snow`, `mountain-range`, `hill`; усі варіанти вантажить `loadTerrainAssets`), `schematic` — процедурні спрайти. Вибір категорії — `pickCarpetCategory` (`carpet-sets.ts`); розмір — `baseScale` каталогу, поділений на `worldScale`. Розміри зображень painted — `paintedRefSize` (`lib/constants/terrain/painted-density.ts`).
- **Пензлі й ширини відносно карти**, не від масштабу світу: радіус пензля `[довга грань/400, /12]`, типово `/60`; ріка `[/1200, /120]`, дорога `[/1600, /250]`.
- **Ручні символи (замки, міста…)** не множаться на `worldScale` взагалі: їхній розмір — частка довгої грані сцени (`baseScale`), однакова на ×1…×4. Це читабельніше за правило `1/sqrt(worldScale)`, тож його не вводили.

Painted world stamps are graded in the stamp shader (desaturate, pull toward the biome tint sampled from the blurred masks in `settle`, compress contrast) and get a contact-shadow pass before the stamps (`stamp-draw.ts`); schematic sprites and non-world scenes are untouched. Category choice is `pickCarpetCategory` (`carpet-sets.ts`; `wm-*` names in `painted-pick.ts`), graded at 0.4. Autumn tree variants are classified by hue at load (`variant-tone.ts`) and used only on grass/savanna.

## Світ: вигляд атласу (план B2)

Референс — `ref-world-atlas.png`; спека `docs/archive/superpowers/2026-12-18-terrain-atlas-look-design.md`. Числа лише в `lib/constants/terrain/atlas.ts` (`atlasDefines()` вставляє їх у GLSL), палітра **лише світла**; кольори моря — зафіксовані (не змінювати).

- **Канали й маски:** `WORLD_CHANNELS` = 29 каналів у 8 масках (до 25 додано `hills` і `cloud`, далі `necrotic` і `cave`); старі шари з 11/16/21/25/27 каналів читаються на місці (`LEGACY_WORLD_CHANNEL_COUNTS`, `padWorldMasks` добиває 8-му маску). Ліміти схеми світу: 32 матеріали / 8 масок.
- **Одиниці:** розміри штампів, пензлів і візерунків — частка довгої грані сцени / `uPxScale`, а не пікселі екрана; кадр і запікання дають однаковий результат.
- **Прохід рендерера (`world/pass.ts`):** розмиття масок (`blur-pass`) → `settle` (автоштампи, відносні кольори біомів) → прохід рельєфу → базовий `WORLD_FS` (`uLook > .5` = атлас, інакше старий вигляд) → штампи з контактною тінню → ріки → підписи (2D-канва, перемальовуються лише при зміні підписів/виду) → ефекти `WORLD_FX_FS`.
- **Рельєф:** `lib/utils/terrain/world/relief.ts` будує поле висот із масок (`mount`, `hills`; хребет по осі мазка), `relief-pass.ts` — `uHeight` (16 біт у RG) і `uShade` (освітлення/схил, `.a` = схил), м'яка відкидна тінь. У пергаменті `uShade.a` дає штрихування схилів, `cloud` — пунктир хмар (лише при `uLook > .5`).
- **Хмари** запечені в базовий прохід (`cloudDen` у `atlas-glsl.ts`, канал `cloud` у `uRelief0.g`) і не рухаються, тож шар гравця не дублює їх.
- **Ріки:** окремий шар `river-layer.ts` (смуга за `catmullRom` + `riverWidths`, шейдер води `ws` з тими самими `GLSL_ATLAS_WATER`); `river-cover.ts` додає покриття річок в анімаційну маску гравця, щоб вода текла й там, де маски немає.
- **Підписи:** `scene.labels` малюються гравірованими літерами (`labels.ts`) у кадрі й запіканні; інструмент підпису є в редакторі світу.
- **R2 (косий підйом):** код є (`lift.ts`, `lift-glsl.ts`, `liftGround`), але `DEFAULT_LIFT = 0` — вимкнено до рішення за виміром кадру.
- **Ґрунти:** `uGround` — масив 512² (було 1024²) у бюджеті GPU; палітра матеріалів світу не показується.
- **Символи:** `wm-*` штампи атласу використовуються, коли вони є в каталозі; інакше — запасні (`painted`/схематичні).

## Світ: вигляд Inkarnate (B3)

Референс — `ref-inkarnate-arturia.webp`; спека `docs/archive/superpowers/2026-12-19-terrain-look-inkarnate-design.md`, план `docs/archive/superpowers/2026-12-19-terrain-b3-inkarnate.md`. Лише для `stampLook: 'painted'` (схема, бій, локація не змінені). Числа — `lib/constants/terrain/atlas.ts`; регіон «крон» B2 (`ATLAS_CANOPY`, `FOREST_EDGE`, `canopy-glsl.ts`, `ATLAS_MASSIF`) прибрано повністю.

- **Килими штампів:** ліс, гори, пагорби й фон біомів — щільні килими окремих штампів у painter's order, а не окремі дерева/хребти. Ядро — чиста `carpetScatter` (`lib/utils/terrain/world/carpet.ts`): гекс-сітка з клітинкою за `ATLAS_CARPET.overlap*`, прийняття за розмитим полем (`lo/hi`), розмір від краю до ядра, кластери на краю (`clusterK`), детермінований RNG за `(gx, gy, salt, seed)`. Розмір килима ділиться на `√worldScale`; `carpetBudget` піднімає клітинку, щоб не перевищити `maxStamps` (30 000).
- **Набори за біомом:** `carpet-sets.ts` (`CARPET_SETS`, `pickCarpetCategory`, `CARPET_CATEGORIES`); ваги й щільності — `ATLAS_CARPET.sets`. Відсутня категорія каталогу → ланцюг запасних (`pine-snow`→`pine`, `jungle-tree`→`palm`→`tree`, `wm-*` двійник) → `null`; `tree-top`/`bush-top` килим не повертає. Нові категорії — лише через `has(catalog, cat)`.
- **Розсип:** `scatterAutoStamps` (гілка `painted`) складає шари forest/mount/hills-fringe/біоми через `carpetScatter`; `schematic` дає той самий список, що до B3 (тест-знімок). Вимір — `performance.measure('terrain:scatter')` у `settle`.
- **Пакет штампів:** `clearAroundSymbols` (у `buildStampBatch`) прибирає авто-штампи в footprint ручних символів (`clearK` ≈ 1.1); атлас із mip-рівнями, зменшені (≤ `miniPx`) записи auto-only зберігають натуральний `nw/nh`; морські символи (`SEA_STAMP_CATEGORIES`) не отримують `STAMP_LAND_TINT`.
- **Ґрунт і градація:** `PAL_GRASS`/`PAL_FOREST_FLOOR` (олива-хакі), `ATLAS_BIOME_MIX` (сніг .95, підстилка лісу, пустеля), білий сніг із `SNOW_LINE` (у `atlasDefines()`), світліші `ATLAS_SHADE`, `STAMP_GRADE.desat` .2.
- **Берег:** тонкий пляж за відстанню до моря (`dpx`, `ATLAS_COAST.beachPx/beachSoft`), піна й контурні лінії ряби біля берега (ізолінії розмитого поля суші, `COAST_RIPPLE_*`). Море — світле `ATLAS_SEA_INKARNATE` (власник обрав 2026-12-19); `ATLAS_SEA_GRADE` піднято (lift .09, віньєтка .15).
- **Поселення генератора:** `generate/world/settlements.ts` (`placeSettlements`, опція `settlements` у params, типово `true`, чекбокс у діалозі) — кластери звичайних `scene.stamps` (без підписів), розмір = `baseScale(type)/worldScale` (явні штампи не множаться на `worldScale` самі, тому без цього замки вкривали континент).
- **Інструмент порівняння:** `scripts/terrain/look/compare.py` (V/S/R−B/Vstd/перцентилі, регіони, крапи поруч з еталоном).
- **Відкрито (за loop 1–2):** сніг V .626 < .65; Vstd ґрунту .068 проти .099 еталона; метрика пляжу не вимірюється на скріншотах (маска читає 0); перетягування/видалення поселення не перевірено вживу; згенеровані ×3 килими пагорбів завеликі порівняно з поселеннями.
- **Ґрунти за расами:** steppe (орки) лишає канал і текстуру tundra-2/3, але має власний тон `PAL_STEPPE` (олива-солома, між травою й сухим), підпис у палітрі «Степ»/"Steppe". `necrotic` (некроманти) = ash-field-1 за яскравістю + `PAL_NECRO`, килим `tree-dead` (щільність .25), воду не фарбує. `cave` (темні ельфи) = шар 18 `dungeon-dark-stone-1` + `PAL_CAVE`×.9, рідкий килим `rock`/`boulder` (.08); читається як темна підлога. Обидва пишуться лише вручну (генератор їх не чіпає) і лежать у цілі розмиття `biomeD` (9-й семплер `uBiomeD` у базовому шейдері; 12 текстурних юнітів із 16). У схематичному вигляді (color/ink) ці канали не мають окремого візерунка, тому панель ґрунтів ховає їх поза `color`+`painted`: гілка шейдера байт-у-байт зафіксована фікстурою.

## Світ: тон `bright` і Асхан

Референс — `terrain-src/audit-2026-12-18/ref-ashan.webp`; спека `docs/archive/superpowers/2026-12-20-ashan-repaint-design.md`, план `docs/archive/superpowers/2026-12-20-ashan-repaint.md`. Лише для `stampLook: 'painted'`; тон `inkarnate` лишається байт-у-байт (пін — `fixtures/atlas-defines-inkarnate.txt`, нові рядки лише дописуються в хвіст defines).

- **Тон на карті:** `atlasTone` (`'inkarnate'` типово | `'bright'`) у сцені світу; перемикач у редакторі. Рендерер, запікання й шар анімації беруть тон зі сцени.
- **Числа:** `ATLAS_TONES[tone]` (`lib/constants/terrain/atlas.ts`) — перевизначення поверх базових констант; `atlasTable(tone)` — CPU-копія (для масок і `STAMP_TINTS`), `atlasDefines(tone)` — вставка в GLSL, `toneShader(src, tone)` — підстановка. Програма кешується за тоном (`tone-program.ts`), а не одна на всіх.
- **Сяйво берега:** хвіст defines `GLOW_*` (море, текстура, скеля, `GLOW_HUE_MIX`/`GLOW_HUE_CHROMA`). GLSL ES приймає в `#if` лише цілі, тож гілка сяйва — `#if GLOW_ON` (0/1), не float. Відстань до берега береться з поля `wm` (σ 9), `dpx` надійний лише ~3 px еталона.
- **Маска анімації:** прапор тону — G секції 3 (`tone` у `anim-renderer.ts`); без прапора береться `inkarnate`. Секція 3: R = спокійна вода, G = 255 (bright) / 0, B = necrotic (світлячки), A = 255 − glowmoss. **Секція 4 (погода)** з'являється лише в bright-картах із пісками/снігом: G секції 3 = 254 (bright) або 1 (inkarnate) — прапор «є 4-та секція»; R = desert (піщана буря), G = snow (завірюха). Старі маски (G = 0/255) читаються як без погоди. Вода гравця й редактора в painted-вигляді така сама, як у схематичному (кільця `waves4`, колір (.8,.92,.92)); у bright сяйво під кільцями розріджується (`waves4h`), а в шарі гравця під кільцем малюється морський ореол. Сніг на ґрунті міняє ручні дерева на снігові під час рендера (`snowTreeOf`).
- **Підписи:** `LABEL_STYLE[tone][kind]`, вид `city` додано до region/area/sea; у `bright` літери жирні й великі. `layoutLabels` крокує другий рядок 24 px, щоб «SEA OF / SHADOWS» мали однаковий розмір.
- **Символи:** ручні мальовані штампи мають hue-колоризацію низькохроматичних спрайтів з обмеженою хромою (`GLOW_HUE_MIX` .8, `GLOW_HUE_CHROMA` .72), інакше неон; символи в розкладці прив'язані **за ногами** (foot-anchored), не за центром. Гори — `STAMP_TINTS.mount`.
- **Море:** у `bright` дитер вимкнено (`GLOW_SEA_NOISE` 0), мілководдя — плавна рампа smootherstep; `rippleW` не може бути 0 (`smoothstep(0,0,d)` давало бліде море).
- **Піски й степ (bright):** таблиці `sand`/`steppe` в `atlas.ts` (defines `SAND_*`, `PAL_SAND_*`, `STEPPE_*` дописуються в кінець). Рельєф піску: хребти дюн за вітром + ґрадієнт кольору за висотою + сильніший hillshade; степ — пласка плямиста поверхня з широким м'яким краєм. Канал hills (25) малюється `scripts/terrain/look/ashan-relief.py` з яскравості еталона. Ручні гори на піску (`weights.desert` у околі 3% сцени) рендеряться як `wm-mountain-desert` з коричневим тоном (`DESERT_MOUNT`, `desertMountOf`) лише в bright.
- **FX-частинки:** світлячки (`motes-glsl.ts`, 2 шари), піщаний пил і завірюха (`weather-glsl.ts`, 3 шари кожна) — дрібні частинки з хешованими фазою/швидкістю/життям, дрейф по шуму, час у шейдері ×0.65.
- **Скрипт `scripts/maps/terrain-backup.ts` (`backup` / `protect` / `restore`):** за замовчуванням dry-run, `--apply` виконує; записи у сховище (`protect`/`restore`) ще й `--allow-remote`; БД лише localhost (інакше `--allow-remote-db`). Бекап = `terrain_art` + файли + sha у `manifest.json` (`~/Work/terrain-src/backup/<mapId>-<дата>/`).
- **Правило спільного сховища:** локальна БД — копія проду, але Storage спільний із продом; перше запікання видаляє об'єкт випущеного `imageUrl`. Перед першим запіканням уже завантаженої карти — `protect` (локальний рядок вказує на копію, оригінал, який бачить прод, не чіпаємо).
- **Інструмент порівняння:** `compare.py --profile ashan` (цілі land V/S/RB, острови, `glow_v`, регіони, море W/N; кораблі виключені з `land_iou`).

## Реліз епіку: каталог символів, плитки, кадри стилів, ефекти (2026-12-20)

- **Каталог штампів (r7/r10):** `lib/constants/terrain/stamps-data.ts` — згенерований (`scripts/terrain/build-stamp-catalog.ts`, один рядок на категорію, `prettier-ignore`; не правити руками, синхронність з `manifest.json` перевіряє тест). Нові категорії: `wm-camp-orc` (юрти орків, r10, 5 color + 5 ink) і замки фракцій `wm-castle-necro`/`-dwarf`/`-elf`, `wm-palace-east`. Мальований вигляд бере їх через `PAINTED_EXTRA_SYMBOLS` / `WM_CATEGORIES` (`world-channels.ts`), `hill` → `wm-hill`; обидва стилі мають усі категорії. Нову категорію каталогу додають і в `CELLS` (`map-art/terrain-stamps.ts`), і в мітки `mapStamps.category.<cat>` (uk+en).
- **Land objects:** панель штампів суші має ряд варіантів (`landVariant` у `useWorldTools`, `null` = випадковий; `placeSymbol` приймає варіант); клік по типу скидає варіант у `null`.
- **Плитки природи:** пензлі `forest`/`mount`/`hills` у панелі й плитка стирання «nature» показують спрайти каталогу в поточному стилі (`natureSprite`, `lib/utils/terrain/world/swatch-sprites.ts`), а не рендер рушія.
- **Статичні кадри стилів:** картки «Look / Style / Tone / Scale» (`WorldStylePanel`) вантажать `public/assets/terrain/style-previews/<dimension>-<value>.webp` (`look-painted|schematic`, `style-color|ink`, `tone-inkarnate|bright`, `scale-1..4`; 560×352 WebP, 16:10). Живого прев'ю рушія немає (резерв прибрано): наявність усіх 10 файлів гарантує тест `swatch-sprites.test.ts`. Перезняти: відкрити реальну повну світову карту (Лікінгія/Кідонія, берег + ліс + гори + річка + підпис, ~1/4 ширини), змінювати лише власне налаштування кадру (решта — типові: color, painted, inkarnate, scale 1), обрізати до 560×352; `look-painted` = `style-color` = `tone-inkarnate` = `scale-1` (одна зйомка). Налаштування поселень (`SettlementStylePanel`) лишаються на власному рендері (`useSettlementStylePreviews`).
- **Ефекти в тоні `inkarnate`:** мотиви, некро, зачарований ґрунт і погода (`MOTES_ON`, `NECRO_GLOW_ON`, `ENCHANT_ON`, `WEATHER_ON`) увімкнені в обох тонах (у `inkarnate` приглушені кольори, `bright` повертає свої); `anim-mask` пише секцію погоди для будь-якого тону (G секції 3 = 1 для `inkarnate`, 254 для `bright`). Піщана буря — вітрові серпанки (2 шари fbm уздовж вітру з поривами), довгі смуги пилу (3 шари) й дрібні зерна; параметри `WEATHER_SAND_WIND` / `WEATHER_SAND_SPEED` (+ `WEATHER_SAND`) у `atlas.ts`, GLSL — `weather-glsl.ts`. Пін `fixtures/atlas-defines-inkarnate.txt` перегенеровано.
- **Бойові штампи місцевості:** `terrain:<category>/<NN>` (NN = номер файлу спрайта), див. [map-modes.md](map-modes.md) (`terrain-stamps.ts`, вкладка «Вода»); `STAMP_BLOCKING` живе в `lib/constants/terrain/stamp-blocking.ts`. Генератор відкритої місцевості (`scatter`) бере лише легасі-пул.

## Продуктивність малювання (perf/terrain-editor)

Вимірювано в `/dev/terrain-lab` (світ 3:2, маска 1024x683, Chrome, `next dev`): був кадр ~54 мс під час мазка і ~0.8 с фризу на `pointerup`.

- **Блюр світу — лише по брудному прямокутнику.** `uploadMasks(set, dirty)` -> `worldPass.markMasksDirty(rect)` накопичує union до наступного кадру; `blur-pass.run(..., dirty)` перераховує лише ділянку, яку зміна може зачепити (`blurScissors` у `lib/utils/terrain/world/blur-region.ts`: `gl.scissor` на обох проходах, без `clear`). `null` (undo/redo, зміна розміру, перший запуск, нова сцена) = повний перерахунок. Нові пас-и/цілі, що читають маски, мусять піти тим самим шляхом або викликати `markMasksDirty()` без rect.
- **`settle()` (автоштампи на `pointerup`) не блюрить зайве.** `createBlurMemo` має спільний кеш за відбитком каналу (FNV + сума): незмінений канал не блюриться вдруге, порожній не блюриться взагалі (результат ідентичний). `scatterAutoStamps` (schematic) теж ходить через мемо.
- **Знімки undo.** `snapshotTiles(set, rect, masks, skip)` не читає тайли, що вже є в мазку (раніше 16 КБ на тайл на кожен dab, а потім відкидалось).
- **Курсор пензля.** Hover-стан оновлюється раз на кадр (rAF), курсор рухається `transform`, не `left/top`.
- Не робити: повні `texImage2D` на кожну подію, `readPixels`/PNG у мазку, setState на кожен `pointermove` у батьківських компонентах редактора.

### Раунд 2: воркер і батчинг

- **Воркер** `lib/workers/terrain.worker.ts` (клієнт `terrain-client.ts`, задачі `terrain-jobs.ts`; без `Worker` або при збої — синхронний fallback). Виконує `generateWorld` (`generateWorldLazy`, прев'ю діалогу генерації) і `scatterAutoStamps`. CSP має `worker-src 'self' blob:`.
- **Автоштампи без фризу.** Інтерактивні шляхи (`pointerup`, undo/redo, перше відкриття, прев'ю) викликають `renderer.settleAsync(onReady)`: маски клонуються у воркер, штампи з'являються на наступному кадрі, застарілий результат відкидається токеном. Синхронний `settle()` лишається для запікання (`bake`) і свотчів, бо `readPixels` не може чекати.
- **Аплоад масок раз на кадр.** `useTerrainRender.redraw` під час мазка накопичує прямокутник і набір торкнутих масок та вантажить їх у `drawNow`; `uploadMaskTextures(..., only)` оновлює лише ці текстури (нова або змінена за розміром вантажиться повністю). `onMasksChanged(dirty, masks)`; undo/redo викликають без аргументів = усе.
- **Точки миші.** `TerrainCanvas` віддає інструментам усі `getCoalescedEvents()` події кадру.
- **Кеш блюрів** `createBlurMemo` має бюджет 64 МБ (найстаріші виселяються).
