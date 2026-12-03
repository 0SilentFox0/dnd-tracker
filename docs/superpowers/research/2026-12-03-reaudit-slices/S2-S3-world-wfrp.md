# Re-audit S2+S3 — world / мапи / редактор + systems/wfrp (main 2a74f548e, 2026-12-03)

Базис: `2026-11-28-audit-slices/S2-world-maps.md` і `S3-wfrp.md` (main 8e5a03984). Метод той самий: wc/grep + TS-AST для функцій >120 рядків (скрипт у scratchpad). Код не змінювався, тести/tsc/eslint не запускались. Скрипт рахував 488 файлів у зрізі S2 (у базі писали 384 — набір директорій трохи ширший, тож абсолютні числа функцій >120 не строго порівнянні; порівнюйте за топом).

## Scores

| Область / вимір | 2026-11-28 | Now | Why |
|---|---|---|---|
| **World / мапи / редактор — Якість коду** | 6.5 | 7.5 | Топ-функції впали: WorldMapView 607→(файл 140 р.), useMapArtEditor 581→(101 р.), useWorldEditorPage 483→(141 р.), WorldFog 426→(171 р.). Файлів >500: 7→1 (`grid/layout.ts` 602). `as unknown as` 0, `any` 0. Мінус: функцій >120 лишилось 63 (топ тепер 322 `BattleMap`), >400: 6, >300: 16. |
| World — Декомпозиція | 5.5 | 8.0 | `map-view/{Geometry,Gestures,Markers}`, `editor-page/*` (12 хуків), `map-art-editor/*` (5), `components/world/map/view/*` + `WorldMapContext`, `library-service/` розрізано на 8 файлів, `WorldPlayClient` 392→54, `map-scene.ts` 790→66 (правила у `battle/interaction/`). Лишок: `BattleMap` 322, `MapStageImpl` 268, `LayerRow` 260, `EditorContent` 248, `useArtTools` 228 рядків функцій. |
| World — Дублювання / reuse | 6.0 | 7.5 | Закрито: спільні `useFogCanvas`, `useUndoStack`, `useDebouncedCommit`, `wheelDeltaPx`, fog-математика в `world-fog-painter.ts`. Лишається: pointer-capture drag ×11 файлів без `usePointerDrag`, дві камерні моделі, локальний `clamp` у `hint-position.ts:24`, `pickStamp` у хуку. |
| World — Core↔boundary | 9 | 9 | 0 `@/systems/*`, 0 імпортів `@/lib/api`/`lib/server` з компонентів зрізу; `maze` у `grid/` більше не згадується (M5 закрито). |
| **wfrp — Якість коду** | 6.5 | 8.0 | Файлів >500: 3→0 (макс 460 `rules/slots.ts`); функцій >120: ≥9→3 (150/134/125); `as unknown as` 7→3 (slots 4→1 через `shapeOf`); `eslint-disable` 2→2. |
| wfrp — Декомпозиція | 6.0 | 8.0 | `resolveAttackCore` 629→17 рядків (`resolve-attack/{setup,melee,ranged,targets,result,steps}`); `downtime-handler` 629→`downtime/{handler 217,repo 208,undo-period,plan-period,set-downtime}`; `wfrpCastTest`→`cast-test/*`, `planPeriod`→`plan-period/*`, `MomentumPanel` 308→152 + 7 секцій; `server/index.ts` 406→74. |
| wfrp — Дублювання / reuse | 6.5 | 7.0 | Преамбули мутацій спільні (`preamble.ts`: `requireOwnTurnActor`, `assertParticipantMomentum`, `applyChanges`). Лишається: «зняти N HP» ×4–5 копій, локальний `replace` у `end-test.ts:35`, D100-трійка 327+ рядків. |
| wfrp — Core↔systems | 8.0 | 8.0 | Не змінювалось за структурою (0 `@/systems/*` у світі S2; wfrp імпортує з core як і раніше). Імпорти ядра не перераховувались. |

Підсумок: World 6.0→**8.0** (середнє 8.0), wfrp 6.5→**7.9** (середнє). Ціль ≥8: досягнута для decomposition/quality-wfrp/boundary; reuse (7.0–7.5) і quality-World (7.5) трохи нижче.

