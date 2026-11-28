# F2: бойовий рушій і сервер (main 8e5a03984)

Обсяг: `lib/utils/battle/**`, `lib/server/battles/**`, `app/api/campaigns/[id]/battles/**`. База порівняння: `3fdfcfeed` (виміряно тим самим AST-скриптом на `git archive` бази) і звіти `2026-11-18-reaudit-slices/{S7-core-quality,F3-boundary,S11-clones}.md`. Окремого зрізу бойового рушія в попередньому аудиті не було, тому колонка «база» — загальнорепозиторна оцінка відповідного рядка.

## 1. Оцінки

| Вимір | База | Зараз | Чому |
|---|---|---|---|
| Якість коду | 8.0 | **7.5** | 0 `any`/`@ts-ignore`/TODO, 1 `eslint-disable`, 0 циклів. Але функцій ≥120 рядків 41 → 50, >150 рядків 19 → 26, `castSpell` 468 → 608, ціль «0 функцій >150 у lib/server» знову порушена (2), файлів >700 рядків 1 → 3 |
| Декомпозиція | 9.5 (шари) | **8.0** | Шари бездоганні: 42 `route.ts` на 583 рядки (макс. 57), 0 prisma у маршрутах, один писар snapshot. Мінус за god-функції рушія, що ростуть (каст, вікно контрзаклинання, ядро пайплайна), і 131 функцію з ≥5 позиційними параметрами |
| Дублювання | 7.0 | **8.0** | 9 пар клонів ≥10 рядків на 607 файлів (разом із `systems/*/rules`), 28 пар ≥7 рядків (було 24). Математика дальності вся на `footprintDistance`. Лишились дрібні обгортки й ручні скелети `BattleAction` |
| Core↔systems | 6.5 | **7.5** | У зрізі 0 імпортів `@/systems/*`, 0 літералів систем, 0 записів у ratchet-ах, 134 виклики `ruleSystemOf` як єдиний шов. Лишок: d20-механіки як теки ядра (`d20-rider`, `weapon-mastery`), словник шва магії з термінів WFRP, `morale`/`artifactSets` у ядрі |

## 2. Перевірка інваріантів CLAUDE.md (усі тримаються)

- **`runBattleMutation`**: 35 із 42 маршрутів викликають його (74 згадки); решта 7 — читання й CRUD запису через `readBattle*`, `battleRecordHttp`, `readBattleAudio`/`commandBattleAudio`, `runSystemBattleRoute`. Жоден `route.ts` не імпортує prisma.
- **snapshot + snapshotHash**: єдине місце запису `battle_participants` — `lib/server/battles/store/save-battle.ts:97` (raw `UPDATE`) і `:363` (`createMany`); інших писарів у `lib`, `app`, `systems` немає.
- **Дельти**: `respondWith` (`lib/server/battles/run-mutation.ts:35-52`) віддає `{ delta, response }`; повна сцена лише в режимі preview. Pusher шле `battle-delta` з `fitOrRefetch` (`pipeline/battle-response.ts:316-378`).
- **`applyDamageConsequences`**: 7 місць виклику після примітива (`common/action-flow.ts`, `turn/turn-start.ts:202`, `spell/pending-hits.ts`, `grid/hazard.ts`, `damage/resisted-ability-damage.ts`, wfrp `resolve-attack.ts`, `grapple-mutation.ts`) + ін'єкція `ctx.applyDamage` у wfrp; ручна правка HP DM-ом іде через `settleStatusChange` (`patch-participant-mutation.ts:230,322`). Обходів не знайдено.
- **`advanceTurn`**: запис `currentTurnIndex` у БД лише в `save-battle.ts:303` і `record-service.ts:295` (створення). Інші зміни `turnIndex` — перепривʼязка індексу після зміни складу, не просування ходу (див. M3).
- **Чистота `lib/utils/battle`**: 0 імпортів `@/lib/server`, `@/lib/db`, `next/*`, `react`; один value-імпорт `Prisma` (`store/history.ts:1`).
- **Закрито з бази**: редакція учасників тепер allowlist (`view/redact-participants.ts:23` `PUBLIC_BATTLE_KEYS`), на читанні snapshot зʼявився `joinableSnapshotSchema` (`store/snapshot-schema.ts:26`), rate limit бойових мутацій `failClosed: true` (`pipeline-deps.ts:44`), `spell-mutation.ts` 1008 рядків розбито на 8 файлів (1493 разом, головний фабричний файл ще з функцією 188 рядків).

