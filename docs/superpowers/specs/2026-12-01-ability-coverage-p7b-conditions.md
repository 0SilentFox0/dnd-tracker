# Покриття здібностей, частина 7b — примус, економіка дій, концентрація, стабілізація (spec)

Епік: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Частина 7», «Глобальні обмеження», «Що перевикористовуємо», «Фокус рев'ю»). Частина 7a змерджена (`docs/archive/superpowers/2026-12-01-ability-coverage-p7a-conditions.md`); тут — решта Ч7 плюс абсолютний HP-гейт для Incubus Nightmare (відкрите I2 з 7a).

## Що вже є (перевірено в коді, перевикористовуємо)

| Потреба | Наявне | Як використовуємо |
|---|---|---|
| Здібність на ході цілі | `grantAbility` (Ч1, `lib/utils/battle/spell/cast/grant-ability.ts`), тригер `turnStart` (`turn/turn-start.ts`, стріляє **після** `resetTurnFlags`) | Command/Confusion/Haste — надана здібність `turnStart` |
| Вибір кастера | `chooseOne` з `grantAbility`-опціями (Ч2) | 5 команд Command |
| Випадковий результат | `randomOf` (`registry/effects/index.ts`, `pickOne`) | + опційні `weights` (таблиця d10) |
| Авто-хід без гравця | `runBerserkTurn` (`turn/berserk.ts`), `skipTurn` у `processStartOfTurn` → `run-advance-turn-loop.ts` (кінець ходу, `saveEnds` відпрацьовують) | Confusion 7–8 (атака випадкової істоти в досяжності), halt/drop/prone — пропуск ходу |
| Заборона руху до/від джерела | `frightenedBlocksMove` (`grid/path.ts`), 422 у `move-mutation.ts` | узагальнити на flee/approach |
| Економіка дій | `actionFlags.hasUsed*`, пул `pendingExtraActions` (`participant/helpers.ts` `applyMainActionUsed`/`grantExtraActions`), маркери `skip_action`/`no_bonus_action`/`no_reaction` (`EffectMarker`, `CONDITION_KEYS`) | примус через прапорці; Slow — нові маркери; Haste — стан обмежених дій |
| Bonus-дія замість дії | core-прапорець `cunningAction` (`systems/d20/rules/actions/availability.ts` `coreActionCost`) | + опційні `actions` (Expeditious Retreat — лише Dash) |
| Скидання стану ходу | `resetTurnState` (`turn/turn-state.ts`) | очищує `forcedAction`/`restrictedActions` |
| Концентрація | `ruleSystemOf(rules).magic.sustain.drop` (d20 `sustain.ts`), перевірка — `systems/d20/rules/concentration/check.ts` | `breakConcentration` — через `sustain.drop` (без імені системи) |
| Кидки смерті | модуль `systems/deathsaves` (`state.ts` `stable`, `FRESH_DEATH_SAVES`, `withDeathSaves`), механізм module-effects (`systems/morale/rules/ability-module-effects.ts` + `-rows.ts` + `ability-install.ts`) | `stabilize` — module-effect модуля `deathsaves` (WFRP його не бачить) |
| Рятівки | `savesOf(rules).roll`, `spellSaveDc` | `breakConcentration.save` |
| Умови | `ConditionSchema`/`evaluateCondition` (`registry/conditions.ts`): є лише `hpBelow/hpAbove` у **відсотках** | + `hpAtMost { who, amount }` (абсолютне) |
| Кінцевий сейв | `rollSaveEnds` (d20) бере **будь-який** ефект із `saveEnds` | носій `grantAbility` отримує `saveEnds` |

## Рішення 7b

1. **`forcedAction { action, target? }`** — core-ефект (системно-нейтральний: стан ходу + прапорці + хід циклу; дані лише SRD). `action`: `approach | flee | drop | prone | halt | wander | attackRandom | normal`.
   - Діє **лише** коли подія — `turnStart` самого носія (`event.type === 'turnStart' && event.actorId === targetId`); інакше no-op з рядком логу. Тому споживач — надана здібність `trigger: turnStart` (Ч1), як і вимагає епік.
   - Пише `battleData.forcedAction = { action, sourceId?, direction? }` (стан ходу, персиститься, чиститься `resetTurnState`). `sourceId` = `ability.grantedBy.casterId` (кастер надання) або власник здібності, якщо він не носій. Перший примус за хід виграє (другий — лише лог).
   - Усі, крім `normal`: `hasUsedAction = hasUsedBonusAction = true`, `pendingExtraActions = 0`, `restrictedActions` знято — усі наявні серверні перевірки й UI блокують дії самі. Реакції не чіпаються.
   - `prone` — накладає стандартний стан `prone` (делегує `applyCondition`); `flee` — безкоштовний Dash (`extraMovement += baseMovement`, як core-дія `dash`); `wander` — кидок напрямку `Direction8`, лише лог (рух вручну); `drop` — лише лог (моделі «в руках» немає).
   - Хід: `halt`/`drop`/`prone` → `skipTurn` (кінець ходу, `saveEnds`, `turnEnd` відпрацьовують як для пропуску); `attackRandom` → узагальнений `runBerserkTurn` (`pick: 'randomInReach'`, без бонусу; без жертв у досяжності — рядок «нікого атакувати»).
   - Рух: `approach` — заборонено кінцеву клітинку **далі** від джерела; `flee` — **ближче** (те саме порівняння відстаней, що й frightened; 422 `BATTLE_FORCED_APPROACH`/`BATTLE_FORCED_FLEE`). Без мапи або без активного джерела — без обмеження.
