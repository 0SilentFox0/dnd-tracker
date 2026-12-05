# Покриття здібностей 11a — ядро механік заклинань Grim — дизайн

Дата: 2026-12-05. Гілка `feat/ability-coverage-p11a` (від main `2cf251fc0`), робоча тека `../dnd-tracker-p11a`.

**Вхід:** перерахунок `docs/superpowers/research/2026-12-05-p11a-grim-spells-recount.md` (далі «перерахунок»; посилання §N і E-* ведуть туди). Канон: `~/Work/wfrp-extract/out/wfrp5/`. Overcast береться лише з `tables.json`, бо markdown-таблиця p236 зсунута на рядок. Метрика: `pnpm content:coverage --template grim-d100`, вердикти: `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` → `grim-d100.spells`, джерело даних: `data/templates/grim-d100/spells.json` (+ `i18n/uk.json`).

**План:** `docs/superpowers/plans/2026-12-05-ability-coverage-p11a-grim-spells.md`.

## 1. Мета й поділ

Частина закриває можливості E-A…E-K з перерахунку, рядки, які виправляються лише даними (§1.6), і виправлення вердиктів. Обсяг більший, ніж вміщує одна сесія контролера (~150k), тому частину розбито на дві. Кожна половина має ≤ 8 задач і власне рев'ю.

| Половина | Можливості | FULL / PARTIAL / NONE / NARR після | FULL % / F+P % |
|---|---|---|---|
| зараз | — | 59 / 105 / 59 / 29 | 26,5 / 73,5 |
| **11a-1** | E-D (формули касту й `sl`), E-J (тривалість аркуша), E-E (overcast молитов), E-B (зняття станів), E-C (ширші гранти), E-A (attribute v2) + дані й вердикти | **116 / 68 / 36 / 32** | **52,7 / 83,6** |
| **11a-2** | E-I (крити, хвороби, порча), E-H (тест системи в зонах і при русі), E-G (глобальні тест-моди), E-K (дрібні WFRP), E-F (одноразові перекидання) + дані | **135 / 59 / 26 / 32** | **61,4 / 88,2** |

Знаменник після 11a-1 — 220 (NARRATIVE 32). Перерахунок прогнозував 136/58/26 (F+P 88,2 %). Різниця в один рядок FULL → PARTIAL: ore-wrench лишається PARTIAL, бо бракує +1 AP від золота (AR → 11b). Рядки кожної половини перелічено в плані.

**11a-1 і 11a-2 — окремі сесії.** Рекомендація (див. §8, питання 4): 11a-1 зливається в локальний main після свого рев'ю, а 11a-2 іде новою гілкою `feat/ability-coverage-p11a2` від main.

## 2. Рішення

### 2.1 E-D — значення «при касті» і змінна `sl` (11a-1)

| Питання | Рішення | Чому |
|---|---|---|
| Форма значення | ядро: `CastValueSchema = z.union([number, z.strictObject({ cast: z.string().min(1).max(60) })])` у `lib/utils/abilities/schema/cast-value.ts`, експорт через `lib/utils/battle/kit` | окрема форма `{cast}` не плутається з `{formula}`, яку рушій рахує пізніше від носія (тривалості, кількості). Обхід «заморожує» лише `{cast}` |
| Коли рахується | один раз, у `applyGrantAbilities`, до запису гранту: `freezeCastValues(ability, castFormulaContext(caster, sl))` глибоко замінює кожен об'єкт рівно з ключем `cast` на `Math.floor(evaluateFormula(expandDice(f, 'average'), ctx))` | канон «AP = WPB кастера», «Fear 1 +1 за 2 SL» — це значення кастера на момент касту. Зараз формули гранту рахуються від носія, і для союзника це неправильно |
| Змінна `sl` | існує лише в `castFormulaContext(caster, sl) = { ...formulaContext(caster), sl }`. До `ABILITY_VARIABLES` не додається | SL існує тільки при касті. У постійних здібностях `sl` не має сенсу, а валідатор формул має це ловити |
| Звідки SL | `GrantAbilityInput.castSl?: number` = `state.castMargin` (для нетестових систем — `undefined` → `sl = 0`) | одне джерело, яке вже передається в `applyCastAttribute` |
| Поля WFRP, що приймають `CastValue` | `wfrpArmour.head/body/arm/leg`, `wfrpWard.value`, `wfrpPsychology.value`, `wfrpCastMod.sl`, `wfrpTestMod.sl`, `wfrpWeaponQuality.damage` (`string \| CastValue`) | рядки dusk-shroud, dread/menace-mantle, ribbon-guard, frostbite-bolt, brow-blaze |
| Незаморожений `{cast}` (талант, ручне редагування) | читачі WFRP беруть `castValueOr(v, bearer)` = формула від носія з `sl = 0`. Клемп — до меж поля | не падати на старих або чужих даних |
| Валідатор пакета | `{cast}` дозволено лише всередині `grantAbility` заклинання | поза грантом заморожувати нічого |
| Редактор | новий `FieldMeta.input: 'castValue'` (віджет як `flat`: число або текст формули з підказкою «рахується при касті; `sl` = SL касту») | ядрові поля `flat` пишуть `{formula}`, тож потрібен окремий тип |