## 3. Знахідки

### Critical
Немає.

### Important

**I1. `castSpell` — 608 рядків і росте (+140 з бази).** `lib/utils/battle/spell/cast/index.ts:82`. Приріст дав тест касту системи: гілка `magic.tested` (`:177-262`), overcast (`:270-289`), два майже однакові блоки fizzled/cancelled (`:398-411` і `:414-428`, клон 11 рядків), sustain (`:432-462`). Тека `spell/cast/` уже 3617 рядків, але оркестратор лишається монолітом. Фікс: винести фази у файли теки — `prepare-cast-test.ts` (вибір `percentile`, `rollCastTest`, `avertMiscast`, `applyCastExtension`, overcast → один обʼєкт `CastTestPhase`), `begin-sustain.ts`, і одну `fizzle(state, settle, cancelledBy?)`; `castSpell` лишити послідовністю 6–8 викликів.

**I2. Ціль «0 функцій >150 рядків у `lib/server`» знову порушена.** `createCounterWindowMutation` 329 рядків (`lib/server/battles/mutations/counter-window/counter-window-mutation.ts:91`, новий файл, 419 рядків; усередині замикання `close`, `closeResolve`, `passOpen`, `answered`, `answerFor` і диспетчер на 125 рядків від `:294`), `createSpellMutation` 188 (`mutations/spell/spell-mutation.ts:60`). Поряд у чистому пайплайні `runGuardedBattleOperationCore` 215 → 287 (`lib/utils/battle/pipeline/run-battle-mutation.ts:316`): додались план бою, `planAudio`, `afterSave` (`:486-506`). Фікс: замикання вікна контрзаклинання винести у функції модуля з явним `deps` (`close-window.ts`, `answer.ts`), у фабриці лишити диспетчер; ядро пайплайна розбити на `guard → mutate → plan → persist → publish`.

**I3. `removeEffects` обходять у чотирьох місцях.** Пряме `activeEffects.filter` без каскаду `linkedTo` і без `syncExhaustion` (`conditions/query.ts:112-137`):
- `lib/utils/battle/d20-rider/held.ts:46` (`consumeRider`);
- `lib/utils/battle/actions/effects.ts:86` (зняття `help`);
- `systems/deathsaves/rules/state.ts:77` (`clearDeathSaves`);
- `lib/utils/battle/participant/fallen.ts:14` (масове очищення в полеглого).
Зараз ці ефекти не мають привʼязаних, тож дефекту в поведінці не видно, але правило CLAUDE.md «effect removal via `removeEffects`» порушене, і перший привʼязаний ефект дасть сироту. Фікс: замінити на `removeEffects(p, pred).participant`; для `fallen.ts` — `removeEffects(p, (e) => !keeps(e))`.