## Baseline findings status

### S2
| # | Знахідка | Статус | Докази |
|---|---|---|---|
| I1 | WorldMapView 607 р. функція, 14 props | **Закрито** | `components/world/map/WorldMapView.tsx` 140 р.; `view/MapScene.tsx` 85, `WorldMapContext.tsx` 80; `lib/hooks/world/map-view/*`; props-budget 14→12 (`ratchets/props-budget-exempt.json`) |
| I2 | useMapArtEditor 581 р. | **Закрито** | `lib/hooks/battle-maps/useMapArtEditor.ts` 101 р.; `map-art-editor/{useArtTools 259, useArtHistory, useArtStamps, useArtLights}`. Залишок: `useArtTools` функція 228 р. (`useArtTools.ts:32`) |
| I3 | useWorldEditorPage 483 р. | **Закрито** | `useWorldEditorPage.ts` 141 р.; 12 файлів у `editor-page/` (`useWorldSelection` з тестом). `useWorldEditor.ts:50` функція 210 р. лишилась |
| I4 | Два fog-конвеєри | **Частково→майже закрито** | Обидва на `lib/hooks/common/useFogCanvas.ts` (`WorldFog.tsx:80`, `FogSurface.tsx:132`); `traceShape/carve` → `lib/utils/canvas/fog/world-fog-painter.ts`. Лишились різні `MAX_DPR` 2 vs 1.5 (`WorldFog.tsx:18`, `FogSurface.tsx:34`) — це параметр, не клон. `FogSurface` функція 192 р. |
| I5 | Дві камерні моделі + wheel ×3 | **Частково** | `wheelDeltaPx` у `viewport-math.ts:51` (використовує `useGraphViewport.ts:120`), але `viewport-math.ts`(97) і `battle/camera/camera.ts`(207) — досі дві моделі; власні wheel-лістенери: `ArtStampsLayer.tsx:88`, `usePuzzleDrag.ts:232`, `useMapCamera.ts:114`, `useStampSelection.ts:156` |
| I6 | Два undo/redo | **Закрито** | `lib/hooks/common/useUndoStack.ts` (105) — використовують `useArtHistory.ts` і `useTileEditor.ts:150` |
| I7 | `map-scene.ts` 790 р. з правилами атаки | **Закрито** | `grid/map-scene.ts` 66 р.; логіка в `lib/utils/battle/interaction/{clicks 223,scene-marks 203,aim-view,derive-map-scene}`. `grid/layout.ts` 602 і `template.ts` 472 — **лишилось** |
| I8 | WorldPlayClient 353 р. | **Закрито** | `WorldPlayClient.tsx` 54 р. (один `useWorldPlayView`); `PlayMapStage/PlayJournal/PlayDialogs/WorldPlayScene` |
| I9 | library-service 636 р. | **Закрито** | `lib/server/battle-maps/library-service/{read,save 221,create,copy,delete,backgrounds,shared}` (макс 221) |
| M1 | Локальні clamp | **Частково** | `stamp-snap.ts`, `useTokenAnchor`, `useMapArtEditor` — на `common/clamp`; лишився `lib/utils/world/hint-position.ts:24` |
| M2 | Pointer-drag ×5 | **Лишилось** | `setPointerCapture` у 11 файлах (`useEdgeStroke`, `usePinGesture`, `useHeroDrag`, `usePanPinch`, `useGraphViewport`, `useCalibrationView`, `ArtStampsLayer`, `ArtLightsLayer`, `GridHit`, `ZoneVertexHandles`, `AiResizeHandle`); `usePointerDrag` нема |
| M3 | useState+debounced commit | **Закрито** | `useDebouncedCommit` (`lib/hooks/common`) у `useLayerForm.ts:53-65`, `useMarkerFields.ts:42-50` |
| M4 | `pickStamp` у хуку | **Лишилось** | `lib/hooks/battle-maps/useStampSelection.ts` + `index.ts` barrel; тест імпортує з utils |
| M5 | `maze` у core-grid | **Закрито** | grep `mazeNeighbors|map.maze` у `lib/utils/battle/grid` порожній |
| M6 | `is-typing` у world-utils | **Лишилось** | `lib/utils/world/is-typing` імпортує `useHudVisibility.ts:7` (battle) |
| M7 | eslint-disable | **Частково** | `useWorldEditor.ts:46`, `ArtCanvas.tsx:117` лишились; +2 нових обґрунтованих `set-state-in-effect` в `useWorldSelection.ts:39,51`; разом 5 у зрізі (було 3) |
| M8 | Тести | **Частково покращено** | hooks/world 20/59 (було 18/41), battle-maps 10/27, maps 7/21 (не змінилось), canvas 8/22; тести є для `useMapArtEditor`, `useTileEditor`, `useWorldSelection`; `useWorldEditorPage` — лише підпапка `editor-page/__tests__` |
| M9 | props-budget росте | **Закрито** | 6 записів, WorldMapView 14→12 |
| M10 | `stamps-data.ts` 484 р. | **Лишилось** | без змін, 484 р. |