### 2.2 E-J — `sheetEffect` з формулою й модифікаторами системи (11a-1)

- Схема (`lib/utils/spells/model/utility-effects.ts`): `duration = { amount: number(1..99) | { formula }, unit: 'round' | 'minute' | 'hour' | 'day' }`. Формула рахується при касті від кастера з `sl` (той самий `castFormulaContext`), результат клемпиться до 1..99.
- `round` у бою дає раунди напряму. Поза боєм хвилини = `ceil(n / ROUNDS_PER_MINUTE)`, мінімум 1, бо годинник рахує цілі хвилини.
- `modifiers`: `StaticEffect | SystemEffect`, де системний ефект проходить, лише якщо його рядок реєстру має `static: true` (`isStaticEffect`). Те саме поле в `SheetEffectEntrySchema`. `ActiveEffect.abilityEffects` уже читається `collectModifiers` з `systemKind`, тож `wfrpTestMod` з аркуша діє в тестах аркуша (`sheet-test` → `wfrpTestBonus`) і в бою після `sheetActiveEffects`. Тип `abilityEffects` розширюється до `(StaticEffect | SystemEffect)[]`, як і просить хвіст 8b.
- Порахована тривалість пишеться в запис (`expiresAt`), тож формула на аркуші більше не потрібна.

### 2.3 E-E — overcast молитов застосовується (11a-1)

| Питання | Рішення | Чому |
|---|---|---|
| Ядро | `CastExtension` += `rangeAddFt?: number`, `durationAddRounds?: number` (поруч із `rangeMul`/`durationMul`). `applyCastExtension` і перевірка цілей (`targeting/resolve.ts`) додають `rangeAddFt` і до дотику (`TOUCH_FEET`), а `withDuration` додає раунди | благословення дає «+6 ярдів» абсолютно, і дотик теж розширюється (канон p220: +4 SL → 1 ціль за 12 ярдів). Множник цього не виражає |
| Оголошення до кидка | `FORTUNE_INPUT` += `prayer?: Partial<Record<BlessingDimension, number>>` (кроки за виміром, 0..10). Старий `blessing` (один вимір) лишається: без `prayer` усі кроки йдуть в обраний вимір | канон дозволяє ділити кроки. Наявний UI і збережені запити не ламаються |
| `declaredExtension` для молитов | `wfrpDeclaredExtension` перестає повертати `undefined` для молитов у canon5e: оголошені кроки дають розширення (blessing: `rangeAddFt = 18·n_range`, `extraTargets = n_targets`, `durationAddRounds = 6·n_duration`; miracle: `rangeMul = 1+n_range`, `extraTargets = n_targets·maxTargets`, `durationMul = 1+n_duration`) | валідація цілей і дальності працює так само, як в arcane |
| Після кидка | `prayerExtension(kind, steps, declared, targeting)`: бюджет `⌊SL/2⌋` (`prayerSteps`) ріжеться в порядку оголошення (targets → range → duration), як `trimOvercast`. `wfrpCastTest` повертає `extension` і для молитов; `details.prayerOvercast` лишається для журналу | одна точка застосування (`applyCastExtension`) |
| Обмеження канону | `targeting.kind === 'self'` → без range/targets; заклинання без `duration` → без тривалості; miracle без `range` (You) → без range | p220/p222 |
| UI | `CastTestBody` для молитов показує ті самі лічильники за вимірами, що й arcane overcast (`fortune-controls.ts`), з вимірами `BLESSING_OVERCAST`, а не один select | перевикористання, а не новий контрол |
| Legacy-редакція | без змін (`NO_OVERCAST_KINDS`) | legacy не має overcast молитов |

