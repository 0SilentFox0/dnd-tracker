# S2 — World map, редактор мап, map art, генерація (аудит 2026-11-28, main 8e5a03984)

Базовий рівень: `2026-11-18-reaudit-slices/S2-map-ui.md` і `S1-map-utils.md` (main d871500da). Охоплено: components/{world,maps,battle/map,battle/setup/map}, lib/utils/world, lib/hooks/{world,battle-maps}, lib/server/{world,battle-maps,map-catalog}, lib/utils/battle/{grid,camera,fog,map-art,map-motion,map-ops,map-storage}, lib/utils/canvas, lib/constants/map-art, реєстр режимів `lib/utils/battle/modes`.
Обсяг: 384 вихідні файли, 45 316 рядків (без тестів). Від 3fdfcfeed: components/world +11141/-2615 (102 файли), components/maps +1890, lib/hooks/world +3095, lib/server/world +3083, lib/hooks/battle-maps +2412, lib/server/battle-maps +839.

## 1. Оцінки

| Вимір | Базова | Зараз | Чому |
|---|---|---|---|
| Якість коду | 7.0 | 6.5 | Типізація чиста: `as unknown as` 0, `any` 0, `@ts-ignore` 0, 3 обґрунтовані `eslint-disable`, `pnpm cycles` = 0 SCC. Але розмір виріс: 7 файлів >500 рядків, 9 >400, 22 >300, 61 функція >120 рядків (компонент `WorldMapView` ~607 рядків в одній функції). |
| Декомпозиція | 6.5 | 5.5 | Нові «монолітні» вузли: `WorldMapView` (800 рядків, 14 props у ratchet), `useMapArtEditor` (735, одна функція 581 рядок), `useWorldEditorPage` (533, функція 483), `WorldFog` (558), `map-scene.ts` (790). Раніше критерій «0 хуків >300» виконувався, тепер порушений 3 хуками. Шар route→api→hook→component дотримано (0 імпортів `@/lib/api` у компонентах, 0 `lib/server` з клієнта). |
| Дублювання / повторне використання | 6.5 | 6.0 | Старі клони виправлено: `MapStrip`/`MarkerStrip` більше немає, `CHUNK_SIDE` одне місце, `clamp` у common, pan/pinch на `usePanPinch`. Нові/залишкові: паралельні fog-канваси, два undo/redo, два набори камерної математики, drag-за-pointer ×5, локальні `clamp` (див. нижче). |
| Core↔системи | 8 (S6/S7) | 9 | У зрізі 0 згадок `wfrp`/`homm`/`grim`, 0 імпортів `@/systems/*`. Єдиний режим названий у реєстрі `lib/utils/battle/modes/registry.ts:7` (`{ maze: mazeMode }`, це і є реєстр). `grid/walls.ts:136 mazeNeighbors` і `map-library.ts:34 map.maze` — режим-специфічна назва в core-grid (див. M5). |

Загалом: типова гігієна і шарування зберігаються, але ~2 тижні фіч (map art, world layers/trail/fog, tiles, DM-tools) додали кілька нових god-файлів. Підсумок по зрізу: 6.5 -> 6.0 (оцінки без регресії тільки у core-separation).

## 2. Знахідки

### Critical
Немає.