### S3
| # | Знахідка | Статус | Докази |
|---|---|---|---|
| I1 | `resolveAttackCore` 629 р. | **Закрито** | `rules/combat/resolve-attack/core.ts:11` — 17 р.; `melee.ts` 404, `ranged.ts` 328, `setup.ts` 266, `result.ts` 223 |
| I2 | downtime-handler 629 р., prisma ×6 | **Закрито** | `server/downtime/{handler 217,repo 208,...}`; prisma-виклики зведені в `repo.ts` (4 входження в каталозі); є `server/__tests__/downtime-handler.test.ts` |
| I3 | Функції >120 | **Закрито майже повністю** | `wfrpCastTest` → `cast-test/index.ts:28` (96 р. файл), `planPeriod` → `plan-period/index.ts:17` (30 р.). Залишок >120: `ui/spells/AttributeRows.tsx:24` 150, `rules/sheet-test/index.ts:128 rollWfrpSheetTest` 134, `MomentumPanel.tsx:28` 125 |
| I4 | MomentumPanel god-component | **Закрито** | `ui/battle/momentum/MomentumPanel.tsx` 152 р., 3 `useState`, секції + `useOpenSections`; `hooks/useMomentumPanel.ts` 225 р. (лишився великим) |
| I5 | `createWfrpDraft` без тесту | **Закрито** | `server/__tests__/create-wfrp-draft.test.ts` |
| M1 | `as unknown as` ×7 | **Частково** | лишилось 3: `rules/slots.ts:19 shapeOf`, `rules/traits/recipes.ts:41`, `ui/RollDialogBody.tsx:32` (раніше `downtime/read.ts:191`, `index.ts:94` прибрано) |
| M2 | Преамбули `requireActor`/momentumModel | **Частково закрито** | `server/battle/preamble.ts` (`requireOwnTurnActor`, `assertParticipantMomentum`, `requireCanon`) використовують мутації (напр. `disengage-mutation.ts:213`); `requireActor` усе ще напряму у `frenzy/channel/dispel/passion/fortune-condition-mutation` (по 2). `momentumModel` перевірок у rules ~10 (легітимні гілки) |
| M3 | Локальний `replace participant` | **Частково** | `disengage` виправлено; `rules/conditions/end-test.ts:35 const replace` лишився |
| M4 | eslint-disable | **Лишилось** | `ui/spells/SpellMagicFields.tsx`, `hooks/useArtifactStatsDraft.ts` |
| M5 | UI → `components/battle/*` | **Лишилось (низький)** | 9 імпортів (kit-дозволені + `ContentCopyButton`, `SpellBookPages`) |
| M6 | D100-пара | **Лишилось** | `ui/battle/D100{Input,RollPicker,RollBody,RollTitle}.tsx` не перевірено на злиття з `DiceInput` |
| M7 | passions.ts 562, slots.ts 420 | **Частково** | `passions/{table,tick 387,effects}` розбито; `slots.ts` виріс 420→460 |
| M8 | `server/index.ts` 406 | **Закрито** | 74 р. (+`server/operations/*` 289 р. разом) |
| M9 | ui-scale-exempt wfrp ×2 | **Лишилось** | 2 записи в `ratchets/ui-scale-exempt.json` |
| «зняти N HP» ×4 | **Лишилось** | прямі `currentHp - …`: `rules/combat/direct-damage.ts:30` (канон), `server/battle/grapple-mutation.ts:151`, `rules/combat/resolve-attack/steps/fumble.ts:26`, `rules/magic/miscast.ts:46` |

