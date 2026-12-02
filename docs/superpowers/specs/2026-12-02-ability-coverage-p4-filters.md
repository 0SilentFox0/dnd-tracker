# Епік «Покриття здібностей», Ч4 — умови й фільтри в заклинаннях

План епіку: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Частина 4»). Глобальні обмеження й фокус рев'ю — звідти.

## Рішення власника (Ч7b)

Окремого поля `if` на кожному ефекті **немає**. Умовні гілки — наявний контейнер `when { if, then, else, target? }` (`schema/effects.ts` `WhenSchema`, `registry/effects/when.ts`, у касті — `applyTo` у `lib/utils/battle/spell/cast/effects.ts`, вже по кожній цілі через `whenBranch`). Ч4 розширює `ConditionSchema` і контекст умов, а не форму ефектів. `targetHpAtMost` = наявний `hpAtMost` (Power Word Stun уже FULL у Ч7b).

## Що перевикористовуємо

- `when` + `whenBranch` (`engine/core/when.ts`) — гілки по цілі; `evaluateCondition` (`registry/conditions.ts`).
- `matchesTargetFilter` (`lib/utils/battle/spell/target-filter.ts`) — один матчер для сервера (`targeting/picked.ts` → `BATTLE_SPELL_TARGET_FILTER`), автоприцілу (`targeting/aim.ts`) і UI (`flows/spell-pick.ts`, `useSpellBookTargets`).
- `resolveOutcome`/`state.outcomes` (`cast/outcome.ts`) — результат сейву на ціль; `participantImmuneToSpell` (`spell/spell-immunity.ts`) — точка перевірки імунітету.
- `saveEnds.tally.onFail` (Ч7a) — для STAGED_SAVE (Sleep): спершу перевірити, чи вже виражається даними; новий `staged` лише якщо ні.
- `ActiveEffect.consumeOn: 'ownAttack'` (`attack/consume-effects.ts`) — вже працює в рантаймі для `advantage`.
- `ruleSystemOf(rules).magic.targetHasTag` — теги цілі (ядро не знає, що таке тег).
- Рельєф: `BattleMapConfig.terrain` + `footprint`/`cellKey` (як `hazardUnder` у `grid/hazard.ts`).

## Що нове

### 1. Умови (`ConditionSchema`)

| Тип | Поля | Оцінка |
|---|---|---|
| `targetSize` | `who`, `min?`, `max?` (tiny…gargantuan) | розмір учасника (див. «Розмір») |
| `targetHasTag` | `who`, `tags[]` (будь-який) | `magic.targetHasTag` системи |
| `saveResult` | `result: 'fail' \| 'success'`, `byAtLeast?` | результат сейву цієї цілі в поточному касті; поза кастом — `false` |
| `onTerrain` | `who`, `kind` (вид `TerrainCell.kind`) | будь-яка клітинка під учасником має цей вид |

`saveResult` закриває і `onFail/onSuccess`-гілки, і SAVE_MARGIN_BRANCH (Pseudodragon: провал на 5+ → unconscious) — замість нових полів `resolution.save.onFail/onSuccess` (назва `onSuccess` уже зайнята `'half'|'none'`). Ефекти всередині `when`, чия умова містить `saveResult`, **не** гейтяться `negateEffects`/`factor` — гілку вже обрала умова (решта поведінки `when` без змін).

`ConditionContext` отримує опційні `save?: { success: boolean; margin: number }` і `map?: BattleMapConfig` — `applyTo` передає їх із `state.outcomes`/`state.flow.ctx.map`. Без них нові умови дають `false` (старі шляхи не змінюються).

**Розмір.** Якщо в учасника немає D&D-розміру — визначити джерело (поле юніта `size`, раса персонажа; WFRP має власний `wfrpSize` — через слот/систему, ядро не називає систему). Фолбек — з `gridSize` (1 → medium, 2 → large, 3 → huge, 4 → gargantuan). Хелпер один, використовується і умовою, і фільтром.

### 2. `SpellTargetFilterSchema` (нові опційні поля)

