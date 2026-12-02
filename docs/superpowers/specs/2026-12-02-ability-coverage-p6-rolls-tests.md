# Епік «Покриття здібностей», Ч6 — маніпуляції кидком і перевірки систем

План епіку: `docs/superpowers/plans/2026-11-28-ability-coverage-epic.md` («Частина 6»). Глобальні обмеження й фокус рев'ю — звідти. Гілка `feat/ability-coverage-p6` (worktree `../dnd-tracker-rolls`) від main `d1e84244e`.

**Поділ (погоджено власником 2026-12-02):** 6a — `rollModifier` для d20; 6b — перевірки WFRP (testMod, характеристики як стати, валідатори Grim); 6c — магія WFRP (`systemTest`, `castMod`, `fortune`, список станів атрибута). Ця гілка = 6a + 6b; 6c — окрема сесія за цим же spec (розділ 6c).

## Стан до Ч6 (перевірено)

- **d20:** перекидань і мінімуму на кубику немає ніде (`docs/architecture/abilities.md` тримає GWF/Savage/Luck як `note`). Точки кидка — у системі: атака `systems/d20/rules/attack/roll.ts` (`calculateAttackRoll`, отримує вже кинуті d20; влучання проти AC — пізніше, у `resolve`/`processAttack`), шкода покубиково — `rollStrike` (`lib/utils/battle/attack-phase/run-attack-phase.ts`, серверні або клієнтські кидки → `damageRolls`), сейв `systems/d20/rules/saves/roll-save.ts` (`rollD20WithMode`, `rider`), перевірка `systems/d20/rules/checks/roll-check.ts`.
- `collectModifiers` збирає лише статичні `modifyStat`/`damageBonus`/`flag`; повертає `rolls: DiceBonus[]` (Ч5, Bless) — прецедент для `addDice`.
- `limits` живуть на здібності; пасивна здібність ліміти **відкидає** (`passiveNoLimits`, `schema/ability.ts`). Облік — `battleData.abilityUsage` + `withinLimits`/`recordUse` (`engine/core/usage.ts`).
- SRD-риси: GWF, Savage Attacker, Boon of Combat Prowess (Peerless Aim), Boon of Fate (Improve Fate) — `abilities: []`, NONE. Lucky в даних SRD відсутній — поза обсягом.
- **WFRP:** жодна перевірка, крім атаки, не читає здібностей. `rollWfrpSheetTest` (`systems/wfrp/rules/sheet-test/index.ts`), каст `magic/cast-test/setup.ts`, channelling `magic/channel.ts`, психологія/Cool/Endurance `traits/psych-test.ts` будують `slModifier` лише з умов (`selfSlMod`/`selfTestMod`), складності й фортуни. Атака бере `collectModifiers({stat:'attackBonus'})` як `talentSl` (`combat/resolve-attack/setup.ts`).
- Характеристики WFRP не є статами `modifyStat`; механізм розширення вже є — `meta.vocab.abilityStats` (`lib/utils/rules/systems/meta.ts`, приклад `systems/morale/meta.ts`), `STAT_KEYS` його читає.
- Валідатори Grim: таланти — `scripts/templates/systems/wfrp/validate.ts` (`FEAT_STATS` = attackBonus/maxHp/initiative/speed; лише `wfrpTalent`/`wfrpPassion`/`wfrpPsychology`/`flag sense`/`modifyStat`), заклинання — `scripts/templates/systems/wfrp/spells.ts` `effectIssues` (**≤ 1 ефект**, білий список support-видів; `maxHpBoost` відкинуто). Це блокер, відомий з Ч5.
- Метрика: рядок стає FULL лише при реальному ефекті в даних **і** ручному вердикті в `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (`keys: []`). У талантах Grim категорія «+SL/перевага на навичку» називається **SK** (69), не TM.

## Що перевикористовуємо

- `collectModifiers` (новий варіант `ModifierQuery`, без паралельного збирача), `runAbilities`, `appliesTo` (аура/дальність для Improve Fate), `isEffectInSystem` + ownership (`registry/effects/ownership.ts`) — d20-видимість/WFRP-видимість.
- `LimitsSchema` + `withinLimits`/`recordUse` — ліміти `rollModifier` (без нового лічильника).
- `rollDie`/`rollDiceList`/`rng` (`lib/utils/common/{dice,rng}.ts`), `rollDiceBonuses` (Ч5) — для `addDice`.
- Умови `attackKind`, `weaponTrait` (GWF: дворучна ближня), `ConditionSchema` пасивних здібностей.
- WFRP: `resolvePercentileTest` (без змін сигнатури — модифікатори йдуть у `slModifier`/`target`/`mode`), `resolveModeSources` (перевага), `DIFFICULTY_SL`, модуль-ефекти WFRP (`WFRP_EFFECT_SCHEMAS`, `ability-effect-rows.ts`, `ability-install.ts`), `meta.vocab.abilityStats`, `participantChars`.
- Редактор: реєстрові `fields` (`FieldMeta`) — без нових React-компонентів, крім, можливо, поля вибору ключа перевірки (див. 6b.1).

## 6a — `rollModifier` (d20)

### Схема
```ts
rollModifier {
  roll: 'attack' | 'save' | 'check' | 'damage' | 'd20';   // 'd20' = attack|save|check
  mode:
    | { kind: 'reroll'; below?: int }        // перекинути кубики ≤ below (або весь d20), взяти новий
    | { kind: 'keepHigher' }                 // кинути ще раз, взяти кращий (Savage Attacker — усі кубики шкоди зброї)
    | { kind: 'floor'; min: int }            // кожен кубик < min → min (GWF: min 3)
    | { kind: 'missToHit'; maxMiss?: int }   // промах (не fumble) на ≤ maxMiss (без поля — будь-який) → влучання
    | { kind: 'addDice'; dice: DiceString; toward: 'flip' }  // Improve Fate: 2d4, бонус союзнику/штраф ворогу
}
```
- Статичний ефект (`static: true`), **власник — база d20** (ownership): WFRP-редактор і рушій його не бачать. Для d100 перекидання — це fortune (6c).
- **Ліміти.** `passiveNoLimits` послаблюється: пасивна здібність може мати `limits`, якщо всі її ефекти — `rollModifier` (Zod `superRefine`). Точка кидка: `withinLimits` перед застосуванням, `recordUse` **лише коли модифікатор змінив результат** (Peerless Aim не витрачається на влучання; Improve Fate — лише коли перевертає результат). `perTurn` уже скидається на `turnStart` власника.
- **Автоматичне застосування** (вибір гравця — поза обсягом): `keepHigher` бере більшу суму; `missToHit` — лише на промах; `addDice` `toward:'flip'`: кидок 2d4 робиться лише коли результат можна перевернути (союзник провалив і `total + max ≥ DC/AC`, або ворог успішний і `total − max < DC/AC`), застосовується, якщо реально перевертає; інакше ліміт не витрачається. Союзник/ворог — сторона власника ефекту.
- **Читання.** Новий `ModifierQuery` `{ rollMod: 'attack'|'save'|'check'|'damage' }` → `ModifierResult.rollMods: { effect, ownerId, abilityKey }[]` (аура Improve Fate — через наявний `appliesTo` з дальністю 60 фт). Застосування — чисті функції в `systems/d20/rules/dice/roll-mods.ts`: `applyDamageRollMods(dice, mods, rng)`, `applyD20RollMods(result, mods, rng, target)`; повертають новий результат + список використаних `abilityKey` для `recordUse` + рядки логу.
- **Точки:** шкода — після `damageRolls` і до `computeDamageBreakdown` (лише кубики зброї/атаки, не бонусні); атака — після обчислення влучання проти AC (`missToHit`, `reroll`, `addDice`); сейв і перевірка — у `rollSave`/`roll-check` після `total`, до `success`. Клієнтські кидки: перекидання робить сервер через `rng` (кидок клієнта — лише перший).
- **Нат 1/20:** `reroll` d20 перекидає й натуральні значення; `missToHit` не діє на fumble; `floor` не робить крит.

### Дані (scripts/srd/overrides/feats.ts, `FEAT_MECHANICS`)
| Риса | Здібність |
|---|---|
| Great Weapon Fighting | passive, умови: `attackKind: melee` + `weaponTrait: twoHanded|versatile`; `rollModifier {roll:'damage', mode:{floor, min:3}}` |
| Savage Attacker | passive, `limits.perTurn: 1`, `rollModifier {roll:'damage', mode:{keepHigher}}` (лише атака зброєю) |
| Boon of Combat Prowess | ASI як зараз + passive `limits.perTurn: 1`, `rollModifier {roll:'attack', mode:{missToHit}}` |
| Boon of Fate | ASI + passive аура 60 фт, `limits.perBattle: 1`, `rollModifier {roll:'d20', mode:{addDice, dice:'2d4', toward:'flip'}}` |

### Тест-кейси 6a
- GWF: шкода `[1,2,6]` → `[3,3,6]`; не дворучна зброя → без змін; заклинання → без змін.
- Savage Attacker: другий кидок кращий → береться він, `recordUse`; друга атака в тому ж ході → без ефекту; новий хід → знову діє.
- Peerless Aim (`maxMiss: 4`): AC 15, total 11 → влучання, ліміт витрачено; total 10 → промах, ліміт **не** витрачено; влучання → ліміт не витрачено; fumble → промах.
- Improve Fate: союзник у 60 фт провалив сейв на 2 → бонус 2d4 (стаб rng) перевертає → успіх, ліміт витрачено; союзник за 70 фт → нічого; ворог успішний → штраф.
- Без `rollModifier` — кидки ідентичні до Ч6 (снапшот-тест на відомому rng).
- Пасивна здібність з `limits` і не-`rollModifier` ефектом → Zod відхиляє (як раніше).
- WFRP-кампанія: `rollModifier` не в списку видів редактора; `isEffectInSystem` = false.

## 6b — перевірки WFRP

### 6b.1 `wfrpTestMod` (модуль-ефект WFRP)
```ts
wfrpTestMod {
  test: string;          // ключ системи: навичка ('cool', 'lore'), спеціалізація ('lore:theology'), характеристика ('wp'), група ('magick' = каст+channelling)
  sl?: int;              // ±SL
  advantage?: 'advantage' | 'disadvantage';
  difficultyStep?: int;  // ±крок складності (Challenging → Average = +1)
  perRank?: boolean;     // множиться на ранг таланту (Deep Scholar)
}
```
- Живе в `systems/wfrp/rules/ability-effects.ts` (статичний, `pickable: true`), рядок редактора — у `ability-effect-rows.ts`; ключі перевірок — список `WFRP_TEST_KEYS` з наявних констант навичок/характеристик WFRP (поле редактора — select із цього списку; ядро назв не знає).
- Один читач `wfrpTestBonus(participants, id, testKey, ctx) → { sl, modes, difficultyStep }` у `systems/wfrp/rules/percentile/` — збирає через `collectModifiers` (запит за видом ефекту; без нового обходу здібностей). Ключ матчиться точно, за спеціалізацією (`lore` ловить `lore:*`) і за характеристикою, яка лежить під навичкою.
- Підключення: `rollWfrpSheetTest`, каст і channelling (ключ навички Language (Magick)/Channelling), `psych-test` (Cool/Endurance/WP), захисна навичка в `resolveOpposed`. Атака лишається на `talentSl` (attackBonus) — не дублювати.
- Ранг: як зберігається ранг таланту — визначає план (перевірити `xpCost/maxRank` і будову героя); якщо ранг недоступний у бою — `perRank` = ×1 і рядки з рангами лишаються PARTIAL.

### 6b.2 Характеристики як стати
- `systems/wfrp/meta.ts`: `vocab.abilityStats` для `ws, bs, s, t, i, ag, dex, int, wp, fel` (timed; не baked — один динамічний шлях читання). `modifyStat {stat:'wfrp.ws'…}` (точні id — як у morale-прикладі).
- `participantChars` (або єдина точка, звідки WFRP бере характеристики в бою) додає `collectModifiers({stat}).flat`. Бонус (десятки) перераховується автоматично.
- d20-кампанія цих статів не бачить (vocab модуля поза композицією).

### 6b.3 Валідатори Grim
- Таланти (`validate.ts`): дозволити `wfrpTestMod` і `modifyStat` на характеристиках.
- Заклинання (`spells.ts`): прибрати «≤ 1 ефект» → «≤ 1 power-ефект (`dealDamage`/`heal` з `spellRoll`) + будь-скільки support-ефектів»; support-види доповнити `modifyStat` на характеристиках, `wfrpTestMod` у `grantAbility`, тимчасовий `modifyStat maxHp` (замість d20-шного `maxHpBoost` для Soul Draw/Vital Siphon — план перевіряє, що WFRP читає `maxHp` у бою). Кожен support із `duration`.

### 6b.4 Дані
`data/templates/grim-d100/{feats,spells}.json` (джерело шаблону) + `verdicts.json`: SK-таланти (Deep Scholar ×12, Keen Sense, Fast Runner…), CM-таланти (Mighty Arm, Quick Feet, Hale Constitution…), CM-заклинання (Boon-и +10, Quicksilver Mind, Bark Hide), MAXW (Soul Draw, Vital Siphon). Рядки з другою відсутньою можливістю — PARTIAL з оновленими `keys`.

### Тест-кейси 6b
- Талант «+1 SL на Lore» → `rollWfrpSheetTest` для `lore:theology` з тим самим `presetRoll` дає SL на 1 більший (і перевертає результат на межі).
- `perRank` ранг 3 → +3 SL.
- `advantage` на Cool → `psych-test` кидає двічі.
- `modifyStat wfrp.s +10` на 6 раундів → характеристика +10, SB +1; після тривалості — повернення.
- Без `wfrpTestMod` — результати перевірок ідентичні до Ч6.
- d20-кампанія: `wfrpTestMod` і `wfrp.*` стати відсутні в редакторі; WFRP-кампанія: `rollModifier` відсутній.
- Валідатор: заклинання з 1 power + 2 support — ок; 2 power — помилка; талант з `wfrpTestMod` — ок.

## 6c — магія WFRP (окрема сесія)

- `resolution.kind: 'systemTest' { test, difficulty, opposed?: boolean, onFail?: effects, onPass?: effects, repeat?: 'roundStart'|'roundEnd' }` у `SpellResolutionSchema`; резолвить новий необов'язковий метод `ruleSystemOf(rules).magic.tested.resistTest` (d20 його не має → валідатор/редактор не пропонує kind). Перевірка цілі — через `wfrpTestBonus` (6b).
- `wfrpCastMod { direction: 'incoming'|'outgoing'|'dispel'; sl }` — у `castSetup` (outgoing), `wfrpDispel` (dispel), тест цілі `systemTest` (incoming). Зона (Spellward Shout) — через наявні зони з цим ефектом.
- `wfrpFortune { pool: 'fortune'|'fate'; gain: Amount; perSl?: int; expiresRounds? }` — на `WfrpParticipantState`; `forceReroll` — поза обсягом, якщо потребує вікна реакції.
- `casting.magic.attribute` → `attribute | attributes[]` з `{ condition, levels | perSl, rounds?, endTest? }`; `wfrpLoreAttribute` приймає обидва; старі рядки валідні.

## Поза обсягом

Lucky (немає в даних), вибір гравця «застосувати/ні» для `rollModifier` (авто), Reliable Talent (`floor` на check d20 — можна даними, якщо дешево), Resilience/Resolve (немає стану), рядки Grim із наративними ключами (NC, NARR, GATE, ECON).

## Ратчети й межі

Ядро не називає систем: `rollModifier` — ядрова схема з власником-d20, застосування в `systems/d20`; усе WFRP — у `systems/wfrp` і `scripts/templates/systems/wfrp`. `system-literals`/`system-imports` не ростуть; cycles = 0.