**I4. d20-механіки й назви модулів усе ще в ядрі рушія.**
- `lib/utils/battle/d20-rider/held.ts:4` (`HELD_DIE_EFFECT = 'd20Rider'`, кубик натхнення) — тека названа за системою; споживачі `crit-choice/gate.ts:15`, `crit-choice/run-with-crit-choice.ts:4`. Сканер літералів цього не бачить (точний збіг `'d20'`).
- `lib/utils/battle/weapon-mastery/{mastery,once}.ts` (5e 2024) — єдиний споживач правил `systems/d20/rules/attack/mastery.ts`.
- Шов магії названий термінами WFRP: `flows/percentile-input.ts:32-35` (`channelTarget`, `channelled`, `armourSl`), `mutations/spell/spell-mutation.ts:125` (`ingredients === 'avertMiscast'`), `spell/cast/index.ts:234,273,278,458` (`avertMiscast`, `overcast === 'dice'`, `slBonus`, `cn`).
- Слоти заклять d20 у ядрі вікна реакції: `counter-window-mutation.ts:52,79-86` (`spellSlots`, `slotKeyFor`).
- Відоме з бази (D5/D6), без змін: `morale`/`moraleCap` у `combatStats` (`store/split-participant.ts:31,124,161-166`, `store/types.ts:59`, `save-battle.ts:63`), `store/reject.ts:20` (`moraleFirst: 'moraleLog.rejectFirst'`), `participant/from-character.ts:145,776` (`artifactSets`, `ArtifactSetRowLike`), `participant/load-character-context.ts:26` і `utils/battle/participant/extract-skills.ts:12` (`SkillTree`).
Фікс: `d20-rider` і `weapon-mastery` перенести в `systems/d20/rules/` (ядро отримує rider через наявний `RiderPicker`); у контракті магії нейтральні назви (`castPreview` повертає `{ target, rows: [...] }`, `ingredients: 'optional'`, `reactionCost` замість слотів); `morale` як стат через `StatColumnsPart` (план з F3-I1).

**I5. Великі файли ростуть замість ділитися.** >700 рядків: `lib/server/battles/participant/from-character.ts` 733 → 800, `lib/utils/battle/grid/map-scene.ts` 694 → 790, `lib/utils/battle/spell/spell-targeting.ts` 644 → 746 (`resolveRaw` 231 рядок, `:409`). Усього >500 рядків 17 файлів (було 16), перелік у розділі 5. Фікс: `from-character.ts` → `character-spellcasting.ts` (`:206-320`), `character-abilities.ts` (`:422-545`), `character-stats.ts` (`:602-660`); `spell-targeting.ts` → окремий файл на вид прицілювання (`template`, `chain`, `self/aura`) з мапою обробників замість `resolveRaw`.

### Minor

**M1. Примітив «зняти N HP» у wfrp написаний чотири рази.** Канон `systems/wfrp/rules/combat/direct-damage.ts:35` (`inflictWounds`); інлайн-копії `systems/wfrp/rules/magic/miscast.ts:107-131`, `rules/combat/resolve-attack.ts:409`, `server/battle/grapple-mutation.ts:201`. Усі викликають consequences, але кожна сама памʼятає про `dropBreakOnDamage`. Фікс: викликати `inflictWounds`, або дати в ядрі `loseHp(p, amount)`.

**M2. Обгортка «відстань між учасниками з урахуванням поза-карти» ×7.** `attack/process/chain.ts:45`, `turn/berserk.ts:127`, `grid/nearest.ts:16`, `grid/reach-check.ts:140`, `flows/spell-pick.ts:333`, `spell/anchored-zone.ts:62`, `systems/wfrp/rules/traits/frenzy.ts:23`. `berserk.ts:127-135` повторює пошук найближчого з `grid/nearest.ts`. Фікс: `participantDistance(a, b, grid)` і `withinFeet(a, b, feet, rules, grid)` у `grid/geometry.ts`.

**M3. Перепривʼязка `turnIndex` після зміни складу — три різні реалізації.** `mutations/participants/patch-participant-mutation.ts:160-170` (арифметика індексу), `mutations/add-participant/add-participant-mutation.ts:237-256` (інкремент у циклі), `mutations/maze/maze-tunnel.ts:50-60` (пошук за id). Фікс: `reanchorTurnIndex(before, after, currentId)` у `lib/utils/battle/turn/`.

