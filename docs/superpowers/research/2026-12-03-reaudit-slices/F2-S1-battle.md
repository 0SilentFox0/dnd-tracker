# Re-audit F2 + S1: бойовий рушій/сервер і battle UI/хуки (main 2a74f548e)

База: F2-battle-engine.md і S1-battle-ui.md (2026-11-28, main 8e5a03984). Лише читання; тести/tsc/eslint не запускались. Довжини функцій — AST-скрипт (вкладені замикання/arrow рахуються окремо, тому фабрики дають пару «named + anon»); для S1 база мірила евристикою «до `}` у колонці 0», тож числа функцій у UI не порівнянні 1:1 (позначено).

## Scores

| Область / вимір | 2026-11-28 | Зараз | Чому |
|---|---|---|---|
| **Бойовий рушій і сервер (F2)** | 7.9 (середнє) | **8.5** | Усі 5 Important закриті або майже закриті, інваріанти CLAUDE.md тримаються |
| — Якість коду | 7.5 | 8.0 | `castSpell` 608 -> ~80 рядків, 0 файлів >700 і 0 у utils >800; нема `any/ts-ignore`. Мінус: 21 функція >150 лишається у utils, `as X` 212+94, `!` 10 |
| — Декомпозиція | 8.0 | 8.5 | counter-window на 5 файлів (мутація 85 рядків), `run-battle-mutation` -> тека з 7 фазами, `from-character` -> тека, `spell-targeting` -> тека, `map-scene` 66 рядків. Лишились god-функції 200-300 у `outcome.ts`, `advance-turn.ts`, `turn-start.ts` |
| — Дублювання | 8.0 | 8.0 | `reanchorTurnIndex`, `participantDistance` додані, `newBattleAction` 15 споживачів. Лишились годинники/скелети `BattleAction` і клони M8 (не перевірено повторно) |
| — Core<->systems | 7.5 | 8.5 | `d20-rider`/`weapon-mastery` перенесені в `systems/d20/rules`, лексикон WFRP зник із ядра магії, `morale` лишився лише в `from-character/resources.ts` |
| **Battle UI + хуки (S1)** | 7.9 (середнє) | **8.4** | Контекст розділений, хуки по підпапках, дублі зведені до common, maze-витік із core UI усунуто |
| — Якість коду | 8.0 | 8.0 | 0 файлів >500 (було 1), `eslint-disable` 14 у зрізі (було 4, не перевіряв причини), `console.*` 3. 53 функції >150 у fx без змін, hook/component-god-функції лишились (див. I-N1) |
| — Декомпозиція | 8.0 | 8.5 | `lib/hooks/battle` 115 плоских файлів -> 2 + 10 підпапок; `useBattleMapScene` 286 -> 166 рядків; `GridCalibration` 275 -> 145; `MyTurnControls` 418 -> 132; `ConditionsDialog` 326 -> 118 |
| — Дублювання / reuse | 7.0 | 8.0 | storage-хуки на `createStorageValue`, `useEscape` 10 з 12 споживачів, `useNow` у common, `setInterval` 3 -> 1. Лишились 2 ручні Escape, ~11 ручних clamp, hex-константа |
| — Core<->systems / boundary | 8.5 | 8.5 | 0 систем у зрізі; maze у core UI лише в dev/playground та реєстрі режимів. `spellSlots` у `MyTurnControls` більше немає |

## Baseline findings status

