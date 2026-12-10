# Епік «Покриття здібностей» — план

> **Для агентів:** це план епіку з частин. Кожна частина виконується в **окремій свіжій сесії**: короткий spec → детальний план частини (`superpowers:writing-plans`) → SDD на Sonnet → один фінальний Opus-рев'ю → наповнення даних, які частина розблокувала → прогін метрики покриття. Тести — один повний прогін наприкінці частини.

**Мета:** перевести якомога більше заклинань, скілів, рис і талантів із проду з `note`/`manual`/опису на декларативні тригери й ефекти рушія.

**Вихідні дані:** аудит проду 2026-11-28 — `docs/superpowers/research/2026-11-28-content-gaps/` (`gap-srd-al.md`, `gap-srd-mz.md`, `gap-grim.md`, `gap-homm.md`; у кожному — таблиця ключів можливостей і вердикт по кожному рядку).

**Стан на старті (FULL / PARTIAL / NONE):**

| Набір | FULL | PARTIAL | NONE |
|---|---|---|---|
| SRD, справжні заклинання (340) | 65 | 163 | 112 |
| SRD, дії монстрів (159) | 75 | 84 | 0 |
| SRD, риси (21) | 5 | 6 | 10 |
| Grim, заклинання (252) | 41 | 28 | 183 |
| Grim, таланти (246) | 24 | 6 | 216 |
| HOMM5, заклинання (55) / скіли (120) | 51 / 116 | 3 / 2 | 1 / 2 |

**Ціль епіку:** SRD-заклинання FULL ≥ 70%, дії монстрів ≥ 90%, Grim-заклинання FULL+PARTIAL ≥ 60%, Grim-таланти ≥ 50% (решта — свідомо наративні, з `note` на аркуші), HOMM5 і риси SRD — 100% бойового.

## Глобальні обмеження

- Ядро не називає системи й модулі: усе WFRP-специфічне — через `SystemSlot`/module-effects/`ruleSystemOf(rules)`; нові ключі `system-literals`/`system-imports` ратчетів не додаються.
- Ефекти читаються лише через `collectModifiers`/`runAbilities`, колонка `abilities` — лише через `lib/utils/abilities/read.ts`.
- Кожен новий вид ефекту/тригера: Zod-схема + реєстр (`registry/effects`, `registry/triggers`) + редактор (`AbilityListEditor`/spell editor) + i18n-ключі в `uk` і `en` + підтримка в `summary.ts` (людський опис).
- Зміни стану бою — лише через `runBattleMutation`; `snapshot` пишеться разом із `snapshotHash`; відповіді — дельти.
- Нові поля в JSONB — тільки опційні (старі рядки валідні без міграції даних). Міграції схеми БД — expand-only (у більшості частин не потрібні).
- Дані виправляються **в джерелах шаблонів**, не в прод-кампаніях руками: `scripts/srd/overrides/{spells,spells-utility,feats,units}.ts`, патерни імпорту `lib/server/compendium-import/adapters/spell-patterns/`, `scripts/templates/grim-d100/`, `scripts/templates/heroes-homm/`. Публікація на прод — `pnpm constructor:srd-template` / `constructor:grim-template` лише після «так» власника.
- Коментарі — англійською, мінімальні.

## Що перевикористовуємо (не писати вдруге)

| Потреба | Наявне |
|---|---|
| Тимчасові ефекти на цілі | `ActiveEffect` (`types/battle.ts`) з `abilityEffects`, `duration`, `saveEnds`, `breakOnDamage`, `consumeOn`; зняття — `removeEffects` |
| Тригери й умови | `TriggerSchema` (`schema/triggers.ts`), `ConditionSchema` (`schema/conditions.ts`), `evaluateCondition`, `triggerMatches` |
| Ліміти використань | `limits` + `usage.ts` (`withinLimits`, `recordUse`, `resetUsage`) |
| Вікно реакції поза ходом | Counterspell window: `pendingChoice` з `shown.kind: 'counter'`, `counter-window-mutation.ts`, `lib/utils/battle/counter/eligibility.ts`; `reactionBlocker`/`canReact` (`systems/d20/rules/reactions`) |
| Зони | `SpellZoneSchema` (`onEnter`/`onTurnStart`/`onExit`), `anchoredZone`, `createTerrain`, `zone-effects.ts` |
| Вибір/випадковість | `chooseOne`, `randomOf`, `inputDice` |
| Формули | `engine/core/amount.ts`, `variables.ts`, `system-variables.ts` |
| Відкладені удари | `pendingHits` |
| Карта | туман (`map-fog`), погода (`map-weather`), рельєф (`map-terrain`), резерв учасників (поза сіткою) |
| Поза боєм | відпочинок на мапі світу, WFRP downtime (`systems/wfrp/ui/downtime`, `rules/downtime`) |

---