**M4. «Чистий» рушій читає годинник і збирає `BattleAction` руками.** 20 рядків з `Date.now()`/`new Date()` у `lib/utils/battle` (поза тестами); `newBattleAction` (`common/new-action.ts:18`) має 14 споживачів, а 10 місць збирають скелет самі: `turn/advance-turn.ts:302,327`, `turn/run-advance-turn-loop.ts:79,201`, `turn/victory.ts:200`, `turn/berserk.ts:56`, `turn/effects.ts:198`. Ще `crit-choice/run-with-crit-choice.ts:32` бере `Math.random()` для seed. Фікс: `now`/`rng` через контекст, скелети через `newBattleAction`.

**M5. Помилка `planAudio` ловиться двічі, `console.error` у чистому пайплайні.** `pipeline/run-battle-mutation.ts:489-494` і `lib/server/battles/pipeline-deps.ts:54-61` — однаковий рядок `[battle-plan] audio command failed`. Фікс: лишити обробку в `pipeline-deps`, у ядрі `deps.afterResponse`.

**M6. Касти.** `as X` (без `as const`) 263 → 299, `as unknown` 3 → 7, non-null `!` 3 → 10. Нові: `spell/cast/extension.ts:21,29,35` (`ChosenEffect` через `Record`), `mutations/plan/plan-update-mutation.ts:35` (`body.triggers as unknown as PlanTrigger[]` — тип Zod-схеми не збігається з доменним), давні `store/participant-patch.ts:68,72`. Фікс: вивести `PlanTrigger` з `z.infer`; у `extension.ts` звузити юніон за `'duration' in e`.

**M7. Позиційні параметри.** 131 функція з ≥5 параметрами (було 118); найгірші `mutations/spell/cast-targets.ts:83` (8), `:175` (7), `record-service.ts:549` (7), `grid/reach-check.ts:66,125` (7), `spell/anchored-zone.ts:62` (7), `spell/spell-targeting.ts:270` (7). Суперечить правилу «групувати параметри в обʼєкти».

**M8. Клони.** `attack/process/critical-fail.ts:20-45` ↔ `attack/process/miss.ts:22-46` (9 + 11 рядків) і спільний хвіст із `run.ts:475`; `store/persist-consumables.ts:28` ↔ `store/persist-ingredients.ts:77` (11); `mutations/core-action/legendary-mutation.ts:157` ↔ `:323` і `:171` ↔ `:335`; `mutations/add-participant/add-participant-mutation.ts:63-87` ↔ `mutations/refresh-sources/refresh-sources-mutation.ts:30-54` (12); `summon/dismiss.ts:29` ↔ `transform/revert.ts:104` (9); `flows/attack-flow.ts:354` ↔ `flows/spell-flow.ts:324` (7).

**M9. Системи тягнуть глибокі шляхи рушія без публічної поверхні.** Унікальних `@/lib/utils/battle/<deep>` у не-тестах `systems/`: 74 → 86. Тести систем імпортують тестові фікстури ядра (`lib/utils/battle/__tests__/fixtures/mock-participant` 45 разів, `lib/server/battles/__tests__/mutations/fixtures` 30). Це дозволений напрямок, але кожне перейменування в рушії зачіпає системи. Фікс: `lib/utils/battle/kit.ts` (участник, ефекти, шкода, лог, геометрія) і фікстури в `lib/testing/battle`.

## 4. Топ-5 виправлень

| # | Що | Зусилля |
|---|---|---|
| 1 | I3: чотири прямі `activeEffects.filter` → `removeEffects` | S |
| 2 | I1: розбити `castSpell` на фази (`prepare-cast-test`, `begin-sustain`, одна `fizzle`) | M |
| 3 | I2: `createCounterWindowMutation` на файли з явним `deps`; фази `runGuardedBattleOperationCore` | M |
| 4 | I4: `d20-rider` + `weapon-mastery` у `systems/d20`, нейтральний словник шва магії; `morale` зі `combatStats` окремою задачею | L (перші два пункти — M) |
| 5 | I5 + M2/M3: розбити `from-character.ts` і `spell-targeting.ts`; `participantDistance`, `reanchorTurnIndex` | M |