### F2
- **I1 castSpell 608 рядків** — ЗАКРИТО. `lib/utils/battle/spell/cast/index.ts:27` ~80 рядків (файл 108); фази винесені: `prepare-cast-test.ts`, `begin-sustain.ts`, `fizzle.ts`, `cast-test.ts`, `finish.ts`, `init-cast.ts` та ін. Але тека виросла (5075 рядків, `outcome.ts` 752, `effects.ts` 587) і `resolveSpellAttack` 296 / `resolveOutcome` 282 у `outcome.ts:89,454` — god-функції переїхали, а не зникли (ЧАСТКОВО по суті).
- **I2 counter-window 329 / runGuardedBattleOperationCore 287 / createSpellMutation 188** — ЧАСТКОВО/ЗАКРИТО. `counter-window-mutation.ts` 85 рядків + `answer.ts`, `reaction-window.ts`, `resolve.ts`, `deps.ts`; `run-battle-mutation.ts` 114 рядків + `run-battle-mutation/{guard,plan,persist,emit,settle,preview,types}.ts`. Лишилось: `createSpellMutation` 204 (`mutations/spell/spell-mutation.ts:64`, було 188, погіршилось), `createAttackMutation` 151, `finalizeCast` 140. Ціль «0 функцій >150 у lib/server» — 3 named (spell/attack-мутації, `finalizeCast`).
- **I3 removeEffects bypass x4** — ЗАКРИТО (3 з 4 явно): `actions/effects.ts:82` і `systems/deathsaves/rules/state.ts:74` на `removeEffects`; `d20-rider/held.ts` -> `systems/d20/rules/rider/held.ts`; `participant/fallen.ts:42` викликає `removeEffects`. Залишок: `fallen.ts:18` (`keptEffects` читання, не видалення) і `:53` (`withActiveEffects` з filter по `kept` після каскаду) — це відновлення збережених, не обхід; на розсуд.
- **I4 d20/WFRP-лексика в ядрі** — ЗАКРИТО переважно. `lib/utils/battle/d20-rider` і `weapon-mastery` відсутні (тепер `systems/d20/rules/rider/`, `systems/d20/rules/attack/weapon-mastery/`); `avertMiscast/armourSl/channelTarget/slBonus` у `lib/` лише в `lib/utils/spells/model/schema.ts` (модель даних); `spellSlots` у counter-window — тепер через `ruleSystemOf(rules).magic.resource?.slotKeyFor` (`counter-window/deps.ts:69`). `moraleCap` — тільки `from-character/resources.ts`; `artifactSets` у `lib/utils/battle|server/battles` не знайдено.
- **I5 великі файли** — ЗАКРИТО. `from-character.ts` -> теки `from-character/{attacks,resources,spells,stats,index}` (макс. 263); `spell-targeting.ts` -> `spell/targeting/*` (макс. 268); `map-scene.ts` 790 -> 66 рядків. Файлів >700 у utils+server: 1 (раніше 3; `outcome.ts` 753); >500: 14 (було 17).
- **M1 inflictWounds x4 (wfrp)** — не перевіряв (систем-зріз, поза моєю областю).
- **M2 participantDistance** — ЗАКРИТО: `grid/occupancy.ts`, споживачі `chain.ts`, `berserk.ts`, `nearest.ts`, `reach-check.ts`, `spell-pick.ts`.
- **M3 reanchorTurnIndex** — ЗАКРИТО: `lib/utils/battle/turn/reanchor-turn-index.ts`, використаний у `patch-participant-mutation.ts` і `maze-tunnel.ts`.
- **M4 годинник/скелети BattleAction** — ЛИШИЛОСЬ: 22 рядки `Date.now()/new Date()` у `lib/utils/battle` (було 20), у т.ч. ручні скелети `turn/advance-turn.ts:356,381`, `run-advance-turn-loop.ts:79,201`, `victory.ts:200`, `berserk.ts:62`, `turn/effects.ts:214`; `Math.random` як seed `crit-choice/run-with-crit-choice.ts:37`.
- **M5 двічі ловиться planAudio** — ЛИШИЛОСЬ частково: `pipeline-deps.ts:59` `console.error` уже єдиний для audio, але в чистому пайплайні лишився `run-battle-mutation/persist.ts:45` `console.error('[battle] after-save hook failed')`.
- **M6 касти** — ЛИШИЛОСЬ: `as X` 212 (utils) + 94 (server) = 306 (було 299), `as unknown` 3 (було 7), `!` 10 (було 10). Не проходив по кожному місцю.
- **M7 позиційні параметри** — ЛИШИЛОСЬ: 114 (utils) + 22 (server) = 136 функцій >=5 параметрів (було 131).
- **M8 клони** — НЕ ПЕРЕВІРЯВ (власний сканер не повторював).
- **M9 глибокі імпорти systems -> рушій** — ЧАСТКОВО: існує `lib/utils/battle/kit/index.ts`, `systems/deathsaves/rules/state.ts` вже імпортує `@/lib/utils/battle/kit`; кількість глибоких імпортів не перераховував.