2. **`randomOf.weights?: number[]`** (довжина = кількість опцій, 1–20 кожна): кидок `d(sum)`, рядок логу «d10 = 4». Без `weights` — рівномірно, як було. Confusion: `[1, 5, 2, 2]` → `wander`, `halt`, `attackRandom`, `normal`.
3. **`grantAbility.saveEnds?: { ability }` і `grantAbility.markers?: ('no_bonus_action'|'no_reaction'|…)[]`** — носій надання отримує `saveEnds` (DC касту) і маркери; один сейв наприкінці ходу знімає все разом (Confusion: без bonus-дій і реакцій, поки діє). Інакше довелося б два незалежні сейви.
4. **Економіка дій.**
   - `grantAction.only?: ('attack1'|'dash'|'disengage'|'hide'|'utilize')[]` (лише з `extraActions`): додає до пулу й до стану `battleData.restrictedActions { only, left }`. Правило: **останні `left` доступних дій ходу — обмежені** (гравцю вигідно: звичайні витрачаються першими). Коли лишились лише обмежені, дія іншого виду → 422 `restrictedAction`; `attack1` — одна атака (без Extra Attack-пулу). `utilize` приймається схемою, але в рушії йому нічого не відповідає (наративне). Haste — надана здібність `turnStart` з `grantAction { extraActions: 1, only }` замість `modifyStat actionsPerTurn +1`.
   - Slow — нові механічні маркери `action_or_bonus` (витрата дії позначає bonus використаним і навпаки, пул → 0) і `one_attack` (`attacksPerAction` → 0). Перевіряються в **двох** центральних хелперах: `applyMainActionUsed` і новому `applyBonusActionUsed` (замінює інлайн-записи `hasUsedBonusAction: true` у місцях витрати). Маркери — core, як `no_bonus_action` (прецедент).
   - `cunningAction.actions?: ('dash'|'disengage'|'hide')[]` — без поля всі три, як було (Expeditious Retreat — `['dash']`).
5. **`breakConcentration { target?, save?: { ability } }`** — core: ціль, що тримає концентрацію (`sustain.holding`), втрачає її через `sustain.drop`; з `save` — спершу рятівка проти DC власника (`spellSaveDc`). Sleet Storm — у тригері зони разом із `prone` (той самий Dex-сейв, без власного `save`); Earthquake — з `save: constitution`.
6. **Перешкода на сейви концентрації — без нового прапорця:** тег `'concentration'` у `SAVE_SOURCE_TAGS` (є `'breath'`), `concentrationCheck` передає `source: { tags: ['concentration'] }`, а `saveDisadvantage` отримує опційне `vsTags` (дзеркально до `saveAdvantage.vsTags`, той самий `matchesSource`). Cloud of Insects — `saveDisadvantage { abilities: ['constitution'], vsTags: ['concentration'] }` на 1 раунд. Бонусом `saveAdvantage vsTags: ['concentration']` (War Caster-подібне) працює теж.
7. **`stabilize { target? }`** — module-effect модуля `deathsaves`: помираючий нестабільний → `stable: true`, лічильники скинуто, лог; інакше no-op. Ядро системи не називає; поза композицією з `deathsaves` ефект пропускається (`isEffectInSystem`).
8. **HP-гейт: `hpAtMost { who, amount }`** у `ConditionSchema` (поточні HP ≤ amount, без тимчасових) + **ефект-контейнер `when { if: Condition, then: Effect[1–4], else?: Effect[0–4] }`**, умова рахується **на кожну ціль окремо** (`eventTarget` = ця ціль). У заклинаннях розгортається в `applyTo` (тож гілки зберігають семантику spell-шкоди/сейву), у здібностях — розбиття `targetIds`. Вкладеність: `then/else` — лише базові (`NonRandomEffect`), без `when`/`randomOf` (як `randomOf`). Це та сама умова, яку Ч4 планувала як `targetHpAtMost` + `if` на ефекті; **Ч4 має перевикористати `when` і `hpAtMost`**, а не вводити друге поле.
9. Усі «вкладені» обходи (`randomOf` у валідації, `flatEffects`, `class-columns`, `target-rules`, `editor`) переходять на один хелпер `nestedEffects(e)` (randomOf.options / when.then+else), щоб `when` не губився.