## Частина 0 — Метрика покриття + прохід виправлення даних

Найдешевша частина: рушій не змінюється, а помилок у даних близько 150 (SRD), 21 + ~44 (Grim) і ~10 (HOMM5, риси).

**0.1 Скрипт метрики** `scripts/content/ability-coverage.ts` (`pnpm content:coverage [--campaign <id>|--template srd-5.2|grim-d100|heroes-homm] [--json]`), лише читання.
- Класифікує кожен рядок (spell/skill/feat/unit) автоматичними ознаками: `manual` · порожні ефекти · лише `note` · `mark` без жодного читача (`hasMark`/`perMark` у тому ж наборі) · flag-ключ без споживача · інакше «structured».
- Читає й ручні вердикти з `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` (`{ slug: { verdict, keys[] } }`) — їх згенерувати з чотирьох звітів один раз (агент-парсер), далі частини оновлюють записи, які закрили.
- Виводить таблицю як вище + топ ключів, що лишилися.
- Тести: фікстура з 6 рядків (по одному на кожну ознаку) → очікувані класи.

**0.2 Виправлення даних SRD** (`scripts/srd/overrides/spells.ts`, патерни імпорту):
- постійні зони як разові шаблони → `template.zone` з `onEnter`/`onTurnStart` (Moonbeam, Web, Stinking Cloud, Sleet Storm, Grease, Entangle, Black Tentacles, Blade Barrier, Wall of Ice/Thorns/Wind, Conjure Woodland Beings, Faithful Hound, Gust of Wind);
- пропущені райдери дій монстрів (`modifyStat` speed/AC, `applyCondition` blinded/prone, `push`) і шкода щоходу через `dot.linkedToCondition` (Spores, Vortex, Whelm, Swallow, Searing Smite);
- вибір під час касту через наявний `chooseOne` (Protection from Energy, Resistance);
- мульти-цілі як `area`/`template` замість одиночної цілі (Mass Healing Word, Mass Suggestion);
- точкові помилки: Mass Heal (700 кожному), Vitriolic Sphere (`onSuccess`), Ray of Enfeeblement (save, не attack), Nightmare, Hex/Hunter's Mark (додаткова шкода через `damageBonus` + `hasMark`);
- повний список — розділ «data bugs» у `gap-srd-al.md`/`gap-srd-mz.md`.

**0.3 Grim** (`scripts/templates/grim-d100/`): 21 заклинання «Self …» з `targeting.kind: enemy` → `self`; ~44 manual-заклинання й 11 талантів, які вже виражаються (список «fillable today» у `gap-grim.md`) → native.

**0.4 HOMM5 і риси:** Корені (+`immobilized`), Ляльковод/Шал (`affectsHeroes: false`), Магічний імунітет (лише контроль), Truesight (`sense`), Spell Recall (`spellCast` + `chance` + `restoreSpellSlot`), Overwhelming Strike; прибрати 18 порожніх `note` з рис і дублікати Alert/Inspiring Leader; видалити мертві поля `spellEnhancement*`/`spellEffectIncrease`/`spellTargetChange`/`spellAdditionalModifier` з форм і типів (колонки — окремою expand/contract-хвилею пізніше).

**Готово, коли:** метрика показує приріст FULL ≥ +60 по SRD і ≥ +40 по Grim; шаблони перебудовані локально (`pnpm srd:build`), опубліковані після «так».

---

## Частина 1 — Тимчасова здібність від заклинання (`grantAbility`)

Головний розрив між тригерами й конструктором: заклинання не може повісити на ціль `{trigger, condition, effects, limits}` на N раундів.

**Рішення:**
- `ActiveEffect.grantedAbilities?: Ability[]` (той самий `AbilitySchema`, що й у власників).
- `resolvedAbilitiesOf(p)` (`engine/core/participants.ts`) повертає `battleData.resolvedAbilities` **плюс** здібності з активних ефектів (`source = { kind: 'effect', id: effect.id, casterId }`). Зняття ефекту (`removeEffects`, кінець тривалості, концентрація) автоматично прибирає здібність.
- Новий spell-ефект `grantAbility { ability: Ability; duration: Duration; target: 'self'|'target'; concentration?: boolean; label? }` у `SPELL_ONLY_EFFECTS`; і ability-ефект з тим самим ім'ям (скіл/артефакт дає здібність союзнику).
- Ефекти, які посилаються на «кастера», у наданій здібності резолвляться від `source.casterId` (DC, модифікатор характеристики).
- Тригер-подія `effectExpired { effectKey }` (on-expiry: летаргія Haste).