### Important
- **I1. `components/world/map/WorldMapView.tsx:194-800`** — одна функція ~607 рядків, 18 хук-викликів, props-об'єкт із 8 вкладених груп (`edit/handlers/layers/fog/heroes/enemies/dragHeroes/trails/focus/slots`); 14 props у `ratchets/props-budget-exempt.json` (було 12). Фікс: розбити на `useWorldMapGeometry` (fitBox/crop/minZoom/pointAt/insideMapAt), `useWorldMapGestures` (pointer/drag/dblclick), і дрібні шари-компоненти; слоти передавати через контекст (`WorldMapContext`), а не 14 props.
- **I2. `lib/hooks/battle-maps/useMapArtEditor.ts:155-735`** — функція 581 рядок, ~40 хуків/колбеків, 12 інструментів в одному `ArtTool` (`:40`). Усередині ще й власна історія (`past/future`, `:110-284`) і clamp (`:577`). Фікс: винести `useSceneHistory` (спільний), по підхуку на групу інструментів (floor/wall/room, opening, light, stamp), лишити композицію.
- **I3. `lib/hooks/world/useWorldEditorPage.ts:51-533`** — 483 рядки, 34 хуки; вже є 15+ спеціалізованих хуків, але сторінковий хук збирає все знову і вручну синхронізує `enemyId/enemyMapId`/`selectedId/seenInitial` (setState під час рендера, `:70-90`). Фікс: розділити на `useEditorSelection` (marker/enemy/layer/imageEdit) + `useEditorDialogs`, повертати вже згруповане.
- **I4. Два паралельні fog-канвас-конвеєри**: `components/world/map/WorldFog.tsx:133-558` (функція 426 рядків, ефект 346) і `components/battle/map/fog/FogSurface.tsx:82-315` (234). Обидва: DPR-кап (`WorldFog.tsx:18` `MAX_DPR=2` vs `FogSurface.tsx:32` `1.5`), fade 400 мс (`FADE_MS` vs `REVEAL_MS`), `acquireCloudMotion` + `cloudTexture` + `subscribe(ticker)` + `useFogQuality`. Спільні примітиви вже у `lib/utils/canvas/fog/`, але оркестрація (життєвий цикл, fade, quality ladder) дубльована у компонентах. Фікс: хук `useFogCanvas({ draw, quality, fadeMs })` у `lib/hooks/common` або `lib/utils/canvas/fog/`; `traceShape/carve/carveCloudCore` (`WorldFog.tsx:44-132`) перенести в `lib/utils/canvas/fog/` поряд із `fog-mask.ts` — зараз чиста канвас-математика живе в компоненті.
- **I5. Два набори камерної математики лишились** (як у базі): `lib/utils/common/viewport-math.ts` (71 рядок; zoomAt/focusAt/clampOffset) і `lib/utils/battle/camera/camera.ts` (218; clampCamera/clampAxis, `:65-77`) — різні моделі (offset 0..-(z-1)*size проти avail/content). Плюс третій wheel-стек: `lib/hooks/scenario/useGraphViewport.ts:118-132` (власна нормалізація `deltaMode`) і `components/battle/map/art/ArtStampsLayer.tsx:96` (локальний wheel-listener для штампів). Фікс: єдина Frame-модель, wheel-нормалізація в `usePanPinch` (`onWheel` вже там, `:71-79`).
- **I6. Два незалежні undo/redo**: `lib/hooks/battle-maps/useMapArtEditor.ts:110-284` (past/future знімків сцени) і `lib/hooks/battle-maps/useTileEditor.ts:64-132` (undoStack/redoStack дельт, `HISTORY_LIMIT`). Обидва оголошують `canUndo/canRedo/undo/redo`, `useMapEditorWorkspace` змушений знати обидва. Фікс: `useUndoStack<T>({ limit, apply })` в `lib/hooks/common`.
- **I7. `lib/utils/battle/grid/map-scene.ts:1-790`** — «grid»-модуль, що тягне атакові правила (`pickAttack`, `canAttackFromPool`, `attackKindOf`, `isHostile`, `hasCondition`…) і шаблони, 6 експортів на 790 рядків. Це не map-scene, а «interaction planner» бою; живе в `utils/battle/grid` і змішує геометрію з правилами. Фікс: перейменувати/розрізати на `interaction/` (мапа кліку → дія) і лишити в grid лише геометрію. Те саме для `layout.ts` (604) і `template.ts` (472).
- **I8. `components/world/play/WorldPlayClient.tsx:40-392`** — 353 рядки; компонент сам компонує дані: `useTrailView(useWorldTrail(...).data, play.view.data ? w/h : 1)` (`:57-62`), `usePusherShowSync`, медіа-запит, три JSX-фабрики (`mapTree/journal/...`) всередині render-callback. Порушення «компонент викликає хук і рендерить». Фікс: перенести композицію в `useWorldPlay` (вже 159 рядків функції) або `useWorldPlayView`; журнал/дерево — окремі компоненти.
- **I9. `lib/server/battle-maps/library-service.ts` (636 рядків, 16 функцій)** — один сервіс для CRUD бібліотеки, копіювання, збереження з битви, фонів, UVTT. Фікс: розділити на `library-read`, `library-write`, `library-copy` (спільний `content-copy` вже існує у `lib/server/content-copy`; перевірити перетин).