## Поза обсягом 7b

Dissonant Whispers (рух реакцією зараз), Compulsion (напрямок щоходу від кастера), Eyebite «Panicked» (опція `chooseOne` — один ефект), Fear/Harpy Luring Song (примус має закінчуватись разом зі станом — потрібна умова «носій має стан» на `self`; лишаються PARTIAL), Irresistible Dance, Antipathy/Sympathy, Geas, Suggestion/Mass Suggestion, Modify Memory, Planar Binding (наративні/ДМ), Shield Bash (`targetSize`, Ч4), 25 % провалу соматичного заклинання під Slow, Slow сейв щоходу, автопереміщення для `approach/flee/wander`, «закінчує хід, коли в межах 5 фт» у Command Approach.

## Сумісність і обмеження

Усі нові поля опційні; старі рядки (`randomOf` без `weights`, `grantAction` без `only`, `cunningAction` без `actions`, `grantAbility` без `saveEnds/markers`) — як раніше, тест на кожне. Ядро не називає систем: `stabilize` — у `systems/deathsaves`, `breakConcentration` — через `sustain`, тег концентрації передає d20 `concentrationCheck`. Кожен новий вид/поле: Zod + реєстр (fields + describe) + редактор + `summary` + i18n `uk`/`en`. Стан бою — лише `runBattleMutation`; нові поля `battleData` (`forcedAction`, `restrictedActions`) — у `ParticipantState` + split/patch.

## Тест-кейси

1. Command «Halt»: на `turnStart` цілі хід пропущено, лог «Наказ: стій»; наступний хід — звичайний; на інших учасників не діє.
2. Command «Flee»/«Approach»: дія/bonus → 422; рух ближче (flee) / далі (approach) від кастера → 422; рух у дозволений бік — ок; flee має +швидкість (Dash). «Grovel» — `prone` + пропуск ходу.
3. Confusion: рівно один результат таблиці за хід (лог `d10 = N` + результат); `attackRandom` б'є лише істоту в досяжності (нікого — рядок, хід закінчено); `normal` — дії дозволені, але bonus-дія й реакція заблоковані маркерами носія; успішний сейв наприкінці ходу знімає все разом; два касти — одна здібність.
4. `forcedAction` поза `turnStart` носія — no-op.
5. Haste: перша дія будь-яка (Extra Attack цілий), друга — лише атака (1)/dash/disengage/hide, каст/здібність → 422; атака другою дією — одна атака; без Haste — як раніше.
6. Slow: дія → bonus заблоковано, bonus → дія заблокована; Attack — одна атака; маркери без Slow — без змін.
7. Expeditious Retreat: Dash як bonus-дія, Disengage/Hide — як дія; `cunningAction` без `actions` — усі три (регресія).
8. Sleet Storm: провал Dex — `prone` і концентрація зламана (ефекти кастера-цілі зникли); Earthquake: Con-сейв успіх — тримає; Cloud of Insects: перевірка концентрації з перешкодою до кінця наступного ходу цілі.
9. Spare the Dying: помираючий герой → `stable`, кидки смерті зупинились; ціль не при смерті — no-op; кампанія без `deathsaves` — ефект пропущено.
10. Nightmare: ціль з HP ≤ 20 — unconscious (allyHelp/breakOnDamage), без шкоди; HP > 20 — 4d8 psychic, без стану; Power Word Stun ≤ 150 — stunned (saveEnds), інакше швидкість 0; Divine Word — пороги 20/30/40/50.
11. d20-редактор не показує WFRP-ключів, WFRP-кампанія не бачить `stabilize`.

## Дані (після коду)

`scripts/srd/overrides/{spells,spells-riders,spells-utility,monster-actions}.ts`: Command, Confusion (обидва місця: `spells-riders.ts` і `spells-utility.ts`), Haste, Slow, Expeditious Retreat, Sleet Storm, Earthquake, Cloud of Insects ×2, Spare the Dying, Incubus Nightmare, Power Word Stun, Divine Word. Потім `pnpm srd:build`, `verdicts.json` + `pnpm content:coverage` до/після.
