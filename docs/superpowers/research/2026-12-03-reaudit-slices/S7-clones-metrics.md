# S7 (пере-аудит): клони і метрики розміру (main 2a74f548e; база 2026-11-28, 8e5a03984)

Методологія та сама: власні node-скрипти `/private/tmp/claude-501/-Users-silentfox-Work-dnd-tracker/a1efe68c-ea7d-4ca5-bd37-e76c663bf80f/scratchpad/{metrics,clones2}.js` над lib/ components/ app/ systems/ без `__tests__`/`*.test.*`. Функції >120: regex-евристика по top-level `function`/`const =>` + підрахунок дужок (верхня межа; одиничні хибні спрацювання, напр. `sameSide` у `triggers.ts:90` рахується 364 рядки через об'єктний літерал нижче; відкинуто вручну, тому 357 -> 356). Клони: вікно 12 непорожніх рядків без імпортів/коментарів, вікна з >6 входженнями відкинуто. Тести/tsc/eslint не запускались. `pnpm cycles`: 0 SCC (0.9 с).

## Scores

| Dimension | 2026-11-28 | Now | Why |
|---|---|---|---|
| Duplication / reuse | 7.5 | **7.5** | 4 з 7 клонових пар бази зникли (GroupAccordion, useWorldEditorPage/useWorldPlay, persist-consumables/ingredients, add-participant/refresh-sources), 3 лишились. Повторний скан знаходить ще ~24-40 груп >=12 рядків (дзеркальні Create/Edit-форми, Counter/ReactionWindowDialog) яких база не показала (різниця в сканері, не обов'язково регрес). Локальні `clamp`/`signed` лишились, зате inline-clamp зафіксовано ratchet-ом. |
| Code quality | 6.5 | **7.0** | Файлів >500: 46 -> 29, >700: 7 -> 5, макс. файл 1435 -> 807. Але касти й suppress-и далі ростуть/не падають: `as never` 52 -> 57, `eslint-disable` 23 -> 28; `as unknown as` 59 -> 55. |
| Decomposition | 6.0 | **8.0** | Усі 8 god-файлів/функцій бази розрізані на фасад + папку кроків (див. нижче); у топі функцій тепер лише UI-форми й дані. Мінус: 356 функцій >120 лишаються (форми, `outcome.ts`, `effects.ts`). |
| Core<->systems | 8.0 | **8.0** | Поза зрізом S7 (не перемірювано); нові ratchet-и `system-core-imports-exempt` (8.9 КБ), `system-vocab-exempt` (1.9 КБ), `system-surface-exempt` 16846 -> 17337 Б (дрібне зростання). |

## Metrics (було -> стало)

| Метрика | Було | Стало |
|---|---|---|
| Файлів TS/TSX (без тестів) | 5098 | 5453 (+7%; скрипт рахує і .tsx поза types/) |
| Файли >500 / >700 / >1000 | 46 / 7 / 1 | 29 / 5 / 0 |
| Функції >120 / >150 (евристика) | ~420 / n/a | 356 / 198 |
| Хуки (use*.ts) >300 рядків | n/a | 3 (useSpellBook 390, useBattleMapEditor 351, useAttackActions 347) |
| `as unknown as` | 59 | 55 |
| `as never` | 52 | 57 (гірше) |
| `as any` / `@ts-ignore` | 0 / 0 | 0 / 0 |
| `eslint-disable` | 23 | 28 (гірше) |
| non-null `!.` в рушії (battle utils+server) | 10 | 9 (грубий regex) / 2 (суворий `X!.`) |
| Inline clamp (Math.max..Math.min) | 114 | 86 |
| `ratchets/clamp-inline-exempt.json` | n/a | 43 файли, 2682 Б |
| props-budget-exempt | 398 Б | 398 Б (без росту) |
| ui-scale-exempt | 3716 Б | 3738 Б |
| Клони (група файлів, вікно 12) | 7 пар | 27 груп (без `}`-рядків) / 44 (з ними); з 7 бази лишилось 3 |
| `pnpm cycles` | 0 SCC | 0 SCC |

Top-15 файлів зараз: effects.ts(abilities/schema) 807; abilities/registry/effects/index.ts 773; spells/model/schema.ts 773; spell/cast/outcome.ts 753; schemas/battles.ts 710; registry/effects/hp.ts 676; constants/api-errors.ts 626; server/battles/operations.ts 615; turn/turn-start.ts 611; grid/layout.ts 603; balance/fair.ts 588; spell/cast/effects.ts 588; attack/process/run.ts 581; server/battles/record-service.ts 580; compendium-import/feature-resolution.ts 571.

Top функцій (евристика): choiceSelections (`lib/utils/characters/choices/selections.ts:137`) 354; SpellFormPowerFields 361 (`components/spells/form/fields/SpellFormPowerFields.tsx:32`); ChoicesEditor 344 (`components/choices/editor/ChoicesEditor.tsx:41`); LimitsSection 333 (`components/abilities/sections/LimitsSection.tsx:29`); SpellFormEffects 324 (`components/spells/form/forms/SpellFormEffects.tsx:56`); BattleMap 322 (`components/battle/map/BattleMap.tsx:51`); CampaignSettingsDialog 318; ArtifactForm 314; SpellTargetingFields 301; useAttackActions 299 (`lib/hooks/battle/attack/useAttackActions.ts:48`); SpellResolutionFields 298; ChoiceListEditor 297; resolveSpellAttack 296 (`spell/cast/outcome.ts:89`); QuestEditor 286.

## Baseline findings status

| # | Знахідка | Статус | Тепер |
|---|---|---|---|
| I1 | `resolve-attack.ts` 1435 / `resolveAttackCore` 629 | закрито | Файл видалено; `systems/wfrp/rules/combat/resolve-attack/` (core.ts: `resolveAttackCore` 7 рядків; melee 404, ranged 328, setup 266; всього 1422 на 10+ файлів) |
| I2 | `dm/world/page-client.tsx` 959 / `WorldEditorPageClient` 897; `useWorldEditorPage` 483 | закрито | page-client 89 рядків; `useWorldEditorPage.ts` 141 + `lib/hooks/world/editor-page/` |
| I3 | `useMapArtEditor` 735 / 581 | закрито | 101 рядок + `lib/hooks/battle-maps/map-art-editor/{useArtTools 259,useArtHistory 178,...}` (саме запропонований поділ) |
| I4 | `castSpell` 608, `spell-targeting.ts` 746 | частково | `cast/index.ts` 108 рядків, `castSpell` 82 (`:27`), `spell-targeting.ts` 23 (фасад). Але `cast/outcome.ts` 753 і `cast/effects.ts` 588 тепер самі великі, `resolveSpellAttack` 296 рядків |
| I5 | Тренд кастів | не виправлено (змішано) | `as unknown as` -4, але `as never` +5 і `eslint-disable` +5; ratchet на кількість касту відсутній (є лише clamp/props/ui-scale) |
| I6 | Клони: SpellGroupAccordion==SkillGroupAccordion; useWorldEditorPage==useWorldPlay; persist-consumables==ingredients; add-participant==refresh-sources | закрито | у повторному скані не знайдено |
| I6 | ActiveBattleBanner==BattleRow (`:19`/`:17`); CompendiumMediaReport==CompendiumReportCards (`:97`/`:43`); Desktop==MobileBattleLayout (`:35`/`:30`) | лишилось | 14-16 / 15 / 12 рядків |
| M1 | локальні `clamp`/`clamp01`/`isRecord`/`signed` | частково | `stamp-snap.ts` clamp і `choice-help.ts` isRecord прибрано; лишились `components/fx/runtime/easing.ts:3` clamp01, `systems/wfrp/ui/rules/TablesSection.tsx:23`, `lib/utils/battle/view/damage-breakdown.ts:11` signed (+`common/dice-bonus-line.ts:5`, `compendium-import/adapters/item-effects.ts:41`); локальні clamp: `hint-position.ts:24`, `useTokenAnchor.ts:53`, `HpInline.tsx:32`, `RecipeForm.tsx:107` |
| M2 | 114 inline clamp | частково | 86; є ratchet `clamp-inline-exempt.json` (43 файли) |
| M3 | 5 pan/zoom стеків | лишилось | `usePanPinch`, `useViewport`, `useMapCamera`, `useGraphViewport`, `usePuzzleDrag` усі на місці |
| M4 | ProfileEditor 473, SpellFormEffects 336, ChoicesEditor 344, LimitsSection 329, SummonInlineEditor 323 | частково | ProfileEditor файл 220 (закрито); SpellFormEffects 324 / ChoicesEditor 344 / LimitsSection 333 / SummonInlineEditor ~300 лишились |
| M5 | `api-errors.ts` 687 | майже без змін | 625 рядків, не розбито за доменами |
| M6 | props-budget ріст | закрито | 398 Б, без росту |
| M7 | поверхня systems->battle | лишилось | `system-surface-exempt` 17337 Б (було 16846) |
| WorldMapView 607, `from-character.ts` 800, `map-scene.ts` 790, `counter-window-mutation`, `run-battle-mutation` 684 | закрито | 140 / `participant/from-character/{stats 263,resources 240}` / 66 / 85 / 114 (+ папка `run-battle-mutation/` 798 на 6+ файлів) |

## New findings

- **N1 (I)** Нові топ-файли після розрізання: `lib/utils/battle/spell/cast/outcome.ts` 753 (`resolveSpellAttack` `:89` 296 рядків), `cast/effects.ts` 588; `lib/utils/abilities/schema/effects.ts` 807 і `registry/effects/index.ts` 773 (раніше 604); `lib/utils/spells/model/schema.ts` 773. Схеми/реєстри, ризик нижчий, але ratchet на розмір відсутній.
- **N2 (I)** Дзеркальні форми: `components/feats/FeatForm.tsx:116` == `components/races/RaceEditForm.tsx:86` (29-31 рядки); `UnitCreateForm.tsx:36` == `UnitEditForm.tsx:60` (16); `components/battle/counter/CounterWindowDialog.tsx:113` == `ReactionWindowDialog.tsx:127` (27-29); `lib/hooks/ai/useAiProposals.ts:84` == `useAssistantIntents.ts:98` (17-21). Fix: спільний content-form / window-dialog шар. Effort M.
- **N3 (M)** `components/abilities/fields/AmountField.tsx:221` == `FlatField.tsx:103` (16-18); `components/spells/form/effects/SpellEffectCard.tsx:95` == `editors/ChooseOneOptionCard.tsx:119` (20); `components/feats/FeatCard.tsx:40` == `systems/d20/ui/content/backgrounds/BackgroundCard.tsx:33` (16-18); `components/choices/editor/ChoicesEditor.tsx:144` == `picker/ChoiceWizard.tsx:176` (13-15); `systems/wfrp/rules/combat/mitigate.ts:85` == `rules/magic/spell-damage.ts:127` (15, дубль «зняти HP», канон `direct-damage.ts:35`); `utils/abilities/registry/effects/control.ts:34` == `:107` (16, внутрішній клон).
- **N4 (M)** Хуки >300: `lib/hooks/battle/spells/useSpellBook.ts` 390, `lib/hooks/battles/setup/useBattleMapEditor.ts` 351, `lib/hooks/battle/attack/useAttackActions.ts` 347 (функція 299 рядків, `:48`); ще й клон `useAttackActions.ts:49` == `useAttackWizard.ts:221` (12).
- **N5 (M)** Форм-компоненти 300-360 рядків залишаються основним джерелом довгих функцій: SpellFormPowerFields 361, SpellTargetingFields 301, SpellResolutionFields 298, ArtifactForm 314, CampaignSettingsDialog 318, QuestEditor 286, `BattleMap.tsx:51` 322.
- **N6 (M)** `eslint-disable` 28 і `as never` 57 без ratchet; топ `as unknown as`: `lib/utils/abilities/schema/effects.ts` (3), `lib/utils/rules/schema.ts`, `lib/utils/battle/store/participant-patch.ts`, `lib/server/templates/bundle.ts` (по 2).

## Top fixes
1. Ratchet на кількість `as unknown as`/`as never`/`eslint-disable` (S).
2. Розбити `cast/outcome.ts`+`effects.ts`, `resolveSpellAttack` (M).
3. Спільні Create/Edit-форми (Feat/Race/Unit) і Counter/Reaction-діалоги (M).
4. Дорізати форми >300 рядків на секції; три хуки >300 (M).
5. Довести clamp/signed/clamp01 до канону, об'єднати 5 pan/zoom стеків (S/M).