**Закриває:** TIMED_TRIGGERED_ABILITY (Death Ward, Blink, Holy Aura, Dispel Evil and Good, Conjure Minor Elementals), Fire Shield / Armor of Agathys (hit role target), Hex / Hunter's Mark як «бонус при влучанні по позначеному», Haste on-expiry, ON_KILL_SUMMON (Finger of Death через `kill` + `summon` у наданій здібності), Grim TT (25: `wfrpArmour`/`wfrpWard`/… як пасивні ефекти у наданій здібності — перевірити, що module-effects дозволені в `grantedAbilities`), частково CM, Spell Recall-подібні.

**Тест-кейси:** Death Ward — летальна шкода → HP 1, ефект знято; Blink — `turnEnd` + `chance 50`; Fire Shield — атакувальник отримує 2d8 при влучанні в ближньому бою; зняття концентрації кастера прибирає здібність; дві однакові здібності від двох кастів не дублюються (стек за `stackable`); `snapshotHash` оновлюється.

---

## Частина 2 — Нові події-тригери

Стан: виконано 2026-11-29, див. STATUS.

**Рішення (розширення `TriggerSchema` + місця, де рушій їх стріляє):**
- `miss { role: attacker|target, attackKind? }` — поряд із `hit` у пайплайні атаки.
- `damageTaken { role: target|source, damageKinds?, minAmount? }` — одразу після `applyDamageConsequences`.
- `healed { role: target|healer }`.
- `saveResolved { result: success|fail, role: saver|caster, ability? }`.
- `moved { phase: start|end, cause: voluntary|forced|any }` і `enteredCell`/`leftReach` не робимо окремо — `moved` + умова `withinFeetOf`.
- `effectExpired` (з Ч1).
- Ефекти: `repeatSave { effectKey }` (повторний кидок по `saveEnds` з будь-якого тригера — Dominate, Hideous Laughter на шкоду), `endEffect { effectKey | sourceSpell, who }` (Sanctuary/Invisibility/Mislead закінчуються на власну атаку чи каст).

**Закриває:** REPEAT_SAVE_ON_DAMAGE (5), CONDITION_ENDS_ON_OWN_ACTION (2+), ATTACK_HALF_ON_MISS (Acid Arrow), DAMAGE_LINK (Warding Bond: `damageTaken` → `dealDamage` кастеру), тригери, що бракували HOMM/рисам (`miss`, `heal`, `saveMade`); основа для Ч3 і Ч7.

**Тест-кейси:** кожна подія стріляє рівно один раз на одну дію; `damageTaken` з `minAmount`; `repeatSave` знімає стан при успіху; `endEffect` на власну атаку — ефект знято до розрахунку атаки (Sanctuary не захищає вже атакувальника).

---

## Частина 3 — Узагальнене вікно реакції

**Рішення:** узагальнити вікно Counterspell до `pendingChoice.shown.kind: 'reaction'` з подіями-приводами:
`hitAgainst` (до застосування шкоди — Shield, ретроактивний +5 AC переграє влучання), `targetedBy` (до резолюції), `damageTaken` (Hellish Rebuke, Absorb Elements), `allyAttacked` (Protection, Silvery Barbs), `saveFailed` (Indomitable-подібні), `enemyLeavesReach` (уже є атака при відході — не чіпати).
- Тригер здібності `reaction { on: <привід>, ... }` + у заклинання `cost: 'reaction'` з полем `reactionOn`.
- Пропозиції будуються як у `counterReactors`: бік, `canReact`, дальність/видимість, наявність слота/ліміту. Таймаут вікна → «без реакції».
- Пайплайн атаки: точка паузи між кидком і шкодою; після відповіді повторна резолюція влучання з новими модифікаторами.

**Закриває:** REACTION_RETROACTIVE (Shield), примусове виконання умов реакції (Hellish Rebuke), Absorb Elements, Silvery Barbs, DECOY_INTERCEPT частково, Grim T:OPT частково (опоненти/контратаки), HOMM «справжня реакція».

**Тест-кейси:** Shield перетворює влучання на промах і діє до початку наступного ходу; гравець без реакції не отримує пропозиції; два реактори — обидва бачать вікно, застосовуються в порядку ініціативи; таймаут не блокує бій; дельта відповіді містить лише змінене.

---

## Частина 4 — Умови й фільтри в заклинаннях

**Рішення:**
- Кожен елемент `spellEffects` може мати `if?: Condition` (перевикористати `ConditionSchema`); оцінюється на кожну ціль.
- Нові типи `Condition`: `targetSize { max?|min? }`, `targetHpAtMost { amount }` (абсолютне), `targetHasTag { tags }`, `saveMargin { atLeast }`, `onTerrain { kind }`.
- `SpellTargetFilterSchema`: `sizes`, `conditions: string[]` (grappled-by-caster, prone, charmed), `excludeCreatureTypes`, `requiresLineOfSight`.
- `resolution.save`: `onFail?: SpellEffect[]`, `onSuccess?: SpellEffect[]` (замість одного `half|none`, старе поле лишається), `immunityAfterSave?: { rounds | hours }`, `staged?: { then: SpellEffect[]; afterFails: number }` (Sleep: incapacitated → unconscious).
- Прапорці `advantageForAttackers`/`disadvantageForAttackers`: `vsCreatureTypes`; `disadvantage` отримує `consumeOn: ownAttack` (Vicious Mockery).