### 2.4 E-B — `wfrpCleanse` (11a-1)

Системний spell-ефект WFRP:

```ts
wfrpCleanse: {
  conditions: WfrpConditionKey[] (1..6) | 'any' | 'psychology',
  levels: 1..5 | 'all',
  perSl?: 1..6,                    // +1 рівень за кожні N SL касту
  target: 'self' | 'targets',
}
```

- **Точка виконання:** хук `RuleSystemTestedMagic.attribute` (`wfrpLoreAttribute`) отримує в `cast` нове поле `effects?: readonly { kind: string }[]` — ефекти заклинання, які передає `applyCastAttribute`. Ядро не знає, що це за ефекти, а WFRP обробляє `wfrpCleanse` після станів attribute. `target: 'self'` знімає з кастера, `targets` — з `affectedIds`. Сам ефект ядро ігнорує (він не входить у `BASE_EFFECTS`).
- `'any'` знімає стан з найбільшим рівнем (за рівного рівня — у порядку каталогу), крім `unconscious`. `'psychology'` знімає `broken` і ефекти страху/жаху (`traits/fear.ts`).
- Знімання йде через `reduceWfrpCondition` (рівні) і `removeEffects` (страх). Стан із `lock` (§2.6) не знімається.
- Валідатор: support без тривалості. Цілі — `self`/`ally`/союзна область. Може йти разом із `heal` (sear-seal) і з `grantAbility` (mending-surge, radiant-zeal).
- Реєстр: рядок у `ability-effect-rows.ts` (поля, підсумок), редактор, ключі i18n uk/en.

### 2.5 E-C — ширші гранти (11a-1)

| Що | Рішення |
|---|---|
| Валідатор пакета | у гранті дозволено `wfrpRegenerate`, `wfrpAttack`, `flag conditionImmunity`. Грант дозволено на `enemy` і на ворожу область, але тоді заклинання не має `attribute`. `chooseOne` дозволяє опції `grantAbility` (перевіряються тими ж `grantIssues`) |
| Наданий `wfrpAttack` | новий необов'язковий хук `RuleSystemTraits.grantedAttacks?(abilities, holder, rules): ExtractedAttack[]`. WFRP перевикористовує `attackProfile` + `wfrpAttackFromProfile` з `unit-build.ts` (виносяться в `traits/attack-profile.ts`). `applyGrantAbilities` пише результат у `ActiveEffect.grantedAttacks` (id `granted:<timedKey>:<i>`) і викликає `syncGrantedAttacks`, як `naturalWeapon` |
| Імунітет до станів WFRP | `applyWfrpConditionTo` пропускає стан, якщо `collectModifiers([p], id, { flag: 'conditionImmunity' })` має `'all'` або ключ стану. Журнал: `battleWfrp.log.immune` |
| Ward з фільтром | `wfrpWard.vs?: { magical?: true; ranged?: true }`. Читач ward пропускає оберіг, коли шкода не магічна (не від заклинання і не `magical` атаки) або не дальня |
| Аура тест-моду (риса Distracting) | `wfrpTestMod` += `target?: 'self' \| 'allAllies' \| 'allEnemies'` (як `wfrpCastMod`) і `rangeFt?: number \| CastValue`. `test` приймає `'*'` (усі тести, `testKeyMatches`). `wfrpTestBonus` відкидає записи, чий `ownerId` далі за `rangeFt` від суб'єкта (геометрія `footprintDistance`). Для записів-аур з однаковим `test` береться найгірший, без накопичення (канон p358) |
| Ворожий Move = 0 | уже виражається (`modifyStat speed` у `GRANT_STATS`), потрібен лише ворожий грант |

