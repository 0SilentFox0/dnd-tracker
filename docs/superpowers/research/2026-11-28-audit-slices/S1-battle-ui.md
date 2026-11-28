# S1 — Battle UI + hooks (components/battle, components/fx, lib/hooks/battle)

Аудит на main 8e5a03984, база порівняння: S2/S3/S8 re-audit (d871500da). Лише читання, тести/tsc/eslint не запускались.

## 1. Scores

| Вимір | База | Зараз | Чому |
|---|---|---|---|
| Якість коду | 7.5 (S3) / 7.0 (S2) | 8.0 | 554 вихідні файли, 66 009 рядків. `as any`/`as unknown as`/`@ts-*` = 0; `eslint-disable` 4 (усі з причиною/на межі); 0 `fetch`/`@/lib/api` у компонентах. Лише 1 файл >500 (`fx/runtime/shapes.ts` 520), 5 файлів >400 (4 з них fx-анімації). Мінус: 6 функцій >=120 рядків поза fx, 19 у fx. |
| Декомпозиція | 7.5 (S2) / 8.5 (S8 хуки) | 8.0 | `BattleMap` 436->372, `MapStage` 408->318, `DmQuickActionsPanel` (378) видалено і розрізано на `dm/tools/` (11 файлів, макс. 310). Максимум хук-файла 367 (`useSpellBook`), >300 лише 9. Мінус: `lib/hooks/battle` плоска папка з 115 файлів; `useBattleMapScene` 286 рядків однією функцією; `MyTurnControls` 418 рядків / 20 хуків. |
| Дублювання / reuse | 6.5 | 7.0 | Базові дефекти S3 виправлено: `CHUNK_SIDE` єдиний (`lib/utils/battle/map-storage/chunk-key.ts:3`), `TileCanvas.tsx:128-130` присвоює width/height лише при зміні, `rasterCache.clear()` є (`chunk-cache.ts:115`). Один ticker (`lib/utils/canvas/ticker`) тепер також у `HazardFxCanvas.tsx:178` і `FogSurface`. Лишились: 3 ручні storage-sync хуки, 10 ручних Escape-слухачів, 3 `setInterval`-годинники, 31 ручний clamp. |
| Core <-> systems | 9.5 (S8 layering) | 8.5 | `@/systems/*` у зрізі 0, імена систем (`wfrp`/`d6pool`/`homm`) 0, `kind ===` 0. Але *mode*-витік (maze) в core-компоненти/хуки (I1) і d20-поняття (`spellSlots`) в `MyTurnControls.tsx:150`. |

## 2. Findings

### Critical
Немає.

### Important

**I1. Maze-режим просочується в core battle UI/хуки поза реєстром `modes/`** (43 згадки `maze` поза `modes/maze`).
- `components/battle/participants/ParticipantRow.tsx:72` та `components/battle/dm/tools/ParticipantActions.tsx:106` беруть `useTranslations('battleDm.maze.toolbar')` (`tMask`) у спільних компонентах учасника; `ParticipantActions.tsx:108-110` дублює `maskedIds`-логіку з `ParticipantRow`.
- `lib/hooks/battle/useBattleActions.ts:73-74` — `maze` і `mazeMark` у core-реєстрі мутацій.
- `lib/hooks/battle/playground-click.ts:63-86`, `useBattleMapPlayground.ts:78,219,237,289`, `playground-demo.ts:11`, `components/battle/demo/DemoBattleSandbox.tsx:32-88` — `'maze-mark'`, `map.maze`, `mazeMarkSymbol` у core dev/demo-коді.
- `lib/hooks/battle/modes/tools.ts:3-4` імпортує `./maze/...` напряму (це реєстр, прийнятно, але `satisfies Record<MapModeKey,…>` — єдиний шов, решта обходить його).
- Fix (M): `MapModeUi` отримує слот `participantBadge/mask` (рендерить mask-бейдж і кнопку), `battleOps` реєструє mode-мутації через mode-реєстр, playground працює з `modeTools` generic-ом. Додати ESLint-правило «core не згадує ключ режиму» за аналогією до system-literals.