## New findings

- **N1 (S2, Important) `lib/utils/battle/grid/layout.ts` 602 р., `template.ts` 472 р.** — єдиний файл >500 у зрізі S2; той самий кластер «grid», який І7 радив розрізати; тепер найбільший.
- **N2 (S2, Minor) Верхня межа компонентів лишилась великою**: `components/battle/map/BattleMap.tsx:51` 322 р., `MapStage.tsx:49` 268, `components/world/editor/layers/LayerRow.tsx:50` 260, `components/maps/MapEditorScreen.tsx:73` 248 (одна функція), `ArtStampsLayer.tsx:42` 223, `WorldPins.tsx:57` 216, `MapMinimap.tsx:43` 216 — це тепер основний борг по >120 (63 функції).
- **N3 (S2, Minor) `lib/utils/canvas/fog/hero-fog.ts:207 startHeroFog`** 207 р. в одній функції (файл 413), імперативний канвас-цикл; `components/battle/map/fog/FogSurface.tsx:84` 192 р.
- **N4 (S2, Minor) `lib/utils/battle/modes/maze/view.ts` 484 р.** — великий файл режиму (не в базі як окремий).
- **N5 (S3, Minor) Новий `server/downtime/handler.ts:52,133,187`** лишає три експорти в одному файлі, але кожен <85 р. — норма; `repo.ts` (208) об'єднує load+persist: за потреби розділити.
- **N6 (S3, Minor) `hooks/useMomentumPanel.ts` 225 р. однією функцією (`:115`)** — стан секцій винесено, але сам хук лишився монолітом.
- **N7 (S3, Minor) `rules/sheet-test/index.ts:128 rollWfrpSheetTest` 134 р. і `ui/spells/AttributeRows.tsx:24` 150 р.** — нові/вирослі кандидати, у базі не фігурували.
- **N8 (S3, Minor) `rules/slots.ts` 460 р.** — найбільший файл системи, зріс із 420 (`shapeOf` прибрав касти, але додано рядків).
- Регресій не виявлено (жодна базова знахідка не погіршилась, окрім `slots.ts` +40 р. і `eslint-disable` у зрізі S2 3→5 — обидва нових обґрунтовані).

## Metrics

| Метрика | S2 було | S2 зараз | S3 було | S3 зараз |
|---|---|---|---|---|
| Вихідні файли / LOC | 384 / 45 316 | 488 / 50 716 (ширший набір директорій) | 386 / 39 520 | 472 / 44 106 |
| Файли >500 | 7 | **1** | 3 | **0** |
| Файли >400 | 9 | 6 | — | 5 |
| Файли >300 | 22 | 16 | 17 | 13 |
| Функції >120 р. (AST) | 61 (топ 607) | 63 (топ 322) | ≥9 (топ 629) | **3** (топ 150) |
| `as unknown as` | 0 | 0 | 7 | **3** |
| `any` | 0 | 0 (не перевіряв повторно з грепом по типах) | 0 | 0 |
| `eslint-disable` | 3 | 5 | 2 | 2 |
| props-budget exempt (WorldMapView) | 14 | 12 | — | — |
| Тестові файли | — | components/world 38/88, hooks/world 20/59, battle-maps 10/27, server/world 14/20, server/battle-maps 7/15 | 270 / 47 985 LOC | 303 / 53 656 LOC |
| Спільні примітиви | — | `useFogCanvas`, `useUndoStack`, `useDebouncedCommit` є; `usePointerDrag` нема | — | `preamble.ts` є |

Не перевірялось: tsc, тести, eslint, jscpd; імпорти wfrp→core і 9 файлів-коренів не перераховувались; `useWorldEditorPage` прямий тест не підтверджено. Скрипт AST: сорс-файли без `__tests__`.