### Minor
- **M1. Локальні `clamp`** при наявному `lib/utils/common/clamp.ts`: `lib/utils/battle/map-art/stamp-snap.ts:12`, `lib/utils/world/hint-position.ts:24`, `lib/hooks/battle/useTokenAnchor.ts:53`, `lib/hooks/battle-maps/useMapArtEditor.ts:577` (`clampTo`), `lib/utils/world/layer-rect.ts:7` (`clampRect` ок, але часткові `Math.min/max`).
- **M2. Drag через pointer-capture ×5** з однаковим `stopPropagation + setPointerCapture + move/up`: `components/world/map/ZoneVertexHandles.tsx:60`, `components/battle/map/art/ArtLightsLayer.tsx:49`, `ArtStampsLayer.tsx`, `components/battle/setup/map/shared/GridCalibration.tsx`, `lib/hooks/world/useHeroDrag.ts`/`usePinGesture.ts`. Фікс: `usePointerDrag({ onStart,onMove,onEnd })` у common.
- **M3. Патерн «useState + debounced commit»** повторюється: `lib/hooks/world/useLayerForm.ts:51-90` (3×), `useMarkerFields.ts` (2×), `useMapFields.ts`; кожен пише `setX + schedule`. Фікс: `useDebouncedField(initial, commit)` → `{ value, set }`.
- **M4. Чиста функція в хуку**: `pickStamp` в `lib/hooks/battle-maps/useStampSelection.ts:25` (експортується з barrel, `index.ts:29`) і імпортується тестом із utils (`lib/utils/canvas/map-art/__tests__/alpha-mask.test.ts:6`); має жити в `lib/utils/battle/map-art`.
- **M5. Режим-специфічні назви в core-grid**: `lib/utils/battle/grid/walls.ts:136 mazeNeighbors`, `grid/map-library.ts:34 !map.maze`; реєстр режимів їх не перекриває. Низький ризик (режим — не система), але порушує «core не імпортує режим напряму»: перенести в `modes/maze/`.
- **M6. Міжзрізова залежність**: `lib/hooks/battle/useHudVisibility.ts` імпортує `lib/utils/world/is-typing` — загальна утиліта у world. Перенести в `lib/utils/common`.
- **M7. `lib/hooks/world/useWorldEditor.ts:46`** — `eslint-disable react-hooks/exhaustive-deps` досі (нестабільний `m`); `components/battle/map/art/ArtCanvas.tsx:117` ще одне приглушення.
- **M8. Файли без ізольованих тестів** (за кількістю файлів тестів до джерел): components/maps 7/21, lib/hooks/world 18/41, lib/utils/canvas 7/17, lib/hooks/battle-maps 10/21. Для нових `useMapArtEditor`, `useTileEditor`, `useWorldEditorPage` — перевірити прямі тести.
- **M9. Реєстр `ratchets/props-budget-exempt.json`**: 6 записів (було 5), `WorldMapView` 12->14 props — ratchet росте, а мав лише спадати.
- **M10. Дані в коді**: `lib/constants/map-art/stamps-data.ts` 484 рядки (дані штампів) — винести в JSON/маніфест, якщо файл і далі росте.

## 3. Топ-5 виправлень

1. **Розкласти `WorldMapView` + `WorldFog`** (I1, I4): геометрія/жести у хуки, канвас-математика у `lib/utils/canvas/fog`, спільний `useFogCanvas` — L.
2. **Розкласти `useMapArtEditor` і `useWorldEditorPage`** (I2, I3) разом із `useUndoStack` (I6) — L.
3. **Єдина камера/wheel/drag** (I5, M2): одна Frame-модель, wheel у `usePanPinch`, `usePointerDrag` — M.
4. **Відрізати `map-scene.ts`/`layout.ts` від правил атаки** (I7) та прибрати `maze` з grid (M5) — M.
5. **Повернути `WorldPlayClient` і `library-service` у межі** (I8, I9), плюс дрібниці M1/M3/M4/M6 — S–M.

## 4. Вимірювання

- Вихідні файли у зрізі: 384; 45 316 рядків.
- Файли >500 рядків: 7 — WorldMapView 800, grid/map-scene 790, useMapArtEditor 735, library-service 636, grid/layout 604, WorldFog 558, useWorldEditorPage 533. Ще >400: stamps-data 484, grid/template 472. Файлів >300: 22.
- Функцій >120 рядків: 61 (скрипт на TypeScript AST). Топ: WorldMapView 607, useMapArtEditor 581, useWorldEditorPage 483, WorldFog 426 (+ внутрішній ефект 346), WorldPlayClient 353, BattleMap 322 (+`useBattleMapFrame` вже винесено, 142), MapStageImpl 268, LayerRow 260, EditorContent 248, GridCalibration 240.
- `as unknown as`: 0; `any`: 0; `@ts-ignore/expect-error`: 0; `eslint-disable`: 3 (ArtCanvas.tsx:117, MapToken.tsx:96, useWorldEditor.ts:46); non-null `!`: 2.
- Шарування: 0 імпортів `@/lib/api` / `fetch` у компонентах зрізу (єдиний `fetch` — серверний `lib/server/battle-maps/background-upload.ts:43`); 0 клієнтських імпортів `lib/server`; `pnpm cycles` = 0 SCC.
- Core↔системи: `@/systems/*` у зрізі 0; назви систем (`wfrp/homm/grim`) 0; режим `maze` — лише в реєстрі та двох grid-файлах (M5).
- Старі клони: MapStrip↔WorldMapSettings та MarkerStrip/WorldMarkerPanel — усунені (файлів нема; `WorldMarkerPanel` 225 рядків, `MarkerForm` ще 187-рядкова функція); `CHUNK_SIDE` — одне визначення (`lib/utils/battle/map-storage/chunk-key.ts:3`); pan/zoom — `usePanPinch` у 2 стеках + окремий `useGraphViewport` (3-й).
- Співвідношення тестових файлів до джерел: components/world 38/59, components/maps 7/21, components/battle/map 43/78, lib/hooks/world 18/41, lib/hooks/battle-maps 10/21, lib/server/world 14/20, lib/server/battle-maps 7/8, lib/utils/world 18/20, lib/utils/battle/grid 58/40, lib/utils/canvas 7/17.
- Props-budget ratchet: 6 записів (WorldMapView 14, MapToken 11, ToolTile 11 тощо).
- Не перевірялось (за правилами): tsc, тести, повний eslint, jscpd-подібні клони (перегляд вибірковий).