**I2. `lib/hooks/battle/` — плоска папка з 115 файлів** (+ сусідні `battles` і `battle-maps` по 40 разом). Змішані: scene-контекст, attack-wizard (6 `useAttack*`), spell-book (3), камера (`useMapCamera`, `useCameraFlight`, `useCameraFollow`, `useGridWindow`, `useTokenAnchor`), map-tools (`useMapTerrainTool`, `useBattleMapFog`, `useStrokePaint`…), DM-tools (`useDm*`), playground/mock. Навігація й ownership погані; барель `index.ts` 145 рядків.
- Fix (M): підпапки `scene/ attack/ spells/ camera/ map-tools/ dm/ dev/` за зразком уже існуючого `modes/`; барель лишається публічним API.

**I3. Три ручні реалізації «localStorage + subscribe» при наявному `createStorageValue`/`useStorageValue`** (`lib/hooks/common/storage-value.ts:20,129`):
- `lib/hooks/battle/useHudVisibility.ts:15-60` (власні `state/loaded/listeners/load/commit`),
- `lib/hooks/battle/useBattleViewMode.ts:19-50` (власний `read`, `subscribe`, `listeners`),
- `lib/hooks/battle/useFogMemory.ts:35-104`.
- Fix (S): перевести на `createStorageValue` з кодеком; видаляє ~120 рядків і 3 копії try/catch.

**I4. Ручні Escape-слухачі замість `useEscape`** (`lib/hooks/common/useEscape.ts`): 10 файлів обробляють `'Escape'`, `useEscape` використовують лише 2 (`BrushHud.tsx`, `BattleDrawer.tsx`). Копії: `TokenBubble.tsx:98`, `BattleLogButton.tsx:34`, `BattleStartIntro.tsx:52`, `QuickAttackCard.tsx:40`, `useAbilityMapAim.ts:72`, `useMapPlacing.ts:26`, `useMapTerrainTool.ts:205`, `useSpellMapTargeting.ts:176`, `useMazeTools.ts:234`, `ArtStampsLayer.tsx:76`. Різна семантика (`defaultPrevented`, capture) — саме тому ризик розбіжностей.
- Fix (S): всі прості випадки -> `useEscape`; не-тривіальні (Enter у `QuickAttackCard`) лишити з коментарем.

**I5. Монолітні оркестратори.**
- `lib/hooks/battle/useBattleMapScene.ts:36-321` — 286 рядків однієї функції, ~15 під-хуків, повертає 24 поля; тримається рівно на межі 300-файла (вже «кандидат на регрес» у S8).
- `lib/hooks/battle/modes/maze/useMazeTools.ts:78-295` — 218 рядків.
- `components/battle/setup/map/shared/GridCalibration.tsx:36-275` — компонент-функція 240 рядків (калібрування — логіка має бути в `useGridCalibration`).
- `components/battle/dev/BattleMapPlayground.tsx:27-227` — 201 рядок.
- Fix (M): `useBattleMapScene` розрізати на `useMapSceneTools` (terrain/fog/weather/motion/background) + `useMapSceneView`; GridCalibration -> хук + презентація.

**I6. Одна `BattleSceneContext` на 66 споживачів** (`rg "useBattleScene()"`: 66 файлів, 33 поза `components/battle`). `BattleSceneValue` (`lib/hooks/battle/types.ts`) — ~25 полів, змішує швидкі (`selectedId`, `intents.*`, `anyPending`) і повільні (`battle`, `actions`) дані; `BattleSceneDataContext` існує, але більшість викликів бере повний. Будь-яка зміна `selectedId`/`anyPending` ре-рендерить усе дерево.
- Fix (M): мігрувати читачів `battle/viewer/roster` на `useBattleSceneData`, інтенти/вибір — у окремий контекст; виміряти profiler-ом перед/після.

### Minor