**Закриває:** TARGET_SIZE_FILTER (12), TARGET_FILTER_STATE (13), TARGET_CONDITION_FILTER (4), TARGET_FILTER_EXCLUDE (2), EFFECT_BRANCH_BY_TARGET_STATE (3+), STAGED_SAVE (5), IMMUNITY_AFTER_SAVE (3), SAVE_MARGIN_BRANCH, SAVE_MOD_BY_CREATURE_TYPE, FLAG_CREATURE_TYPE_FILTER, FLAG_CONSUME_DISADVANTAGE, Grim COND (4), Grim TB (7, разом із фільтром зони за тегом).

**Тест-кейси:** Power Word Stun — `if targetHpAtMost 150`, інакше нічого; Swallow лише по grappled-by-caster ≤ Medium; Horrific Visage — імунітет 24 год після успіху; Sleep — `staged`; невідповідна ціль відхиляється на сервері (422), не лише в UI.

---

## Частина 5 — Кубики й формули в значеннях

**Рішення:**
- `Amount` (`engine/core/amount.ts`) = `number | { dice: '1d4', perRoll?: true } | { formula }`; формула може містити кубики й змінні кастера.
- `perRoll: true` — бонус кидається при кожному споживанні (Bless/Bane/Guidance до атак і рятівних кидків), лог показує кидок.
- `maxHpBoost` дозволяє від'ємні значення й `fromDamageDealt: true` (Vampire Bite, Harm, Life Drain, Grim MAXW); прапорець `noHealing`.
- `damageReduction { amount: Amount, perTurn? }` (Resistance), `healMaximize`, `deathSaveAdvantage`, `exploding` у кубиках заклинання, окремий `upcastDice` для другого типу шкоди.
- `modifyCheck { skill|ability, amount }` (Pass without Trace +10).
- `Duration.rounds` і `range`/`size`/`maxTargets` приймають `{ formula }` — обчислюється при касті з `system-variables` (Grim: бонус Волі, Спілкування…). Ядро бачить лише змінні, імена дає система.
- Підняти ліміти: `template.size` до 300, `push.feet` до 60.

**Закриває:** DICE_BONUS_ROLL (10), HP_MAX_REDUCTION (5) + MAXW (2), DICE_PENALTY_ON_DAMAGE, DAMAGE_REDUCTION_DICE, HEAL_MAXIMIZE, DEATH_SAVE_ADVANTAGE, EXPLODING_DICE, MULTI_DAMAGE_UPCAST (2), CHECK_BONUS_FLAT, TEMPLATE_SIZE_CAP (4), PUSH_RANGE_LIMIT (3), **Grim DUR (133 — найбільший одиночний блокер Grim)**.

**Тест-кейси:** Bless — кожна атака отримує окремий 1d4 (детерміновано через seed); від'ємний maxHP не опускає поточні HP нижче 0 і знімається Greater Restoration; формула тривалості з бонусом Волі 4 → 4 раунди; старі числові значення валідні без змін.

---

## Частина 6 — Маніпуляції кидком і перевірки систем

**Рішення:**
- Ефект `rollModifier { roll: attack|save|check|damage; mode: reroll{below?}|keepHigher|floor{min}|missToHit|addDice{Amount}; limits? }` — застосовується в точках кидка ядра; для d100 — система вирішує, що означає reroll/±SL.
- Перевірки системи: `testMod { test: <ключ системи>; amount|advantage|difficultyStep }` — ключі й читання в `systems/wfrp` (`sheet-test.ts`, `resolvePercentileTest`) через module-effects; ядро не знає назв навичок.
- Характеристики системи як стати для `modifyStat`: `SystemSlot` експортує список stat-ключів (WFRP: WS/BS/S/T/I/Ag/Dex/Int/WP/Fel), `collectModifiers` їх приймає.
- `resolution.kind: 'systemTest'` — опір/протиставлена перевірка, яку резолвить `ruleSystemOf(rules).spellResolution` (d20 — рятівний кидок, WFRP — Cool/Endurance/Channelling з onFail).
- Пул удачі: `fortune { gain|spend|forceReroll }` (WFRP Fortune/Fate) — module-effect.
- `castMod { incoming|outgoing|dispel; amount }`.
- `casting.magic.attribute` → список станів `{ key, levels | perSL, duration?, endTest? }`.

**Закриває:** no-after-roll-override (GWF, Savage Attacker, Peerless Aim, Improve Fate), Grim TM (74), CM (24), RT (13), FP (6), SD (4), MC (26), Lucky-подібні.