## 5. Виміри

| Метрика | 3fdfcfeed | HEAD |
|---|---|---|
| Файлів (не-тести) | 532 | 607 (474 utils + 91 server + 42 routes) |
| Рядків (не-тести) | 58 041 | 67 876 |
| Тестових файлів у зрізі | — | 605 |
| Файлів >500 рядків | 16 | 17 |
| Файлів >700 рядків | 1 | 3 |
| Функцій ≥120 рядків | 41 | 50 |
| Функцій >150 рядків | 19 | 26 |
| з них у `lib/server/battles` | 0 | 2 |
| Найбільша функція | `castSpell` 468 | `castSpell` 608 |
| `as X` (без `as const`) / `as unknown` / `as any` | 263 / 3 / 0 | 299 / 7 / 0 |
| non-null `!` | 3 | 10 |
| Функцій з ≥5 позиційними параметрами | 118 | 131 |
| Пар клонів ≥7 нормалізованих рядків | 24 | 28 |
| Унікальних глибоких імпортів рушія з `systems/` (не-тести) | 74 | 86 |
| `@/systems/*` імпортів / літералів систем у зрізі | 0 / 0 | 0 / 0 |
| Цикли (`pnpm cycles`) | 0 | 0 SCC |

Файли >500 рядків (HEAD): `server/battles/participant/from-character.ts` 800, `grid/map-scene.ts` 790, `spell/spell-targeting.ts` 746, `spell/cast/index.ts` 689, `pipeline/run-battle-mutation.ts` 684, `server/battles/action-service.ts` 660, `server/battles/operations.ts` 614, `grid/layout.ts` 604, `balance/fair.ts` 590, `server/battles/record-service.ts` 579, `spell/cast/outcome.ts` 565, `attack-phase/run-attack-phase.ts` 547, `turn/turn-start.ts` 541, `server/battles/store/save-battle.ts` 529, `attack/process/compute.ts` 528, `attack/process/run.ts` 524, `turn/run-advance-turn-loop.ts` 513 (+ `flows/attack-flow.ts` рівно 500).

Функції ≥200 рядків (HEAD): `castSpell` 608, `createCounterWindowMutation` 329, `runGuardedBattleOperationCore` 287, `attackFlow` 235, `resolveRaw` 231, `resolveSpellAttack` 227, `resolveHit` 222, `computeHitDamage` 215, `advanceFrom` 215, `applyStartOfTurnDamage` 204, `spellFlow` 203.

Найбільший приріст з бази (не-тести): `counter-window-mutation.ts` +419 (новий), `grid/layout.ts` +314, `grid/hex.ts` +231 (новий), `grid/path.ts` +228, `grid/template.ts` +223, `spell/cast/index.ts` +208, тека `plan/` ~790 (нова), `map-art/` ~700 (нова). Hex-сітка локалізована добре: 48 розгалужень за видом сітки в 19 файлах, щонайменше 34 з них у `grid/`.

## 6. Не перевірено

- Тести, `tsc`, eslint не запускались; поведінкових дефектів від I3 не відтворював.
- Довжина функцій — AST за рядками від початку до кінця вузла; вкладені замикання рахуються окремо (тому фабрики мутацій дають пару «фабрика + anon»).
- Сканер клонів — власний (вікно 7 і 10 нормалізованих рядків, без імпортів і коментарів), не jscpd; параметризовані клони не ловить.
- Покриття тестами нових тек (`plan/`, `dm-tools/`, `counter/`, `map-art/`) не оцінював — це зріз тестів.
- Згадки `legendary` (191 у 32 файлах), `advantage` (89), `concentration` (56), `spellSlots` (38) у ядрі порахував, але не розбирав по одному, чи кожна йде через шов.