### Інваріанти CLAUDE.md (перевірено)
- `runBattleMutation`: 36 файлів у `app/api/.../battles` посилаються на нього; жодного `prisma` у маршрутах battles.
- snapshot+snapshotHash: єдиний писар `lib/server/battles/store/save-battle.ts:97,363,375` (UPDATE/createMany/deleteMany) — тримається.
- `currentTurnIndex` у БД пишеться лише в store; `applyDamageConsequences` у 15 файлах (було ~7 місць), обходів не шукав повторно поза базою. Дельти (`ClientBattleDelta`) без змін.
- Чистота `lib/utils/battle`: імпортів server/db/next/react не шукав повторно крім clock/console (див. M4/M5).

### S1
- **I1 maze-витік у core** — ЗАКРИТО. `ParticipantRow`/`ParticipantActions` більше не мають maze; поза `modes/maze` лишаються: `lib/hooks/battle/modes/{actions,tools}.ts` (реєстр, прийнятно), `components/battle/modes/registry.tsx`, і `lib/hooks/battle/dev/{useBattleMapPlayground,playground-click,playground-demo}.ts` (`'maze-mark'`, `mazeMarkSymbol` — 33 згадки, усі dev/реєстр). ЧАСТКОВО для dev-коду. `modes/actions.ts:18-24` усе ще жорстко `maze: {...}` + `{...byMode.maze}` — шов не generic.
- **I2 плоска папка hooks/battle** — ЗАКРИТО: 140 файлів у 10 підпапках (`scene` 31, `map-tools` 19, `attack` 15, `turn` 15, `modes` 13, `dm` 13, `spells` 10, `camera` 9, `fx` 9, `dev` 4); у корені 2 файли. Мінус: барель `index.ts` 195 рядків (було 145).
- **I3 storage-хуки** — ЗАКРИТО: `useHudVisibility`, `useBattleViewMode`, `useFogMemory` використовують `createStorageValue/useStorageValue`.
- **I4 ручні Escape** — ЧАСТКОВО: `useEscape` у 10 файлах; лишилось 2 ручні (`components/battle/map/edges/DoorMenu.tsx:57`, `components/battle/dm/tools/DmToolsDrawer.tsx:140` з `defaultPrevented`).
- **I5 монолітні оркестратори** — ЧАСТКОВО: `useBattleMapScene` 286 -> 166 (`useMapSceneTools/View/Model/Clicks`), `GridCalibration` 145, `useMazeTools` 218 -> 213 (майже без змін), `BattleMapPlayground` 201 -> 213. Нові найбільші: `BattleMap` функція 322 (`map/BattleMap.tsx:51`), `useSpellBook` 311, `useAttackActions` 299, `MapStageImpl` 268, `useBattleSceneValue` 249, `useBattleMapPlayground` 247, `useMapCamera` 239, `ParticipantActions` 235.
- **I6 BattleSceneContext 66 споживачів** — ЗАКРИТО: `useBattleScene()` викликається у 2 місцях; 89 файлів на зрізах `useBattleSceneData/Intents/Actions` (`scene/sceneContextHooks.ts`). Профайлером не мірял.
- **M1 useBattleActions 37 хуків** — ЛИШИЛОСЬ (файл тепер `lib/hooks/battle/dm/useBattleActions.ts`, не перевіряв розмір фасаду).
- **M2/M3 MyTurnControls / ConditionsDialog** — ЗАКРИТО (132 / 118 рядків).
- **M4 годинники** — ЗАКРИТО переважно: `setInterval` у зрізі 1 (`map/layers/MapBleed.tsx:79`, redraw), є `lib/hooks/common/useNow.ts`.
- **M5 rAF-цикли камери** — ЛИШИЛОСЬ (не змінювалось).
- **M6 clamp** — ЧАСТКОВО: 11 входжень `Math.min(..Math.max(` (було 31).
- **M7 FX** — ЛИШИЛОСЬ: 150 файлів/23 432 рядки; `shapes.ts` розділений на `runtime/shapes/` (>500 файлів у зрізі 0); функцій >150 у fx 53 (AST, з anon-дублями), `slow.ts:111` 308, `avatar.ts` 265, `phoenix.ts` 250; `wing()` досі локальна в `phoenix.ts:42`.
- **M8 гекс-константа** — ЛИШИЛОСЬ: `Math.sqrt(3)` у `list/BattleMapThumb.tsx:17` і `fx/animations/spellward.ts:48`.
- **M10 dev/demo у prod-дереві** — ЧАСТКОВО: `lib/hooks/battle/dev/` (4 файли) і `components/battle/dev/` (+`demo/`) виділені в підпапки, не lazy перевіряв.
- **M11 console.*** — ЛИШИЛОСЬ: 3. **M12 порожні catch** — не перевіряв повторно.