**Тест-кейси:** GWF — 1–2 на кубику шкоди → 3; Peerless Aim — промах на ≤ 4 → влучання з лімітом 1/хід; WFRP-талант «+1 SL на Lore» змінює результат `resolvePercentileTest`; d20-кампанія не бачить WFRP-ключів у редакторі.

---

## Частина 7 — Стани й контроль

**Рішення:**
- Механіка станів 5e у `CONDITION_5E_REGISTRY`: `charmed` (не може атакувати чарівника, перевага на соціальні перевірки чарівника), повний `frightened` (перешкода, поки джерело видно, заборона наближатися), `deafened`.
- `saveEnds` отримує `tally: { successes: 3, failures: 3, onFail: SpellEffect[] }` (Contagion, Flesh to Stone); `escapeDc` — число замість `true`.
- Кінець стану: `endsOn: ownAction | allyHelp | objectDestroyed` (Nightmare, Entangling Rope, Web — разом із Ч8b).
- Примусова поведінка: `forcedAction { options: flee|approach|drop|prone|halt|random(table) }` на `turnStart` цілі — реалізується як надана здібність з Ч1 + `randomOf` (Confusion d10).
- Перезарядка дій монстрів: `limits` для заклинань (перевикористати `usage.ts`) + `recharge { min: 5 }`.
- `grantAction` з обмеженням (`only: attack1|dash|disengage|hide|utilize`), `actionOrBonus` (Slow).
- `breakConcentration`, `stabilize`.

**Закриває:** CHARM_NO_MECHANICS (10), FEAR_INCOMPLETE (4), FORCED_BEHAVIOR (10), MIND_CONTROL_COMMAND частково, ACTION_COOLDOWN (18), REPEAT_SAVE_COUNTER (2), ESCAPE_DC_CUSTOM (6), CONDITION_END_* (3), RESTRICTED_EXTRA_ACTION (2), ACTION_OR_BONUS_ONLY, CONCENTRATION_BREAK/INTERACTION (4), DEATH_STATE.

**Тест-кейси:** зачарований не може обрати чарівника ціллю (422); переляканий не може стати ближче до джерела; Recharge 5–6 на `turnStart` власника; Confusion — один результат таблиці за хід, видно в лозі.

---

## Частина 8a — Зони, стіни, пастки (змерджено в локальний main)

Зроблено: рухомі зони, `onRound`/`onTurnEnd`/`onMove`, бар'єри, стіни ring/dome із сегментами й укриттям, пастки (`hidden`, `consumeOnFire`), придушення. Світло — у Частині 8c, `storedSpell` відкладено.

**Рішення:**
- Рухомі зони: `zone.move { perTurn?: feet; byAction?: action|bonusAction }` (Cloudkill, Moonbeam, Sunbeam, Incendiary Cloud); `onRound[n]` для розкладу (Storm of Vengeance, Tsunami).
- Бар'єри: `zone.barrier { blocks: enter|exit|both; who: side|creatureTags; spellsUpToLevel? }` (Antilife Shell, Forcecage, Magic Circle, Private Sanctum, Grim TB).
- Стіни: `createTerrain.wall` отримує `shape: line|ring|dome`, `blocksSight`, `blocksProjectiles`, `hp?`, `damageOnCross?` (Wall of Fire/Ice/Thorns, Blade Barrier, Prismatic Wall).
- Шкода за рух у зоні: `zone.onMove { perFeet: 5, effects }` (Spike Growth).
- Пастки: `zone.hidden`, `zone.armed`, `consumeOnFire`, без ліміту 600 раундів, `storedSpell` (Glyph of Warding, Alarm, Symbol, Programmed Illusion).
- Світло: перенесено в Частину 8c.
- Придушення магії в зоні: `suppressEffects` (Antimagic Field).

**Закриває:** MOVING_ZONE (5) + ZONE_RELOCATE (2), ZONE_SCHEDULED_MULTI (2), BARRIER_ZONE + MOVEMENT_BARRIER (8), WALL_OBSTACLE + COVER_WALL (5), MOVE_DAMAGE, PLACED_TRAP/TRAP_TRIGGER (6), LIGHT_LEVELS/LIGHT_VISION (8), SUPPRESS_ONGOING_MAGIC, Grim ZC (3).

---

## Частина 8b — Переміщення й зникнення з мапи (змерджено в локальний main)

Зроблено: режими `push` (away/toward/toCell/teleport), `teleportSelf` з пасажиром, `movementMode`, `leaveMap` + `offMap` з поверненням і втечею. Покриття SRD заклинань 131/113/96 → 140/108/92, monsterActions 126/33/0 → 132/27/0, HOMM заклинання 53/0/1 → 54/0/0; `objectHp`, Grim DT, Blink — відкладено (STATUS).