- `sizes?: { min?, max? }`
- `conditions?: string[]` — ціль має хоча б один стан; спецключ `grappledByCaster` (схоплена саме кастером).
- `excludeCreatureTypes?: string[]`
- `requiresLineOfSight?: true` — наявний LOS-хелпер сітки.

Ті самі поля в матчері → сервер відхиляє невідповідну ціль (той самий код помилки, текст `errors.battleSpellTargetFilter` оновити: «тип, розмір, стан або видимість»). Статус відповіді перевірити (очікуємо 422 як інші порушення правил; тест на рівні маршруту/мутації). Редактора фільтра в UI зараз немає — додати компактну секцію «Фільтр цілей» у редакторі заклинання (усі поля фільтра, не лише нові), i18n uk/en.

### 3. `resolution.save` (нові опційні поля)

- `immunityAfterSave?: { rounds?: number; hours?: number }` — після успішного сейву ціль отримує маркер-імунітет до цього заклинання/дії від цього кастера; `participantImmuneToSpell` його враховує; `hours` у бою = до кінця бою. Маркер — `ActiveEffect` (знімається `removeEffects`, живе не довше бою).
- `saveModeIf?: { if: Condition; mode: 'advantage' | 'disadvantage' }[]` (≤3) — режим кидка сейву за умовою на ціль (SAVE_MOD_BY_CREATURE_TYPE: Blight по рослинах, Ensnaring Strike по Large+, Slow).
- `staged` — лише якщо `saveEnds.tally.onFail` не виражає Sleep/Conjure Elemental/сон-подих латунного дракона.

### 4. Прапорці

- `advantageForAttackers`/`disadvantageForAttackers`: `vsCreatureTypes?: string[]` — діє лише на атакувальників цих типів (Protection from Evil and Good).
- `disadvantage`: `consumeOn?: 'ownAttack'` (Vicious Mockery) — у схему, реєстр/редактор і штампування в `ActiveEffect`.

## Межі

- Дії монстрів (більшість TARGET_*: Swallow, Constrict, Engulf, Trample, Whelm…) — у межах Ч4, **якщо** вони йдуть через той самий шлях касту/фільтра (план перевіряє на старті); інакше — дані лише там, де шлях спільний, решта у хвости.
- Grim COND (4) і TB (7, фільтр зони за тегом) — через `targetHasTag`/`when`; зонні тригери (`onEnter`/`onTurnStart`) мусять бачити ті самі умови по цілі.
- Не робимо: нові поля на кожному ефекті, зміну форми `when`, публікацію шаблонів.

## Закриває (verdicts.json)

TARGET_SIZE_FILTER (14), TARGET_FILTER_STATE (14), TARGET_CONDITION_FILTER (4), TARGET_FILTER_EXCLUDE (2), EFFECT_BRANCH_BY_TARGET_STATE (1), STAGED_SAVE (6), IMMUNITY_AFTER_SAVE (3), SAVE_MARGIN_BRANCH (1), SAVE_MOD_BY_CREATURE_TYPE (3), FLAG_CREATURE_TYPE_FILTER (1), FLAG_CONSUME_DISADVANTAGE (1), Grim COND (4), Grim TB (7).

## Тест-кейси

1. Swallow: ціль лише схоплена кастером і ≤ Medium; інша ціль → сервер відхиляє (не лише UI).
2. Horrific Visage: успішний сейв → повторне використання того ж кастера на цю ціль не діє до кінця бою; інший кастер — діє.
3. Sleep: провал → incapacitated, наступний провал → unconscious (через `tally` або `staged`).
4. Pseudodragon Sting: `when saveResult fail byAtLeast 5` → unconscious; провал на 4 → лише poisoned.
5. `targetSize`/`onTerrain`/`targetHasTag` у `when`: гілки на дві цілі різного розміру/рельєфу в одному касті.
6. Vicious Mockery: перешкода знімається після першої власної атаки цілі.
7. Protection from Evil and Good: перешкода лише атакувальникам зазначених типів.
8. Blight: рослина кидає сейв із перешкодою.
9. Старі рядки (без нових полів) і умови без `save`/`map` у контексті — поведінка без змін.
10. d20 не бачить WFRP-ключів у редакторі (`isEffectInSystem`), теги — лише через систему.