### 2.6 E-A — записи `attribute` v2 (11a-1)

`AttributeEntrySchema` переїжджає з `lib/utils/spells/model/schema.ts` (811 рядків, ліміт) у новий файл `lib/utils/spells/model/attribute-schema.ts`. Ключі тестів лишаються непрозорими рядками, як у `resolution.systemTest`, і валідує їх пакет системи. Нові поля (усі необов'язкові):

```ts
endTest?: string                          // уже є; тепер діє в рантаймі
lock?: true                               // знімається лише своїм endTest або кінцем rounds
roundTest?: { test: string; difficulty?: string; at: 'roundStart' | 'roundEnd';
              onFail: 'loseTurn' | { condition: string; levels?: 1..3 } }
              // 11a-2 додає { corruption: 1..3 }
resist?: { test: string; difficulty?: string; when?: 'wounded' }
then?: { condition: string; levels?: 1..3; rounds?: EntryRounds }   // при закінченні
strength?: number | { formula: string }   // сила Entangled, від кастера
ifState?: { condition: string; swap: string }  // ціль уже має condition → накладається swap
breakOnDamage?: true
```

- **Сховище правил:** стан учасника WFRP `conditionRules?: Partial<Record<WfrpConditionKey, { endTest?, lock?, roundTest?, then?, untilRound? }>>`. Правило пишеться разом зі станом і стирається, коли стан зникає. Це не потребує поля в ядровому `ActiveEffect`. Читач стану (`slots.ts` має 460 рядків) іде в новий `rules/magic/spell-state.ts`.
- `endTest`: `attemptWfrpConditionEnd` бере `conditionRules[key].endTest ?? registry.endTest`. Якщо `lock`, успіх тесту знімає стан повністю (закінчує закляття).
- `roundTest`: `at: 'roundStart'` виконується в хуку початку ходу WFRP (`wfrpConditionsTurnStart`, `tick.ts`), `roundEnd` — у хуку кінця ходу. `loseTurn` перевикористовує `wfrpSkippedTurn`.
- `resist`: перед накладанням запису — `wfrpResistTest` для кожної цілі. `when: 'wounded'` — тест лише для цілей, яким цей каст завдав шкоди. Ядро передає в `cast` поле `woundedIds?: string[]` (нейтральне: id цілей, що втратили HP від цього касту).
- `then`: коли стан зник через кінець `rounds` (не через тест чи лікування), накладається наступний стан. Перевірка — у хуку початку ходу: правило є, стану немає, `round ≥ untilRound`.
- `strength`: рахується від кастера й передається в `applyWfrpConditionTo({ strength })` (поле вже є).
- `ifState` + `breakOnDamage`: drowse-touch = `{ condition: 'prone', ifState: { condition: 'prone', swap: 'unconscious' }, rounds, breakOnDamage }`. `unconscious` дозволено лише як `swap`. Ефект отримує ядровий `ActiveEffect.breakOnDamage`, і статус учасника не змінюється (сон — це маркери стану, а не 0 Wounds).
- Валідатор: умови — ключі WFRP, тести — ключі тестів WFRP, складності — `DIFFICULTY` WFRP. `swap: 'unconscious'` дозволено, `surprised` заборонено.
- Редактор: `AttributeRows.tsx` отримує розгортальний блок «Розширено» на запис. Ключі i18n — у наявному просторі WFRP-редактора заклинань.

### 2.7 E-I — крити, хвороби, порча (11a-2)

| Що | Рішення | Чому |
|---|---|---|
| Ефекти | `wfrpCrit { op: 'heal' \| 'stabilise', count?: 1..3, perSl?: 1..6, rounds?: EntryRounds }`; `wfrpCorruption { delta: -3..3 ≠ 0, perSl?: 1..6, test?: { test, difficulty } }`; `wfrpAilment { kind: 'festering' \| 'disease', op: 'inflict' \| 'cure', label?: string(≤60), when?: 'wounded', test?: { test, difficulty } }`; реакція в гранті `wfrpOnCritTaken { test, difficulty?, onFail: { condition, levels? }[] (1..3) }` | одна система ефектів на 10 рядків §1.4 |
| Виконання в бою | той самий вхід, що й `wfrpCleanse` (хук `attribute` + `cast.effects`) | одна точка |
| `heal` | `critWounds − n` і зняття n крит-ефектів (найновіших; ампутацію ніколи). Якщо `critWounds ≤ TB`, знімається таймер смерті (`clearDeathTimer`) | Shallya's Tears, Rhya's Touch |
| `stabilise` | `wfrpState.stabilisedUntil = round + rounds`: `startDeathTimer`/`tickDeathTimer` пропускають такого учасника | Stay Morr's Hand |
| Порча й хвороби в бою | бій не пише лист (`CORRUPTION_IN_BATTLE`), тож ефект додає запис у чергу стану `wfrpPending { corruption: n, ailments: {kind, op, label}[] }`. `wfrpPersist` переносить чергу в `resources.wfrpPending` (у `CharacterResources` є індекс-сигнатура пулів) | без міграції й без запису листа з бою |
| Поза боєм | `utility-cast-handler` викликає новий необов'язковий хук `systemServerOf(rules).utilityCast?({ participant, effects, sl })` → патч ресурсів. WFRP додає в ту саму чергу | одна черга, одне місце розрахунку |
| Розрахунок черги | нова операція персонажа WFRP `pending.settle`: порча > 0 іде через наявний `grantCorruption` (manual points, з тестом і мутаціями), порча < 0 — через нову чисту `purgeCorruption(state, n)` (бал ≥ 0, мутації не знімаються), хвороби — додати/зняти в стані downtime `ailments` (`AILMENTS_MAX`). Аркуш: блок порчі показує «з бою: +N / хвороби» і кнопку «застосувати» | наявні правила порчі й downtime, ДМ бачить і підтверджує |
| `roundTest.onFail.corruption` | додає в ту саму чергу (warping-coil) | |

### 2.8 E-H — тест системи в зонах і при русі (11a-2)

- Ядро: `ZoneTriggerSchema` += `systemTest?: { test: string(≤40); difficulty?: string(≤20) }` (взаємовиключне з `save`). Тригер зони з `systemTest` викликає `ruleSystemOf(rules).magic.tested?.resistTest` (ціль = той, хто в зоні, кастер = власник зони, `castSl: 0`). Провал → `effects`. Без `resistTest` у системі тригер не стріляє, лише пише рядок журналу.
- Attribute += `moveTest?: { test; difficulty?; onFail: { condition; levels? } }` у `conditionRules`. WFRP додає `MoveHook` (`actions.onMove`): носій, що рушає, кидає тест. Провал → `stopAt: start`, стан (`prone`), рух витрачено.
- Рядки: murk-bank (зона `onMove` + perception → prone), deck-heave (`moveTest` athletics), plague-mist (`anchoredZone` + Hard Endurance → PARTIAL, бо симптому Nausea немає).

### 2.9 E-G, E-K, E-F (11a-2)

- **E-G:** `wfrpTestMod.test: '*'` уже з 11a-1. Нові прапорці WFRP: `wfrpNoFortune` (носій не може витрачати Fortune; перевірка в `FORTUNE_INPUT`-шляху витрат — `spentFor`) і `wfrpIgnoreConditionMods { scope: 'all' \| 'mental' }` (`selfTestMod`/`selfSlMod` пропускають внески станів; `mental` = stunned, broken + страх). Painless як грант уже є (`wfrpCreature painless`).
- **E-K:** `wfrpPsychology.ignoreImmunity?: ['undead']` (`traits/fear.ts` не пропускає Undead); аура `wfrpAdvantageDrain { rangeFt: number \| CastValue }` — на початку раунду вороги в радіусі втрачають Advantage (`combat/momentum.ts`).
- **E-F:** `wfrpReroll { on: 'failedTest' \| 'critInflicted', mode: 'reroll' \| 'keepBetter' }` у гранті з тривалістю, `consumeOnUse` (уже є в ядрі для гранту). `failedTest` споживається в чотирьох викликах `applyFortune` (каст, тест листа, ближній і дальній бій) як безкоштовне перекидання. `critInflicted` — у кидку крит-таблиці атакувальника: кинути двічі й узяти вищий рядок.

## 3. Що перевикористовується

| Потреба | Наявне |
|---|---|
| Гранти | `applyGrantAbilities` (`spell/cast/grant-ability.ts`), `grantedAbilitiesOf`/`resolvedAbilitiesOf`, `upsertTimedEffect`, `consumeOnUse`, `grantedAttacks` + `syncGrantedAttacks` (`participant/granted-attacks.ts`), зразок `naturalWeapon` (`spell/cast/natural-weapon.ts`) |
| Формули | `evaluateFormula`, `expandDice`, `formulaContext` (`engine/core/flat.ts`), `roundsValue`/`durationRounds`, `orFormula`, `WFRP_ABILITY_VARIABLES` |
| Стани WFRP | `applyWfrpConditionTo`/`reduceWfrpCondition` (`conditions/apply.ts`), `attemptWfrpConditionEnd` (`end-test.ts`), `wfrpConditionsTurnStart`/`wfrpSkippedTurn` (`tick.ts`), `entangledStrength`, `WFRP_CONDITION_REGISTRY`, `selfTestMod`/`selfSlMod` |
| Каст WFRP | `wfrpCastTest`, `overcastOf`, `prayerSteps`/`prayerOvercast`/`BLESSING_OVERCAST`, `trimOvercast`/`overcastExtension`, `wfrpDeclaredExtension`, `FORTUNE_INPUT`, `fortune-controls.ts`, `CastTestBody.tsx`, `fortuneGainsOf` (зразок системного spell-ефекту) |
| Розширення касту (ядро) | `CastExtension`, `applyCastExtension`, `resolveSpellTargets` (`targeting/resolve.ts`), `declaredExtension` у `cast-targets.ts`/`prepare-cast-test.ts` |
| Хук attribute | `applyCastAttribute` (`spell/cast/cast-test.ts`), `affectedIds`, `wfrpLoreAttribute` |
| Опір | `wfrpResistTest` (`magic/resist-test.ts`), `ResistTestCtx` |
| Тест-моди | `wfrpTestBonus`/`testKeyMatches` (`percentile/test-bonus.ts`), `collectModifiers` (`systemKind`, `ownerId`, `appliesTo`), `footprintDistance` |
| Крити й смерть | `recordCritWound`, `startDeathTimer`/`tickDeathTimer`/`clearDeathTimer` (`combat/critical.ts`), `applyWfrpCrit`, `upsertLabeled` |
| Порча й хвороби | `grantCorruption` (`server/corruption-handler.ts`), `rules/corruption/*`, `Ailment`/`AILMENTS_MAX`/`readDowntime` (`rules/downtime/*`), `wfrpPersist` (`rules/state-parts.ts`), `defineCharacterOperation` |
| Аркуш | `SheetEffectSchema`, `castUtility`, `utility-cast-handler.ts`, `sheetActiveEffects`, `SheetEffectEditor.tsx`, `DURATION_UNIT_MINUTES`, `ROUNDS_PER_MINUTE` |
| Зони й рух | `ZoneTriggerSchema`, `zone-triggers.ts`/`zone-fire.ts`, `anchoredZone`, `MoveHook` (`types-turn.ts`, `actions.onMove`) |
| Імунітет | ядровий `flag conditionImmunity` (рядки ключів) |
| Метрика | `pnpm content:coverage --template grim-d100`, `verdicts.json`, валідатор пакета `scripts/templates/systems/wfrp/spells.ts` + `__tests__/spells.test.ts` |

## 4. Межі системи й ратчети

- Ядро не називає WFRP. Нове в ядрі: `CastValue`, `freezeCastValues`, `castFormulaContext`, `CastExtension.rangeAddFt/durationAddRounds`, `cast.effects`/`cast.woundedIds` у хуку `attribute`, `RuleSystemTraits.grantedAttacks?`, `ZoneTrigger.systemTest`, `systemServer.utilityCast?`, `FieldMeta.input: 'castValue'`, `sheetEffect` (формула, `round`, static system modifiers), нові поля `AttributeEntrySchema`. Усі назви нейтральні, і всі вони живуть у файлах ядра без літералів систем.
- Усе WFRP-специфічне — у `systems/wfrp`: схеми, рядки реєстру, читачі, хуки, стан.
- Ліміти розміру (`ratchets/file-size-exempt.json`, лише зменшуються): `lib/utils/spells/model/schema.ts` (811) → attribute-схема виноситься, файл зменшується. `lib/utils/abilities/schema/effects.ts` (831), `collect-modifiers.ts` (519), `turn-start.ts` (635) не ростуть. `systems/wfrp/rules/slots.ts` (460) — нові поля в окремий файл.
- Ратчети систем (`system-imports-exempt`, `system-literals-exempt`), i18n (кирилиця лише в `messages/uk` і даних), cyrillic-comments — лише зменшуються.

## 5. Бій і дані

- Нових бойових маршрутів немає. Усе йде через наявні каст, хід і рух, тобто через `runBattleMutation` (`snapshotHash` пише пайплайн). Відповіді — дельти.
- **Міграції немає.** Нові дані — поля JSON: spell `casting.magic.attribute`, `spellEffects`, `characters.sheetEffects`, `characters.resources` (`wfrpPending`), стан учасника WFRP. `executionMode` не змінюється, тож CHECK на `mode` не зачеплено. 11a-2 додає один HTTP-маршрут — операцію персонажа WFRP `pending.settle` через `defineCharacterOperation` (не бойовий).
- Сумісність: усі нові поля необов'язкові. Старий `sheetEffect.duration.amount: number` і старий запит `blessing` працюють як раніше.

## 6. Поза обсягом 11a

- Рядки, які перерахунок відніс до 11b (shaft-turning, spirit-whirl, dark-door, `COND`, `TB`, `SM`, utility MAP/SENSOR/ITEM).
- «Додатковий прохід» до 80 %/95 % (наративні RT-рядки через `systemTest` + `note`, телепорти `teleportSelf`, невидимість, Martyr, страта на 0 Wounds, AR за матеріалом, центр Great Fires, вибір локації Crippling Pain, залишок TT) записано пунктом 11b в епік-плані з арифметикою.
- Симптоми хвороб у бою (Nausea тощо), тікання хвороб у бою, тест Frenzy при гранті (pack-frenzy), ланцюг (forked-arc), пул ченелінгу (soul-draw), підтримка ченелінгом (cleansing-burn), заборона навичок (feral-surge `SK_BAN`), War Leader, талант муштри (steadfast-ranks), час касту формулою (merciful-tears — текст опису).

## 7. Ризики

- **Обхід `{cast}` у гранті** — не можна чіпати `{formula}`. Тест: грант із `duration.rounds: {formula:'wpb'}` на союзника рахується як раніше.
- **`declaredExtension` для молитов** змінює валідацію цілей прайєр-кастів. Тест: молитва без оголошення (`prayer` відсутній) приймає ті самі цілі, що й до змін.
- **`conditionRules` переживає стан.** Його треба стирати в `reduceWfrpCondition` при зникненні стану, інакше `then` спрацює двічі.
- **`grantedAttacks` для WFRP** — переконатися, що `ExtractedAttack` WFRP проходить `syncGrantedAttacks` і редакцію (`redact-participants.ts`).

## 8. Питання власнику (з рекомендацією за замовчуванням)

1. **Порча й хвороби з бою** — черга `wfrpPending` + кнопка «застосувати» на аркуші (рекомендовано) чи автоматичне застосування наприкінці бою? За замовчуванням — черга: порча з тестом і мутаціями потребує кидків, тож ДМ має їх бачити.
2. **Розподіл кроків overcast молитов між вимірами** (канон) чи лише один вимір? За замовчуванням — розподіл за каноном, з наявними лічильниками arcane. Старий одиночний вибір лишається сумісним.
3. **`wfrpCleanse 'any'`** — автоматично знімати найгірший стан (рекомендовано) чи давати вибір ДМу? За замовчуванням — автоматично, а вибір ДМа лишити хвостом.
4. **Злиття** — 11a-1 зливається в локальний main після свого рев'ю, а 11a-2 іде новою гілкою від main (рекомендовано). Альтернатива — обидві половини на одній гілці з одним злиттям.