- **M1 `useBattleActions.ts:62-101`** — плоский фасад з 37 мутаційних хуків (кожен `use*(campaignId,battleId,o)`), створюється в кожній сцені. Фабрика `useBattleOp(key)` лише на `battleOps` (тип `BattleSceneActions` це вже мапить) прибрала б 37 імпортів і ручну синхронізацію.
- **M2 `components/battle/turn/MyTurnControls.tsx`** 418 рядків (єдиний компонент >400), 20 хук-викликів, 7 `useState`, 3 `useEffect` з intent-споживанням (`:157-200`) — логіка в `useMyTurn`. Рядок `:149-153` `hero.spellcasting?.spellSlots` — d20-специфіка в core; брати з `systemUiOf`/capability.
- **M3 `components/battle/dm/ConditionsDialog.tsx`** 326 рядків: 8 `useState` + валідація (`toInt`, `inRange`) у компоненті; за CLAUDE.md це `useConditionsForm`.
- **M4 Годинники `now`:** `lib/hooks/battle/use-counter-window.ts:142`, `useTurnTimer.ts:37`, `components/battle/turn/TurnCountdown.tsx:28` — три `setInterval(setNow)`. Є `lib/hooks/common/useExpiry.ts`/`useCountUp`; звести до `useNow(tickMs, active)` у common.
- **M5 Власні rAF-цикли** поза ticker: `useCameraFlight.ts`, `useCameraFollow.ts`, `useTokenAnchor.ts:~`, `useGridWindow.ts`, `ArtCanvas.tsx`. Це анімації камери (тривалість-обмежені), ризик малий; `useCameraFlight` досі `setState` на кожен кадр (ре-рендер BattleMap ~21 раз/політ, з S3).
- **M6 Ручний clamp:** 31 входження `Math.min(…Math.max(` у зрізі при наявному `clamp` з common: `MapMinimap.tsx:105-106`, `FogSurface.tsx:55-57`, `HpInline.tsx:32`, `PlanWhenField.tsx:25`, `BalanceMeter.tsx:50`, `TokenBubble.tsx:38`, `useTokenAnchor.ts:53`; плюс локальні `clampPercent/clampWindow/clampSize`. `fx/runtime/easing.ts:1 clamp01` — окремий.
- **M7 FX-анімації (146 файлів, 23 264 рядки; з бази змінено 3 файли):** 54 анімації, 19 функцій >=120 рядків (найбільші `slow.ts:111` 310, `avatar.ts:60` 267, `phoenix.ts:149` 252, `thornvines.ts:45` 251, `earthsummon.ts:99` 250). Дублі локальних хелперів: `wing` у `might.ts:48` і `phoenix.ts:42`; `leaf` у `entangle.ts:61` і `rebirth.ts:58` (при наявному `shapes.leafPath`); `const TOTAL_MS` у 35 файлах, `SMOKE` у 5 (константи — норма, але `wing/leaf` -> `runtime/shapes.ts`). `shapes.ts` 520 рядків — розділити на `shapes/{organic,weapons,chains}.ts`.
- **M8 Гекс-константа:** `Math.sqrt(3)` у `components/battle/list/BattleMapThumb.tsx:17` (`HEX_H`) і `components/fx/animations/spellward.ts:48` — взяти з hex-layout у `lib/utils/battle/map`; у `MapMinimap.tsx:55-57,207` і `FogSurface.tsx:107` гекс-гілки `kind === 'hex'` вбудовані в компонент, не в utils.
- **M9 Props budget:** `ToolTile` 11 props (`ratchets/props-budget-exempt.json`), `MapToken` 11 — обидва >10; `MapToken.tsx:96` raw `<button>` (єдиний у зрізі, з обґрунтуванням).
- **M10 Dev/demo у prod-дереві:** `components/battle/dev/*` (639 рядків) + `components/battle/demo` + `lib/hooks/battle/{useBattleMapPlayground,playground-click,playground-demo,mock-participants}.ts` (753 рядки) = 1 533 рядки в основних папках. Винести в `dev/` підпапки + lazy-import, щоб не змішувати з прод-логікою (пов'язано з I1/I2).
- **M11 `console.warn`:** `fx/auras/loop.ts:86`, `fx/BattleFxLayer.tsx:137`, `usePusherBattleSync.ts:171` — через спільний logger.
- **M12 Порожні `catch {}`:** 2 (`useHudVisibility.ts:~48`, `useBattleViewMode.ts`) — зникнуть після I3.

### Позитивне (підтверджено)
- Hazard-WebGL (`map/hazard-fx/`, 819 рядків, 6 файлів): renderer/shader/mask-texture/canvas розділені; `dispose()` + `loseContext` (`renderer.ts:48-50,147`), `webglcontextlost` слухач з cleanup (`HazardFxCanvas.tsx:119-128`), підписка на спільний ticker.
- DM tools drawer (`dm/tools/`): блоки `*Block.tsx` 60-171 рядків, реєстр у `blockTypes.ts`, `dm-row-store.ts` 39 рядків.
- Phone/desktop layout: `scene/layout/{Desktop,Mobile}BattleLayout.tsx` 317/244 + спільні `HudBlock`, `SceneSlots`; медіа-запити через `useMediaQuery(DESKTOP_QUERY)` (єдиний константний запит).
- Циклів 0 (`pnpm cycles`: `0 SCC`). Query keys inline 0. Прямих `fetch` 0.

## 3. Top 5 fixes

1. **Прибрати maze/mode-витік з core** (I1) — M. Слот у `MapModeUi` для participant-mask, mode-мутації через реєстр, playground generic + lint-ratchet на ключі режимів.
2. **Розкласти `lib/hooks/battle` по підпапках** (I2) разом із виносом dev/playground (M10) — M (механічно, `git mv` + барель).
3. **Розрізати `useBattleMapScene` / `GridCalibration` / `MyTurnControls` / `ConditionsDialog`** (I5, M2, M3) на хук + презентацію — M.
4. **Звести дублі до common**: storage-хуки на `createStorageValue` (I3), `useEscape` (I4), `useNow` (M4), `clamp` (M6) — S сумарно, найвищий ROI на рядок.
5. **Розділити `BattleSceneContext`** на data/intents/actions і виміряти ре-рендери (I6) — M; заодно `useBattleOp(key)` замість 37-ключового фасаду (M1).

## 4. Measurements

- Вихідні файли (без тестів): 554 (components/battle 283 з тестами, fx 146, hooks 125 — сирі `find`), 66 009 рядків; тест-файлів 235.
- Зміни від 3fdfcfeed: `components/battle` 391 файл (+22 341/-7 214), `lib/hooks/battle` 74 файли (+2 854/-167), `components/fx` 3 файли (+56/-3). Найбільша зміна: `map` +6 679/-1 903, `setup` +4 572/-2 511, `scene` +2 281/-1 020, `dm` +1 991/-850.
- Файли >500 рядків: 1 (`components/fx/runtime/shapes.ts` 520). >400: 5 (`shapes.ts`, `cleanse.ts` 479, `watersummon.ts` 431, `slow.ts` 418, `MyTurnControls.tsx` 418). >300: 37. Хук-файли >300: 9 (макс. `useSpellBook` 367, `useAttackActions` 347, `useBattleMapScene` 321, `useBattleScene` 310).
- Функції >=120 рядків (евристика «до першого `}` у колонці 0»): 25 = 19 у `components/fx` + 6 поза ним (`useBattleMapScene` 286, `GridCalibration` 240, `useMazeTools` 218, `BattleMapPlayground` 201, `SpellBook` 176, + `targetsKey`-хибний збіг у `SpellBook.tsx:35`).
- Компоненти (tsx) за кількістю хук-викликів: `MyTurnControls` 20, `BattleScreen` 18, `BattleMapStep` 15, `HazardFxCanvas` 14, `DesktopBattleLayout` 14, `BattleMap` 13.
- `useBattleActions` повертає 37 ключів; `useBattleMapScene` повертає 24; `BattleSceneValue` ~25 полів; споживачів `useBattleScene()` 66.
- Касти: `as any` 0, `as unknown as` 0, `@ts-*` 0, non-null `!.` 0; `eslint-disable` 4 (`ArtCanvas.tsx:117`, `MapToken.tsx:96`, `useBattleStartIntro.ts:68`, `useAttackSteps.ts:54`).
- Raw controls у `components/battle|fx`: 1 (було 378 у базі S3). Props-budget винятки в зрізі: 2 (`ToolTile` 11, `MapToken` 11). `system-surface-exempt`: 13 записів у зрізі (напр. `ParticipantActions.tsx` 12, `useAttackActions.ts` 11, `useAttackWizard.ts` 10) — ратчет має лише зменшуватись.
- Canvas-рушії: 2D `getContext` у ~20 файлах зрізу+lib; WebGL лише `hazard-fx`; ticker-споживачів 8 (battle: FogSurface, HazardFxCanvas, MotionBackground, weather; fx: stage, auras/loop; + landing, world) — один спільний цикл, паралельних рушіїв анімації не знайдено, окрім камерних rAF (M5).
- Core-literals: імена систем/модулів у зрізі 0; `maze` поза `modes/maze` 43 згадки (I1).