**Рішення:**
- `forcedMove { mode: push|pull|toCell; feet: Amount; who }` (pull до кастера, Telekinesis, Thunderwave), ability-ефект `teleport { target: self|eventTarget|ally; feet }` (Телепортація HOMM, Misty Step для інших, Blink Steps).
- Режими руху як стати: `speedFly`, `speedClimb`, `speedSwim`, `hover`; `path.ts` враховує режим (Fly, Spider Climb, Levitate, Gaseous Form).
- `leaveMap { mode: banish|ethereal|engulfed; hostId?; returnTo: origin|nearest }` — учасник поза сіткою (як резерв), без ходів або з обмеженим ходом, повернення на закінченні; `engulfed` рухається з господарем + `dot` + вихід дією (Banishment, Maze, Imprisonment, Etherealness, Swallow, Engulf, Whelm).
- `restraint.objectHp` (Web, Entangling Rope).

**Закриває:** FORCED_MOVE_* (4), no-teleport-effect (2), GRANT_MOVEMENT_MODE/MOVEMENT_MODE (7), TEMP_REMOVE_FROM_MAP/BANISH (5), PHASE_OUT (2), ENGULF_SWALLOW/CARRY (8), BREAKABLE_RESTRAINT (2), Grim DT (3).

---

## Частина 8c — Світло (змерджено в локальний main)

Зроблено: `zone.light` з перекриттям за рівнем, `ambientLight` мапи, `emitLight`, `seeInvisible`, `revealed`, `inLight`, затінення й туман. Покриття SRD заклинань 140/108/92 → 143/110/87; Shining Smite і Grim Scale Mirage — PARTIAL (STATUS).

**Рішення:**
- `zone.light: bright|dim|darkness` поверх `obscured` + умова `inLight` (Daylight, Darkness, Light, Dancing Lights, Continual Flame, See Invisibility, Produce Flame, Shining Smite, Starry Wisp, Grim Scale Mirage); ключі LIGHT_LEVELS/LIGHT_VISION.

---

## Частина 9 — Призов, перевтілення, зброя

**Рішення:**
- `summon` із бібліотеки: `unitRef` + масштаб за рівнем слота (`scaling: { hp, attacks, ac }`), `chooseOne` дозволяє `summon`/`summonInline` варіанти (Conjure Animals, Animate Dead, Summon Dragon, Grim SM).
- `summonInline`: мультиатака N, власні `abilities` (через `grantAbility`-механізм Ч1), режими дій (Arcane Hand).
- `transform` з меню форм: `options[]` (Alter Self, Animal Shapes), `statblock: unitRef` з буфером HP (Polymorph, Shapechange), мультиціль з різними формами.
- `naturalWeapon { attack }` — тимчасова атака; `weaponOverride { ability?, die?, magical?, damageType?, qualities? }` (Shillelagh, Magic Weapon, Elemental Weapon, True Strike; Grim WQ — якості WFRP через module-effect).

**Закриває:** SUMMON_STATBLOCK/SCALING/FORM_CHOICE/MULTI_MODE (11), SHAPE_STATBLOCK + SHAPECHANGE_STATSWAP (5), NATURAL_WEAPON_GRANT, WEAPON_STAT_OVERRIDE/ENCHANT (3), Grim WQ (10), SM (8), content-gap «Обраний елементаль».

---

## Частина 10 — Поза боєм (utility)

Найбільший обсяг: ~100 SRD-заклинань, 68 Grim-заклинань, 25 Grim-талантів (економіка) і 27 (доступ до традицій). Окремий spec з брейнштормом обов'язковий.

