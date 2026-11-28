# S7: клони і метрики розміру (main 8e5a03984, база 3fdfcfeed / S11 d871500da)

Обмеження: `pnpm dlx jscpd@4` заблоковано політикою запуску (завантаження пакета), тому клони знайдено власним скриптом (вікно 12 непорожніх рядків без імпортів/коментарів/тестів, відкинуто вікна з >6 входженнями, 5098 файлів lib/components/app/systems). Це нижня межа: структурні клони з перейменованими ідентифікаторами не видно. Метрики функцій >120 рядків рахує regex-евристика (верхня межа, вкладені замикання можуть рахуватись як окрема функція). Тести, tsc, eslint не запускались.

## Scores

| Dimension | Baseline | Now | Why |
|---|---|---|---|
| Duplication / reuse | 7.0 (S11) | **7.5** | Лише 7 клонових пар >=12 рядків проти 38 в S11 при зростанні коду на ~24% (4116 -> 5098 файлів). Примітиви консолідовані (`clamp`, `cellKey`, `isRecord`, `signed` мають канон). Лишились паралельні локальні `clamp`/`signed`/`clamp01`, 114 інлайнових clamp, 5 pan/zoom стеків. |
| Code quality | n/a (S7-core ~7) | **6.5** | `as unknown as` 47 -> 59 (+26%), `as never` 40 -> 52, `eslint-disable` 14 -> 23 (+64%): тренд негативний. 46 файлів >500 рядків, 7 >700, один файл 1435 рядків. ~420 функцій/компонентів >120 рядків (евристика). `as any` і `@ts-ignore` = 0. |
| Decomposition | n/a | **6.0** | God-хуки/клієнти: `WorldEditorPageClient` ~897 рядків, `useMapArtEditor` ~581, `WorldMapView` ~607, `resolveAttackCore` ~629 в 1435-рядковому файлі. |
| Core<->systems | n/a | **8.0** | Жодного `=== "wfrp"/"d20"` у core; `@/systems/*` з core лише через 9 файлів реєстрів/системних коренів. Ratchet-и стабільні. Мінус: 351 імпорт `@/lib/utils/battle/*` зі systems (поверхня зв'язку велика, але pure). |

## Findings

### Important
- **I1** `systems/wfrp/rules/combat/resolve-attack.ts` 1435 рядків; `resolveAttackCore` починається на :807, ~629 рядків. Найбільший файл і функція в репо (вже відмічався в минулих аудитах). Fix: розбити на pipeline-кроки (hit roll, defence, damage, crit, effects) у `rules/combat/attack/*`, ядро лишити оркестратором. Effort L.
- **I2** `app/campaigns/[id]/dm/world/page-client.tsx` 959 рядків, `WorldEditorPageClient` ~897 рядків (:63). Це порушує layering (page-client як god-component) і лежить поруч з `lib/hooks/world/useWorldEditorPage.ts` (:51, ~483 рядки, God-хук). Fix: розрізати на панелі (MapPanel, MarkerPanel, ZonePanel), кожна зі своїм хуком; page-client тільки компонує. Effort L.
- **I3** `lib/hooks/battle-maps/useMapArtEditor.ts` 735 рядків, функція :155 ~581 рядків: один хук на весь editor. Fix: розділити на useArtStamps/useArtHistory/useArtSave. Effort M.
- **I4** `lib/utils/battle/spell/cast/index.ts:82 castSpell` ~608 рядків; `spell-targeting.ts` 746. Fix: кроки cast у файли `cast/steps/*`. Effort M-L.
- **I5** Тренд кастів: `as unknown as` 47 -> 59, `as never` 40 -> 52, `eslint-disable` 14 -> 23. Fix: перегляд top-файлів (`grep -rn "as unknown as" lib components systems`), заміна на type guards/Zod-parse, ratchet на кількість. Effort M.
- **I6** Клони (знайдено, обидві локації):
  - `components/spells/list/SpellGroupAccordion.tsx:110` == `systems/skilltrees/ui/content/skills/list/SkillGroupAccordion.tsx:60` (17 р., найбільший; був у S11 як 12). Fix: спільний `GroupAccordion` у `components/common`.
  - `components/battle/list/ActiveBattleBanner.tsx:19` == `components/battle/list/BattleRow.tsx:17` (15).
  - `lib/hooks/world/useWorldEditorPage.ts:284` == `lib/hooks/world/useWorldPlay.ts:70` (13). Fix: спільний `useWorldMapState`.
  - `components/content-import/compendium/report/CompendiumMediaReport.tsx:97` == `CompendiumReportCards.tsx:43` (13).
  - `lib/server/battles/store/persist-consumables.ts:28` == `persist-ingredients.ts:77` (12); `mutations/add-participant/add-participant-mutation.ts:75` == `mutations/refresh-sources/refresh-sources-mutation.ts:42` (12): спільний helper для побудови participant з джерел.
  - `components/battle/scene/layout/DesktopBattleLayout.tsx:41` == `MobileBattleLayout.tsx:38` (12).
  Усі пари S11 (world/editor, wfrp draft hooks, assistant vs services) у цьому скані не знайдені, тобто вони, схоже, виправлені.

### Minor
- **M1** Локальні дублі примітивів: `clamp` у `lib/utils/battle/map-art/stamp-snap.ts:12` (є канон `lib/utils/common/clamp.ts:1`); `clamp01` у `components/fx/runtime/easing.ts:1` (канон-похідний `lib/utils/world/geometry.ts:11`); `isRecord` у `lib/server/compendium-import/adapters/spell-patterns/choice-help.ts:24` (канон `lib/utils/common/is-record.ts:1`); `signed` у `systems/wfrp/ui/rules/TablesSection.tsx:23` і `lib/utils/battle/view/damage-breakdown.ts:11` (канон `lib/utils/common/format.ts:1`). Fix: імпорт канону. Effort S.
- **M2** 114 інлайнових `Math.max(..Math.min(..))` (було ~68 у S11): зростання. Fix: правило ESLint no-restricted-syntax або codemod на `clamp`. Effort S.
- **M3** Pan/zoom: щонайменше 5 стеків (`usePanPinch`, `useViewport`, `useMapCamera`, `useGraphViewport`, `usePuzzleDrag`), без змін відносно S11. Effort M.
- **M4** Функції >120 рядків у UI-формах: `ProfileEditor` ~473, `SpellFormEffects` ~336, `ChoicesEditor` ~344, `LimitsSection` ~329, `SummonInlineEditor` ~323. Fix: розбиття на секції. Effort M.
- **M5** `lib/constants/api-errors.ts` 687 рядків: словник, прийнятно, але варто розбити за доменами.
- **M6** `props-budget-exempt.json` виріс 313 -> 398 байт (ratchet не лише скорочується: додано виключення).
- **M7** Core<->systems: 351 імпорт `@/lib/utils/battle/*` зі systems (354 wfrp-імпортів `@/systems/*` всередині самої wfrp складові). Pure-утиліти, але поверхня не зафіксована контрактом; перегляд `system-surface-exempt.json` (16846 байт, майже без змін проти 16981).

## Top 5 fixes
1. Розбити `resolve-attack.ts` (1435 / `resolveAttackCore` 629) на кроки: **L**.
2. Розрізати `WorldEditorPageClient` + `useWorldEditorPage` на панелі/хуки: **L**.
3. Перегляд і скорочення `as unknown as`/`as never`/`eslint-disable` + ratchet на кількість: **M**.
4. `castSpell` (608) і `useMapArtEditor` (581) на кроки/під-хуки: **M**.
5. Консолідація примітивів (`clamp`, `clamp01`, `isRecord`, `signed`, 114 інлайн clamp) і спільний `GroupAccordion`: **S**.

## Measurements
- Файлів TS/TSX (без тестів): 4116 (база) -> 5098. Рядків: lib 241.7k, components 139.0k, systems 64.5k, app 17.7k, types 5.4k. `git diff --stat 3fdfcfeed HEAD -- lib components app systems types`: 3892 файли, +200912/-26497.
- Файли >500 рядків: **46**; >700: **7**. Top 20: resolve-attack.ts 1435; dm/world/page-client.tsx 959; server/battles/participant/from-character.ts 800; world/map/WorldMapView.tsx 800; utils/battle/grid/map-scene.ts 790; spell/spell-targeting.ts 746; hooks/battle-maps/useMapArtEditor.ts 735; schemas/battles.ts 696; spell/cast/index.ts 689; server/campaigns/action-service.ts 688; constants/api-errors.ts 687; pipeline/run-battle-mutation.ts 684; server/assistant/proposals.ts 662; server/battles/action-service.ts 660; server/battle-maps/library-service.ts 636; wfrp/server/downtime-handler.ts 629; server/characters/operations/patch.ts 618; server/battles/operations.ts 614; utils/battle/grid/layout.ts 604; abilities/schema/effects.ts 604. Базової кількості >500 немає (S11 не міряв).
- Функції >120 рядків (евристика): ~420; top: WorldEditorPageClient 897, resolveAttackCore 629, castSpell 608, WorldMapView 607, useMapArtEditor 581, useWorldEditorPage 483, ProfileEditor 473, WorldFog 426.
- Касти (lib/components/app/systems/types, без __tests__), база -> зараз: `as unknown as` 47 -> 59; `as never` 40 -> 52; `as any` 0 -> 0; `eslint-disable` 14 -> 23; `@ts-ignore/@ts-expect-error` 0 -> 0.
- `pnpm cycles`: **0 SCC** (1.3 с). Baseline-файл циклів порожній.
- Ratchets (байти база -> зараз, тепер у `ratchets/`): cyrillic 100 -> 100; i18n 1143 -> 1143; import-cycles 3 -> 3; props-budget 313 -> 398 (росте); raw-controls 3; system-imports 3; system-literals 149 -> 149; system-surface 16981 -> 16846; ui-layers 3. Нові з часу бази: `grid-square-only.json` 1388 байт, `ui-scale-exempt.json` 3716 байт (68 записів).
- Клони (скрипт, вікно 12): 7 пар (S11: 38). Хелпери: `clamp` визначень 28 файлів (канон `lib/utils/common/clamp.ts`), `CHUNK_SIDE` тепер один канон `lib/utils/battle/map-storage/chunk-key.ts:3` (дублі з S11 прибрано), `cellKey` 3 файли, `debounce`/`sleep`/`formatModifier` власних визначень немає.
- Core<->systems: `=== "wfrp"/"d20"` у core 0; `@/systems/*` імпорти з core 9 файлів (реєстри/системні корені); `ext[<module>]` у core лише через `lib/utils/rules/systems/slot.ts:58` і `lib/utils/battle/types/context-ext.ts:11`; systems -> `lib/server/(battles|campaigns)` 7 імпортів; systems -> `lib/utils/battle/*` 351.