## New findings

### Important
- **N1 God-функції в бойовому рушії виросли в сусідніх файлах.** `lib/utils/battle/spell/cast/outcome.ts:89` `resolveSpellAttack` 296, `:454` `resolveOutcome` 282 (файл 753), `turn/advance-turn.ts:101` `advanceFrom` 249, `turn/turn-start.ts:145` `applyStartOfTurnDamage` 247, `flows/attack-flow.ts:150` 235, `flows/spell-flow.ts:153` 227, `attack/process/hit.ts:57` 227, `spell/zone-fire.ts:78` 225, `attack/process/compute.ts:97` 222. Всього 21 named-функція >150 у utils (було 26 для utils+server+routes — тенденція вниз, але вершини лишились).
- **N2 `createSpellMutation` росте** (188 -> 204, `mutations/spell/spell-mutation.ts:64`) попри розбиття на файли; ще `cast-execute.ts:244` `finalizeCast` 140.
- **N3 UI/hook god-функції (за AST):** 16 функцій >=200 рядків у `components/battle` + `lib/hooks/battle` (напр. `BattleMap.tsx:51` 322, `useSpellBook.ts:79` 311, `useAttackActions.ts:48` 299). База мірила інакше (6 поза fx) — пряме порівняння недоступне, але декомпозиція компонентів/хуків-оркестраторів закрита не повністю.

### Minor
- **N4** `lib/hooks/battle/modes/actions.ts:18-24` — `{ ...byMode.maze }` жорстко зашитий, шов режимів не узагальнений.
- **N5** `lib/hooks/battle/index.ts` 195 рядків (барель росте з 145).
- **N6** `eslint-disable` у battle UI/hooks 14 (було 4) — потрібна перевірка причин.
- **N7** `useBattleSceneValue` (`scene/useBattleScene.ts:46`) 249 рядків однією функцією — оркестратор переїхав із `useBattleMapScene`.

## Metrics

| Метрика | 2026-11-28 | Зараз |
|---|---|---|
| F2: файлів не-тести (utils+server) | 607 вкл. routes | 530 + 108 (+ routes) |
| F2: рядків utils / server | 67 876 разом | 58 587 / 15 106 |
| F2: файлів >500 / >700 (utils+server) | 17 / 3 | 14 / 1 |
| F2: функцій >=120 (named+anon) | 50 | 37 + 12 = 49 |
| F2: named >150 | 26 (з routes) | 21 utils + 3 server |
| F2: `castSpell` | 608 | ~80 |
| F2: `as X` / `as unknown` / `!` | 299 / 7 / 10 | 306 / 3 / 10 |
| F2: >=5 параметрів | 131 | 136 |
| F2: Date.now/new Date у utils/battle | 20 | 22 |
| S1: файлів не-тести (components/battle+fx+hooks) | 554 | 584 (+ fx 150) |
| S1: рядків | 66 009 | 67 710 |
| S1: файлів >500 | 1 | 0 |
| S1: hooks/battle файлів у корені | 115 | 2 |
| S1: `useBattleScene()` викликів | 66 | 2 |
| S1: ручні Escape / useEscape | 10 / 2 | 2 / 10 |
| S1: ручних `Math.min(Math.max` | 31 | 11 |
| S1: `setInterval` годинники | 3 | 1 |
| S1: функцій >=200 (поза fx) | — | 16 |
| S1: fx named >150 | 19 (>=120) | 53 (AST, з anon) |

Не перевірено: тести/tsc/eslint, M1/M8 клони, поведінка I3, причини 14 `eslint-disable`, ре-рендери після розділення контексту.