**Напрям рішення (для spec):**
- `executionMode: 'utility'` замість `manual` для наративних: каст поза боєм з аркуша/мапи світу, витрачає ресурс (слот/ману), пише запис у журнал кампанії.
- `resolution.kind: 'dm'` — запит ДМу з полем відповіді (Augury, Commune, Detect Thoughts) через сповіщення; відповідь бачить кастер.
- Ефекти на аркуші з тривалістю в ігровому часі (хвилини/години/дні) — `sheetEffects` персонажа, що переносяться в бій на старті (Mage Armor 8 год, Aid, Heroes' Feast, Longstrider). Потрібне ігрове годинникове джерело (є відпочинок на мапі світу — перевірити, чи є час).
- Розвідка на мапі: `revealFog { radius }`, `remoteSensor` (Arcane Eye, Clairvoyance), `showTokens { tags }` (Detect Evil).
- Погода/рельєф із заклинання (Control Weather, Earthquake) — через наявні `map-weather`/`map-terrain`.
- Подорож: `travel { to: worldMarker }` (Teleport, Word of Recall, Transport via Plants) на мапі світу.
- Тригер `rest { kind: short|long }` (HOMM-скіли, таланти).
- Grim: `downtimeMod { endeavour, amount }` (читає `rules/downtime`), `grantSpellList { lore }` (традиції); HOMM: `unlockSchool { groupIds|all }` (Зехір).
- Риси: змінна вибору (`choice-bound-variable`: Magic Initiate, Inspiring Leader), `swapInitiative` (Alert), `ignoreResistance` (Irresistible Offense).

**Свідомо наративні** (Prestidigitation, Thaumaturgy, Court Manners…) лишаються `note`, але показуються на аркуші; у метриці — окремий клас `narrative`, не рахується як прогалина.

---

## Ціль епіку і частина 11 (рішення власника 2026-12-04)

**Ціль для кожного набору кожного шаблону** (SRD 5.2, Grim d100, HOMM; NARRATIVE не входить у знаменник): FULL ≥ 80% і FULL+PARTIAL > 95%. Юніти — окремий епік. Після 10d: SRD заклинання 53% / 88%, Grim заклинання 26,5% / 73,6%, Grim таланти 36% / 61,7%; SRD риси, дії монстрів і HOMM — у цілі або близько. Канон WFRP для Grim: `~/Work/wfrp-extract/out/wfrp5/{pages,sections,tables.json}`.

- **11a — Grim, ядро механік заклинань** (розбито на 11a-1 і 11a-2, план `docs/archive/superpowers/plans/2026-12-05-ability-coverage-p11a-grim-spells.md`): кілька станів з рівнями за SL, тривалістю й тестом зняття (MC); риси на час через `wfrp*` у `spellEffects` (TT); тривалість формулою на аркуші; overcast за всіма вимірами з `tables.json`; опір тестом навички (RT); крити, хвороби, порча (CRIT).
- **11b — Grim, решта заклинань:** призов (SM), бар'єри з фільтром за типом істоти (TB), utility PARTIAL → FULL.
  - **Додатковий прохід до цілі (рішення 2026-12-05; перерахунок `docs/superpowers/research/2026-12-05-p11a-grim-spells-recount.md` §3).** Після 11a (обидві половини) заклинання Grim мають FULL/PARTIAL/NONE/NARR 135/59/26/32 (знаменник 220, FULL 61,4 %, F+P 88,2 %). Межа 11b (SM 7 P + 3 N, TB 5 N + spirit-whirl, howling-skull, spirit-pyre, utility MAP_UTILITY 5, SENSOR 2, ITEM 2, DM_RESOLUTION 1, залишок SDF 3) дає ≈ +31 FULL → ≈ 166 (75,5 %), NONE ≈ 18, F+P ≈ 91,8 %. Ціль — FULL ≥ 176 і NONE ≤ 10 (F+P > 95 % від 220 означає F+P ≥ 210). Бракує ≈ +10 FULL і ≈ −8 NONE. Тому 11b також включає:
    - **NONE → PARTIAL/NARRATIVE (≥ 8):** наративні RT-рядки (honest-tongue, truth-bind, shame-ward-boon, slip-grip, threshold-line) — через `systemTest` + `note` у валідаторі пакета або через вердикт NARRATIVE; телепорти через наявний `teleportSelf` (short-step — WPB+SL ярдів через `{cast}` з 11a; dark-door + Surprised для суміжних; burrow-pool); невидимість (cloak-of-nothing, стан `invisible`); Martyr (shouldered-pain — перенаправлення шкоди на `grantSource`, як у Warding Bond); страта на 0 Wounds (mercy-stroke — `kill`, якщо HP = 0); vigour-of-the-dead (`grantAction` для Undead-союзників).
    - **PARTIAL → FULL (≥ 10):** AR за матеріалом броні (forked-arc, gilded-javelin, ore-wrench); центральна ціль і шкода зони Great Fires (furnace-burst); вибір локації Crippling Pain (pinprick-doll); ланцюг (forked-arc); залишок TT (brow-blaze — War Leader; betrayal-whisper — заборона передачі Advantage; overhead-bastion — Ward «ззовні»; static-cage — AP за матеріалом і шкода у відповідь; hate-the-wicked — +2 SL після вбивства); за потреби FACE ×2, COND ×4, temper-bands, reaper-blade, feral-surge (SK_BAN).
    - Кожен рядок, переведений у NARRATIVE, зменшує знаменник (≈ +0,2 п. до FULL %). Тому перед плануванням 11b числа треба перерахувати з фактичної метрики після 11a-2.
- **11c — Grim, таланти:** ситуаційний модифікатор тесту (SK, SK_SITUATIONAL), бойові опції з вибором (OPT), ADVANCE_FREE, TERRAIN, ATKPEN, вибір заклинань у таланті (Minor Gift, Wild Spark).
- **11d — SRD:** ILLUSION_INFO, WORLD_OBJECTS, FORCED_BEHAVIOR, OBJECT_TERRAIN_MANIP; 2 з 3 NONE-рис.
- Кожна частина: Opus спершу перераховує свої рядки за книгою, далі план → SDD (Sonnet) → одне Opus-рев'ю. Наприкінці — деплой, публікація шаблонів, живий прогін.

---

## Порядок, оцінка, контроль

| # | Частина | Приблизно закриває рядків | Розмір |
|---|---|---|---|
| 0 | Метрика + дані | ~200 | S |
| 1 | `grantAbility` | ~45 | M |
| 5 | Кубики/формули | ~170 (133 — Grim DUR) | M |
| 4 | Умови/фільтри | ~55 | M |
| 2 | Нові тригери | ~15 + основа | S |
| 3 | Вікно реакції | ~10 | M |
| 7 | Стани й контроль | ~60 | L |
| 6 | Кидки й перевірки систем | ~150 (переважно Grim) | L |
| 9 | Призов/перевтілення | ~40 | M |
| 8a / 8b | Зони / переміщення | ~45 / ~35 | L / M |
| 8c | Світло | ~8 | S |
| 10 | Поза боєм | ~220 | XL (окремий spec) |

Порядок виконання: **0 → 1 → 5 → 4 → 2 → 3 → 7 → 6 → 9 → 8a → 8b → 8c → 10**. Частини 4/5 та 8a/9 незалежні — можна паралельно в окремих worktree.

- Кожна частина закінчується: оновлення джерел шаблонів для закритих ключів → `pnpm content:coverage` (приріст фіксується в `docs/STATUS.md`) → оновлення `docs/architecture/abilities.md`/`battle.md` → живий прогін на stage (каст 3–5 заклинань, що їх розблокувала частина, проти реального бекенду).
- Оцінка вартості: 12 сесій; L/XL-частини — 1–2 сесії кожна. Перед стартом довгого ланцюжка — перевірити `/usage`.

## Фокус рев'ю (для всіх частин)

1. Старі рядки JSONB без нових полів поводяться як раніше (зворотна сумісність кожної схеми).
2. Надані/тимчасові здібності не переживають свого джерела (смерть кастера, зняття концентрації, кінець бою, відкат `rollback`).
3. Вікна-паузи (реакції, запити ДМу) не блокують бій при відключенні гравця — таймаут і продовження.
4. Серверна валідація цілей/умов дублює UI (неможливо обійти через API).
5. d20-кампанія не бачить WFRP-ключів і навпаки (фільтр `isEffectInSystem` у редакторі й рушії).


---

## Частина 12 — Дешеві перемоги (готово, чекає злиття в локальний main)

Зроблено: ~20 малих примітивів (список — [abilities.md](../../architecture/abilities.md#дешеві-перемоги-ч12-покриття-здібностей)) і дані монстрів, HOMM та Grim. Метрика: SRD monsterActions 132/27/0/0 → **153/6/0/0** (96,2 %), SRD spells 274/50/0/16 → **278/45/0/17**, HOMM skills 116/2/2 → **120/0/0**, HOMM spells 54 → **55/55**, Grim spells 180/30/8/34 → **188/22/8/34**. Спека й план — `docs/archive/superpowers/{specs,plans}/2026-12-10-ability-coverage-p12-cheap-wins.md`, звіти — `docs/archive/superpowers/reports/2026-12-10-ability-coverage-p12/`.

### Хвости після P12

- **Відкладені SRD-заклинання:** wall-of-ice, reverse-gravity, animate-objects.
- **Відкладені Grim:** elemental-exhale (CAST_VARIANT), pack-frenzy (FRENZY_FURY), huntmaster-trail (VS_MARK_BONUS), cleansing-burn (SUSTAIN_CHANNEL).
- **Kraken fling:** PARTIAL `FLING_LANDING_SAVE` (істоти в клітинці приземлення не кидають рятівку).
- **Поза межами P12 (монстри):** djinni whirlwind, wight life-drain, ghost possession, solar teleport, centaur trample.
- **Відкладені дрібниці рев'ю:** сторінка листа не показує бонус `kindTargetsBonus` для дальніх атак (build-sheet.ts:236); `regurgitate.feet` не жорсткий (лише нотатка в battle.md); редактор `spellFailure` за замовчуванням `somaticOnly: true` (з `verbalOnly` це «S і V»); конкретний ключ помилки для `verbalCastBlocked` і сіра кнопка V-заклять у книзі; `breakFree` без перешкоди кидка закутого атакуючого; `castSl` без поля в редакторі; conjure-celestial масштабує половину успіху як повну (+1d12 замість +0,5) і без модифікатора лікування.
- **M/L-пункти, що лишаються:** двері й об'єкти, спорядження в бою, верхові тварини, одержимість, збережені заклинання (stored spells), пул Fortune, wild-shape, extended-тести й тести хвороб.
