# Покриття здібностей 11d — заклинання SRD 5.2 і 2 NONE-риси — дизайн

Дата: 2026-12-09. Гілка `feat/ability-coverage-p11d` (= main `6bbfd94f0`), робоча тека `../dnd-tracker-p11d`. 11d-1 і 11d-2 — дві сесії на цій гілці (або 11d-2 новою гілкою від main після злиття 11d-1, як 11c).

**Вхід:** перерахунок `docs/superpowers/research/2026-12-09-p11d-srd-spells-recount/` (README §5 — межа, §6 — рішення власника, усі прийняті за замовчуванням; `group-A.md`, `group-B.md`, `group-C.md` — канон за рядком і id можливостей). Канон: `description` у `data/templates/srd-5.2/{spells,feats}.json`. Метрика: `pnpm content:coverage --template srd-5.2`. Вердикти: `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json` → `srd-5.2.{spells,feats}` (правляться руками). Дані: `scripts/srd/overrides/{spells,spells-riders,spells-utility,feats}.ts` → `pnpm srd:build` → `data/templates/srd-5.2/*.json`.

**План:** `docs/superpowers/plans/2026-12-09-ability-coverage-p11d-srd-spells.md`.

## 1. Мета, метрика, поділ

Ціль власника: FULL ≥ 80 % і F+P > 95 % від знаменника (без NARR). При NARR 16 знаменник 324 → **FULL ≥ 260, NONE ≤ 16**. Риси: 2 з 3 NONE → FULL.

| spells (340) | FULL | PARTIAL | NONE | NARR | FULL % | F+P % |
|---|---|---|---|---|---|---|
| зараз (перевірено) | 174 | 116 | 38 | 12 | 53,0 | 88,8 |
| лише D-правки | 219 | 104 | 1 | 16 | 67,6 | 99,7 |
| **після 11d-1** | **257** | **66** | **1** | **16** | **79,3** | **99,7** |
| **після 11d-2** | **281** | **43** | **0** | **16** | **86,7** | **100** |

Риси (feats 21): 18/0/3 → **20/0/1** після 11d-1 (night-spirit, grappler; dimensional-travel лишається NONE).

Ціль FULL досягається після 11d-2; NONE ≤ 16 — уже після 11d-1. Корекції чисел відносно README — §10.

## 2. Рішення (прийняті власником, README §6)

1. Utility FULL за прецедентом `water-walk`: disguise-self, seeming, hallucinatory-terrain, alter-self, mirage-arcane, guards-and-wards, phantom-steed, planar-ally, reincarnate. simulacrum, arcane-lock, knock — ні.
2. Правило «†» для позавимірних просторів/подорожей (rope-trick, demiplane, mansion, astral-projection, plane-shift, gate) і висоти/падіння (jump, levitate, feather-fall); FALL-1 робимо (11d-2).
3. NARR 16: +illusory-script, sending, telepathic-bond, create-food-and-water, elementalism, mending; −thaumaturgy (→ FULL), −speak-with-plants (→ PARTIAL). speak-with-dead лишається NARR.
4. dominate ×3 — перехід боку через `charm`, ціна Reaction не моделюється; suggestion/mass-suggestion — пресети наказів + `askDm`.
5. Трупи/об'єкти як ціль — матеріальний компонент, рушій не перевіряє.
6. conjure-celestial: союзник = Healing, ворог = Searing; goodberry — ягоди роздаються на касті; holy-aura/globe — цілі фіксуються на касті; remove-curse — явний список `spellIds`; conjure-animals — Adv на Str save без перевірки 5 фт.
7. heat-metal / telekinesis лишаються PARTIAL (DISARM-1 — хвости).
8. Риси: night-spirit + grappler.
9. Поділ 11d-1 / 11d-2; решта M/L — хвости (§9).

Рішення, яких власник ще не бачив, — §11 (з варіантом за замовчуванням).

## 3. Звірка тверджень перерахунку з кодом

| Твердження | Код | Висновок |
|---|---|---|
| TURNSTART-SKIP | `turn/turn-start.ts:411-445` `resetTurnFlags(updated, original, …)` читає `skip_action`, `no_bonus_action`, `no_reaction` з `original` — учасника, переданого в `processStartOfTurn` (`:511`), тобто **до** `zoneTurnStart` (`:315`) | **підтверджено**. Ефект зони на старті ходу не забирає дію цього ходу |
| CLS-FIX | `scripts/content/lib/load.ts:46-50` — гілка `grantAbility` збирає лише `ability.effects` | **підтверджено**: `modifiers`/`markers` гранту ігноруються, `slow` → noteOnly → NONE |
| cleanse без фільтра | `registry/effects/state/index.ts:315` `applyCleanse` знімає всі `debuff` (+ усі `buff`/`condition` за прапорцями) | **підтверджено** |
| applyCharm і імунітет | `registry/effects/control.ts:135` перевіряє лише `immuneTo(…, 'charm')` | **підтверджено**: `conditionImmunity ['charmed']` не зупиняє перехід боку |
| grantCast без рівня слота | `spells/model/schema.ts:298-326`: `InlineCastSchema` без `upcastDice`, `GrantCastSchema` без рівня | **підтверджено** |
| `randomOf` раз на каст | `registry/effects/index.ts:650-690`: один `pickRandom`, один `applyEffect` з усіма `targetIds` | **підтверджено** — RANDOM-PER-TARGET потрібен |
| `spellImmunity` без фільтра = усе | `battle/spell/spell-immunity.ts:27` | **підтверджено** |
| `rollModifier floor` лише для damage | `systems/d20/rules/ability-effects.ts:56` | **підтверджено** |
| `targetCreatureType` лише eventTarget | `registry/conditions.ts:413` | **підтверджено** (рядок без росту: `subjects(c.who ?? 'eventTarget', ctx)`) |
| `isRevealed` глобальний | `battle/vision/sight.ts:137` — без глядача | **підтверджено** |
| `blocksMissiles` лише WFRP | `missileBlockedBy` викликають лише `zone-missile.ts`, `battle/kit`, `systems/wfrp/.../ranged.ts` | **підтверджено** |
| **LIGHT-PASSIVE = S** | `collect-modifiers.ts` (519/519) не отримує ні мапи, ні `emitters`; `inLight` (`conditions.ts:466`) читає `ctx.map`/`ctx.emitters`, які дає лише виклик тригера | **хибна оцінка**: протягнути мапу в усі виклики `collectModifiers` — M. Заміна — §6a (тригери `turnStart`/`moved` + `inLight`, без нового коду для resistance) |
| ZONE-SIDE-SPLIT — нова умова | умова `not` (`schema/conditions.ts:159`) і `actorIsEnemy` (`:139`) уже є | **ймовірно не потрібна**: `when actorIsEnemy` / `not actorIsEnemy` у тригерах зони; новий код — лише якщо контекст тригера зони не ставить кастера актором (перевіряє T11) |
| A-TICK — новий механізм | `advance-turn.ts:204` після `saveEnds` кінця ходу шле `saveResolved` з `actorId = sourceId`; тригер `saveResolved` є | частково перевикористовується; вибрано одне поле `dot.tick` (§5.5) — точніше за тригер без прив'язки до джерела |
| WILLING-SAVE — нова можливість | `saveModeIf` + `not actorIsEnemy` | зливається з `autoFail` (§5.4) |
| GRAPPLE-ON-HIT | `systems/d20/rules/actions/grapple/actions.ts:50` `runGrapple`, `contest.ts:38` `grappleDc` | перевикористовується як d20-ефект (§6.7) |

## 4. Обмеження розміру, OpenAPI, i18n

**Бюджети (файл = рівно на бюджеті, виміряно на `6bbfd94f0`):** `abilities/schema/effects.ts` 803, `spells/model/schema.ts` 718, `abilities/registry/effects/index.ts` 784, `registry/effects/hp.ts` 664, `battle/turn/turn-start.ts` 635, `registry/conditions.ts` 588, `battle/attack/process/run.ts` 592, `registry/effects/flags.ts` 528, `engine/core/collect-modifiers.ts` 519, `move/move-mutation.ts` 532. Будь-яке нове поле в них = ріст.

**Рішення:** T1 робить чисте винесення (без зміни поведінки), щоб звільнити місце, і знижує записи `ratchets/file-size-exempt.json`:

| з | у новий файл | що |
|---|---|---|
| `schema/effects.ts` | `schema/effects-state.ts` | `DotSchema`, `HotSchema`, `CleanseSchema`, `HealSchema`, `EndEffectSchema` (+ типи) |
| `spells/model/schema.ts` | `spells/model/schema-grants.ts` | `InlineCastSchema`, `GrantCastSchema`, `HitRiderSchema`, `GrantAbilitySchema`, `ChooseOneSchema` |
| `registry/effects/hp.ts` | `registry/effects/hp-dot.ts` | apply/describe `dot`, `hot` |
| `registry/effects/index.ts` | `registry/effects/random-of.ts` | рядок `randomOf` |
| `turn/turn-start.ts` | `turn/turn-flags.ts` | `resetTurnFlags` |

Решта файлів зі списку отримують лише однорядкові виклики; якщо задача без росту не виконується — «budget request» у звіт, бюджет не піднімається. Кирилічні коментарі при перенесенні перекладаються англійською (інакше новий файл з'явиться в `cyrillic-comments-exempt`). `pnpm cycles` після T1 — 0 нових циклів.

**OpenAPI:** `lib/server/content/__tests__/openapi.test.ts:102` — стеля 229 200 при виміряних 229,14 KB. Це не ратчет: задача, що додає поля в схеми ефектів/заклинань, піднімає стелю до виміряного + коментар із числом (прецедент 11b/11c). Очікуваний ріст 11d ≈ 3–4 KB. Нові enum-и — у наявні об'єкти, без нових `z.union` верхнього рівня.

**i18n:** кожне нове поле ефекту = рядок реєстру (`fields`, `describe`) + ключі `messages/{uk,en}/abilities*.json`/`spellEditor`/`abilityText.log.*` в обох локалях. Бюджети розміру скоупів (`lib/i18n/test/route-budgets.ts`) можуть вирости на 0,1–0,4 KB (прецедент 10d) — бюджет не піднімається, «budget request» власнику. Нові тексти `note`/`label` у даних SRD → `data/templates/srd-5.2/i18n/uk.json`, перевірка `pnpm template i18n status srd-5.2 uk`.

**Дані/знімки:** `pnpm srd:build` перебудовує всі файли пакета; зміни поза `spells.json`, `feats.json`, `i18n/uk.json` (відомий хвіст 10b — `classes.json`) відкочуються `git restore` саме цих шляхів. Знімок `scripts/srd/__tests__/__file_snapshots__/spells-derive.json` і `data-integrity*`-тести оновлюються лише в підсумкових задачах половин (T15, T23).

## 5. Спільні можливості (злиття перетинів груп)

Формат: **форма → читач → рядки**. Нові поля необов'язкові, зворотно сумісні. Ядро нейтральне; d20-специфіка — у `systems/d20`.

### 5.1 CLEANSE-FILTER (+ HEAL-UPCAST, HEAL-POOL) — 11d-1

- **Форма** (`effects-state.ts`): `cleanse.conditions?: ConditionKey[]` (≤ 6), `cleanse.spellIds?: string[]` (≤ 10, ремап слагів як у `spellImmunity`), `cleanse.exhaustion?: 1`, `cleanse.reductions?: true` (знімає `maxHpBoost` з від'ємним значенням і зниження характеристик). Без нових полів — поведінка як зараз.
- **Читач:** `applyCleanse` — предикат `matchesCleanse(effect, filter)` у новому `registry/effects/state/cleanse-filter.ts`: є `conditions` → знімаються лише ці стани (маркер стану), `spellIds` → ефекти з `abilityKey` цих заклинань. «Одне на вибір» — **без нового UI**: `chooseOne` з кількох `cleanse` (наявний діалог вибору опції).
- **HEAL-UPCAST:** `heal.upcastAmount?` (дзеркало `tempHp.upcastAmount`). **HEAL-POOL:** `heal.pool?: true` — сума ділиться між цілями рівними частками з перерозподілом надлишку понад max HP (без UI; §11 п.2).
- **Рядки:** lesser-restoration (`chooseOne` 4× cleanse), greater-restoration (`chooseOne`: exhaustion, charmed, petrified, curse `spellIds`, reductions), heal (`cleanse [blinded,deafened,poisoned]` + upcast 10), mass-heal (pool 700 + cleanse), remove-curse (`spellIds [bestow-curse, hex]`), dispel-evil-and-good (Break Enchantment — `grantCast` з `cleanse [charmed, frightened]` + `breakConcentration self`; Dismissal — `grantCast` `filter.creatureTypes`, Cha save, `leaveMap banish` + `breakConcentration self`; `disadvantageForAttackers vsCreatureTypes` замість неканонічного `conditionImmunity`), wish (Instant Health — без метрики).

### 5.2 RIDERS — RIDER-ON-HIT, RIDER-EXTRA-VS, RIDER-SAVE-ADV — 11d-1

- **Форма** (`schema-grants.ts`, `HitRiderSchema`): `onHit?: NonRandomEffect[]` (≤ 4, без рятівки); `extraVs?: { creatureTypes: string[]; dice: string }`; `save.saveModeIf?` — **та сама** схема, що в `resolution.save.saveModeIf` (перевикористання, не нова умова).
- **Читач** (`attack/process/hit-rider.ts`): `onHit` — та сама петля, що `riderSave` onFail (`:126`), до рятівки. Рівень слота каста зберігається в стані райдера (`hitRider.castLevel`) і додає `upcastDice` до сум `dot`/`dealDamage` у `onHit`/`onFail`. `extraVs` — у `riderDamage`, тип цілі через наявне порівняння типів (`attack/bonus-math.ts:170`). `saveModeIf` — режим у `savesOf().roll`.
- **Рядки:** searing-smite (`onHit [applyCondition custom searing saveEnds con, dot 1d6 linked]`), shining-smite (`onHit [advantageForAttackers, revealed, emitLight 5]`), ensnaring-strike (`save.saveModeIf targetSize ≥ large → advantage`; upcast dot), divine-smite (`extraVs [fiend, undead] 1d8`).

### 5.3 GRANT-CASTS — UPCAST-GRANT, CHOICE-GRANT — 11d-1

- **Форма:** `InlineCastSchema.upcastDice?: number` і `cantripScaling?: true`; `ChooseOneSchema.options` += `GrantCastSchema`, `max 10 → 12`.
- **Читач:** `applyGrantCasts` (`spell/cast/grant-cast.ts:72`) пише `castLevel` у `SpellGrant`; повторний каст рахує кубики тією ж формулою, що основний каст (`upcastDice × (castLevel − level)`; cantrip — тіри за рівнем персонажа). `expandChosen` розгортає вибраний `grantCast`.
- **Рядки:** conjure-fey, dragons-breath (`chooseOne` 5× grantCast за типом), flame-blade (+ `emitLight 10/10`), produce-flame (баг: прибрати шкоду з BA-каста, `targeting self`, тіри), resistance (`chooseOne` 11× `damageReduction {damageTypes:[t]}` — не grantCast, лише ліміт 12).

### 5.4 SAVE-EXT — модифікатори рятівок (A-FIXDC + C SAVE-VS-CONDITION + CURE-SAVE + autoFail/WILLING) — 11d-1

- **Форма:** `resolution.save.dc?: 1..30` (фіксований DC замість DC кастера); `saveModeIf[].mode` += `'autoFail'`; `saveAdvantage.vsConditions?: ConditionKey[]` (`kinds.ts`); `applyCondition.cureSave?: AbilityKey` (зняття цього стану через `cleanse`/`endEffect` вимагає рятівки носія проти DC джерела).
- **Читач:** `outcome-save.ts` (DC, autoFail = провал без кидка), `systems/d20/rules/saves/roll-save.ts:51` (стан, що накладається, передається поряд із `vsTags`), `cleanse-filter.ts` (cureSave).
- **Willing:** `saveModeIf [{ if: { type:'not', condition:{ type:'actorIsEnemy' } }, mode:'autoFail' }]` — без нової умови.
- **Рядки:** contact-other-plane (self, DC 15 Int, `dealDamage 6d6` + incapacitated + грант `rest → endEffect` + `askDm`), blight (`targetCreatureType plant → autoFail`), levitate (`side all`, willing autoFail; ворог — `immobilized`, висота †), protection-from-poison (`cleanse [poisoned]` + `saveAdvantage vsConditions [poisoned]` + resistance), contagion — разом із §5.5.

### 5.5 LINK + DOT-TICK (A-LINK + C LINK-TO-CONDITION; A-TICK + C DOT-TIMING) + MAXHP-LOCK — 11d-1

- **LINK. Форма:** `linkedToCondition?: true | ConditionKey` на `grantAbility`, `flag`, `modifyStat` (дзеркало `dot.linkedToCondition`). **Читач:** `effects/linked-condition.ts` узагальнюється (`linkedConditionId(target, abilityKey, ownerId, condition?)`); ефект чіпляється, лише якщо в цілі є стан того ж каста (і того ж ключа, якщо задано), і знімається разом із ним (той самий шлях, що для `dot`). У 11d-2 (phantasmal-killer) якорем може бути й грант із `saveEnds` того ж каста.
- **DOT-TICK. Форма:** `dot.tick?: 'turnStart' | 'turnEnd' | 'failedSave'` (за замовчуванням `turnStart`). **Читач:** `turnStart` — як зараз; `turnEnd` — у кінці ходу носія; `failedSave` — у циклі `saveResults` кінця ходу (`advance-turn.ts:204`) для провалу `saveEnds` стану, до якого прив'язано dot. Перевірка: на успішній рятівці з `onSuccess:'half'` dot не накладається.
- **MAXHP-LOCK:** прапорець `maxHpLock` (схема — `effects-state.ts`), `maxHpBoost` з від'ємним значенням не діє на носія (читач у `hp.ts` — однорядковий виклик).
- **Рядки:** contagion (`chooseOne` 6× `flag saveDisadvantage <ab>` з `linkedToCondition:'poisoned'`, poisoned `cureSave con`), suggestion/mass-suggestion (`breakOnDamage` + `breakOnDamageFrom:'sourceSide'` — T3; `chooseOne` пресетів `grantAbility turnStart forcedAction halt|flee|approach`, `no_damage_dealt`, `askDm`, кожен `linkedToCondition:'charmed'`), vitriolic-sphere (`dot 5d4 tick turnEnd`, лише на провалі), weird (`dot 5d10 tick failedSave linked frightened`), aura-of-life (`anchoredZone onEnter/onTurnStart → flag resistance necrotic 1 раунд + flag maxHpLock`, `when targetHasCondition unconscious → heal 1 revive`).

### 5.6 ZONES-1 — ZONE-MOVE-FREE, side split, CT-WHO — 11d-1

- **ZONE-MOVE-FREE:** `zone.move.by` += `'free'` — без витрат дії, раз на власний хід кастера (лічильник `movedRound` у зоні). Мутація `zone-move` і `moveZone` уже вміють рух; додається лише гілка вартості. Це ж поле перевикористовує ZONE-DRIFT-CHOICE (11d-2).
- **Side split:** `when actorIsEnemy → dealDamage`, `when not actorIsEnemy → heal` у тригерах зони. Якщо контекст тригера зони не має кастера як актора — мінімальна правка контексту в `zone-fire.ts` (не нова умова).
- **CT-WHO:** `targetCreatureType.who?: ConditionSubject` (як у `targetSize`). Читач — один рядок у `conditions.ts:413`.
- **Рядки:** conjure-animals (`targeting.zone` коло 15, `onEnter`+`onTurnEnd` Dex 3d10 side enemies, `move {30, by:'free'}`; `flag saveAdvantage strength` на кастера), conjure-celestial (циліндр 10, `light: bright`, `onEnter`/`onTurnEnd` із side split, `move {30, free}`), holy-aura (грант `hit role target attackKind melee` + `targetCreatureType who:'eventActor' [fiend, undead]` → Con save → blinded).

### 5.7 ATTACK/CAST — NO-OA, SPELL-FAIL, EXTRA-DMG-TYPE — 11d-1

- **NO-OA:** маркер `no_opportunity_attacks` (`EffectMarker`), читає пропозиція OA (`battle/reaction/offers.ts`). shocking-grasp — новий ключ у `spells.ts`.
- **SPELL-FAIL:** прапорець `spellFailure { percent: 1..100; somaticOnly?: true }`; перевірка на старті каста (заклинання з компонентом S), провал витрачає дію й слот, лог. slow — разом із CLS-FIX.
- **EXTRA-DMG-TYPE:** `weaponOverride.extraDamageType?` — тип додаткових кубиків тірів окремо від основного. true-strike: `chooseOne` 2× `weaponOverride` (radiant / звичайний), тіри +Nd6 radiant.

### 5.8 MISC — SPELL-LEVEL-FILTER, RANDOM-PER-TARGET, REST-GRANT — 11d-1

- **SPELL-LEVEL-FILTER:** `spellImmunity.maxLevel?: 0..9` + `upcastLevel?: true` (+1 рівень за рівень понад базовий); `participantImmuneToSpell(…, level)`. globe-of-invulnerability (`maxLevel 5`, цілі в 10 фт фіксуються на касті); antimagic-field — лише разом із SUPPRESS-BAKED (хвіст).
- **RANDOM-PER-TARGET:** `randomOf.perTarget?: true` — окремий кидок і `applyEffect` на кожну ціль (`random-of.ts` з T1). prismatic-spray: `randomOf perTarget` 7 опцій (5× `dealDamage 12d6 <type>`, restrained + `saveEnds tally 3/3 → petrified`, blinded + `saveEnds wis`); «два промені» (8) → перекид серед 1–7 (наближення, §11 п.5).
- **REST-GRANT:** utility-ефект `restBenefit: 'short'` — позабойовий каст запускає наявну операцію короткого відпочинку для цілей-героїв (перезарядка `rest: short`), без витрати Hit Dice; ліміт «раз до long rest» — `sheetEffect` 24 год на цілі. prayer-of-healing (баг: прибрати `addAbilityMod`). Якщо операція відпочинку не викликається з utility-каста без нового маршруту — DONE_WITH_CONCERNS, рядок лишається P (−1 FULL).

### 5.9 Інструмент і баги рушія — 11d-1

- **CLS-FIX** (`scripts/content/lib/load.ts`): у гілці `grantAbility` збирати також `e.modifiers` (як ефекти `modifyStat`) і непорожні `markers` (як `kind:'marker'`). Регресія: решта рядків SRD/Grim/HOMM не змінює клас.
- **TURNSTART-SKIP** (`turn/turn-flags.ts` після T1): маркери читаються з `original` **і** з ефектів, доданих за цей старт ходу (id немає в `original`). Тест: stinking-cloud, провал на старті ходу → `hasUsedAction`, `hasUsedBonusAction` цього ходу; наступний хід поза хмарою — вільний.
- **A-CHARM-IMM** (`control.ts`): `immuneTo(…,'charm') || immuneTo(…,'charmed')`. Захищає й mind-blank.

## 6. Можливості 11d-2

| id | Форма і де | Читач | Рядки |
|---|---|---|---|
| A-SIGHT | `applyCondition.saveEnds.when?: 'noSightOfSource'`; `CONDITION_ENDS_ON` += `'outOfSight'` + `endsMinFeet?` (`kinds.ts`) | `systems/d20/rules/saves/save-ends.ts` — рятівка кінця ходу лише без LOS до джерела (`seesFrightSource`, `grid/path.ts`); `outOfSight` — кінець, якщо ≥ minFeet і не бачить | fear (+ грант `forcedAction flee` з LINK frightened), eyebite (Asleep `allyHelp`, 3× `grantCast` перенаведення з `immunityAfterSave`, Panicked — flee LINK) |
| A-ACTSAVE | `saveEnds.by?: 'action'` | без авто-рятівки; дія «повторити рятівку» за зразком escape-флоу (`grapple/escape.ts`, наявна кнопка Escape) | irresistible-dance |
| A-ONSUCCESS | `resolution.save.onSuccessEffects?: NonRandomEffect[]` (≤ 3) | `outcome-save.ts` — застосувати тим, хто встояв | irresistible-dance (успіх: `modifyStat speed −100%` 1 раунд) |
| A-REVEAL | `flag revealed.to?: 'grantSource'` | `isRevealed(participants, p, viewer?)` — з `to` діє лише для глядача-джерела; виклики, де глядач відомий, передають його | mind-spike |
| A-MASK | `flag creatureTypeAs { type }` | `target-filter.ts:57` і `targetCreatureType` (той самий рядок, що CT-WHO) читають перший `creatureTypeAs` | arcanists-magic-aura (`chooseOne` [Mask → flag, False Aura → note]) |
| A-FLOOR | d20 `rollModifier floor` для `roll:'check'` + `checkAbility?` | `ability-effects.ts:56` дозволяє; `dice/roll-mods.ts` застосовує до перевірки | glibness (N → F) |
| A-NOREST | прапорець `noRestBenefit` (знімається наступним відпочинком) | наявний тригер `rest` (`triggers.ts:89`); відпочинок носія не відновлює HP/ресурси, прапорець зникає | dream (targeting enemy «unlimited», save + 3d6) |
| PK-LINK | LINK з якорем-грантом (`saveEnds` того ж каста) | розширення `linkedConditionId` з T10 | phantasmal-killer (грант `flag disadvantage + checkDisadvantage all, saveEnds wis` + `dot 4d10 tick failedSave`) |
| A-INDIFF + A-OPT-SUPPRESS | стан-маркер `indifferent` (як `charmed`, але scope = бік джерела; кінець від шкоди собі або видимої шкоди союзнику); `SuppressConditionsSchema` в опціях `chooseOne` | `attack/assert-allowed.ts:29`, `spell/targeting/resolve.ts:274` — та сама гілка, що `charmed`, з перевіркою боку | calm-emotions |
| FALL-1 | `dealDamage.fall?: true`; прапорець `noFallDamage` | `deal-damage` пропускає `fall` для носія | feather-fall (реакція, до 5 союзників, 10 раундів), reverse-gravity (+ тег `fall`, без метрики) |
| GRANT-MOVE-COST | `GRANT_CAST_COSTS` += `'movement'` + `moveFeet`; раз на хід | `grant-cast` списує рух замість дії | tree-stride |
| SUMMON-COUNT | `summonInline.count` → `number \| { ability: AbilityKey }` (модифікатор характеристики кастера), стеля 10 | `inline-summon.ts` | animate-objects (+ стати Animated Object 5.2) |
| ZONE-NOTELEPORT | `zone.blocksTeleport { dir: 'in'\|'out'\|'both'; save?: AbilityKey }` | `teleportSelf`, `push teleport`, `leaveMap` перевіряють клітинки за зразком `barrierBlocks` (`zone-barrier.ts:216`) | forbiddance, private-sanctum (+ hallow, forcecage, magic-circle — лишаються P) |
| ZONE-SPELLBLOCK | `zone.blocksSpells { maxLevel? }` | узагальнений `missileBlockedBy` → `lineBlockedByZones(kind)` у `spell/targeting` | tiny-hut |
| D20-MISSILE | — | d20 дальня атака зброєю (`ammunition`/`thrown`) кличе `missileBlockedBy` (як WFRP `ranged.ts:314`) | wind-wall (+ storm — без метрики) |
| ZONE-DISPERSE | мап-ефект `disperseZones { tag: 'gas' }` (дозволений у `chooseOne`, як `setWeather`); `zone.gas?: true` | знімає клітинки зон-газів у шаблоні | create-or-destroy-water (+ fog-cloud, stinking-cloud, cloudkill — тег `gas`) |
| ZONE-BURN | `zone.burnsOn?: ['fire']` | шкода вогнем шаблоном по клітинках зони знімає їх + 2d4 вогню тим, хто там | web |
| ZONE-DRIFT-CHOICE | `move.by:'drift'` + `steer?: true` | кастер раз за хід безкоштовно (гілка `free` з T11) задає напрям; `zone-schedule.ts:227` бере збережений напрям | incendiary-cloud |
| **ILL-1** (M) | `zone.illusion?: { study: 'investigation' }`, `zone.seenThroughBy?: string[]`, `revealOnTrigger?: true` | (1) d20-дія **Study** (`systems/d20/rules/actions/{keys,registry,run/handlers}.ts`, `rollCheck` проти DC заклинання); (2) успіх → глядач у `seenThroughBy`; (3) зір (`vision/shadowcast.ts`, `tiles/derive.ts`) ігнорує `blocksSight`/`obscured` ілюзорної зони для цих глядачів і для truesight; туман бою — для сторони, чий учасник бачить наскрізь; (4) вхід у зону = фізичний контакт → автододавання; (5) `revealOnTrigger` для прихованої зони; (6) Study по ефекту на собі (phantasmal-force) знімає ефект | minor-illusion, silent-image, major-image, programmed-illusion, phantasmal-force (+ `dot.tick: 'sourceTurnStart'`) |

UI 11d-2: дія Study у панелі дій d20 (наявні кнопки дій, i18n `battle.actions.study`), повтор рятівки дією (A-ACTSAVE) — за зразком Escape. Обидві — запис у `lib/onboarding/whats-new.ts` + `whatsNew.<id>` в обох локалях.

## 6a. Риси (11d-1)

- **boon-of-the-night-spirit.** COND-ENDS-OWN-ACTION: `CONDITION_ENDS_ON` += `'ownAction'` — стан знімається, коли носій витрачає дію, бонусну дію або реакцію (одна точка, де ставляться `actionFlags.hasUsed*`). Здібності: (1) `bonusAction` + `inLight self any[dim, dark]` → `applyCondition invisible endsOn ['ownAction']`; (2) **LIGHT-TOGGLE (дані):** тригери `turnStart` і `moved` + `inLight dim|dark` → 11× `flag resistance <type> 50` з тривалістю до кінця бою під одним ключем; (3) ті самі тригери + `inLight bright` → `endEffect` цього ключа. Нового коду для resistance немає (§3, §11 п.1).
- **grappler.** HAS-COND-BY-SELF: `targetHasCondition.bySelf?: true` — стан накладено носієм (`source.participantId`), рядок читача в `conditions.ts`. GRAPPLE-ON-HIT: d20-ефект `d20Grapple` (`D20_EFFECT_SCHEMAS`) кличе `runGrapple` з `grappleDc`; здібність `hit` + `attackKind melee` + unarmed (умова за зброєю — перевірити наявну; інакше `weaponTag unarmed`), `limits.perTurn 1`. DRAG-FREE: d20-прапорець `dragFree` (`system-flags.ts`), `planDrag` (`actions/movement.ts:90`) не подвоює вартість. Adv по цілі — `flag advantage` + `targetHasCondition grappled bySelf`.

## 7. Дані

Джерело правок — `scripts/srd/overrides/*.ts` (ключ `srd-2024_<slug>`); `chill-touch`, `shocking-grasp`, `prismatic-wall` — нові ключі в `spells.ts`. `narrative()` (`spells-utility.ts:53`, mark+note → авто-NONE) не використовується для рядків, що мають бути FULL/PARTIAL: їх переводить на `utility(…)`.

### 7.1 D-правки 11d-1 (FULL +45, NARR +6/−2)

**A → FULL (14):** alter-self (`note` Change Appearance → у `chooseOne`), disguise-self (`utility(SELF,[sheet(1,'hour')])`), seeming (utility, `sheet(8,'hour')`, `area side all`), hallucinatory-terrain (`sheet(1,'day')` + `askDm`), mirage-arcane (`sheet(10,'day')` + `askDm`, note «DM малює рельєф редактором»), project-image (`summonInline {Projected Image, hp 1, attacks []}` + `grantCast action moveSummonFeet 60`; баг note «500 feet… can cast»), mislead (прибрати mark/note; `summonInline {Illusory Double, hp null}` + `grantCast moveSummonFeet 60`; перевірити, що об'єкт `hp:null` не блокує клітинку), nondetection (`flag spellImmunity {spellIds: DIVINATION_TARGETED}` 4800 р.), mind-blank (`conditionImmunity ['charmed','charm']` + той самий `spellImmunity`), sequester (+ `spellImmunity`, прибрати mark/note), planar-binding (enemy 60 `filter.creatureTypes [celestial, elemental, fey, fiend]`, save cha, `charm {duration 14400}`), modify-memory (+ incapacitated, `breakOnDamage` на обох, грант `spellCast role target → endEffect grant`, `saveModeIf actorIsEnemy → advantage`), enthrall (`modifyStat checkBonus {skill perception, flat −10}`, `side all`), thaumaturgy (NARR → `chooseOne` [`flag checkAdvantage intimidation` 10 р., `note`]). `DIVINATION_TARGETED` — спільна константа в `spells-utility.ts` (mind-spike, detect-thoughts, locate-creature, scrying, …).

**A → NARR:** illusory-script, sending, telepathic-bond. **A NARR → P:** speak-with-plants (коло 30 на кастері, `zone {terrain [difficult], rounds 100}`). **A N → P (D-частина):** arcanists-magic-aura (`utility` + `note`), minor-illusion (куб 5, `zone {blocksSight, label, rounds 10}`), silent-image (куб 15, range 60, `move {60, action}`, rounds 100), major-image (куб 20, range 120, move 120), programmed-illusion (`zone {hidden, onEnter note}`), dream (enemy range max, save + 3d6, note), magic-jar (self incapacitated + `grantCast Possess`), antipathysympathy (баг: frightened на якорі → `anchoredZone {60, onEnter save wis → frightened}`).

**A баги на P-рядках:** dominate ×3 — прибрати `saveEnds`, + `charm {affectsHeroes, duration}`, `saveModeIf actorIsEnemy → advantage` (→ FULL разом з A-CHARM-IMM, T2); suggestion/mass-suggestion — `breakOnDamage` + `breakOnDamageFrom:'sourceSide'`; phantasmal-force — одна ціль enemy 60, без шкоди на касті; irresistible-dance — + `modifyStat speed −100%`, `flag disadvantage`, `saveDisadvantage dex`, `advantageForAttackers` (сейв дією — 11d-2); calm-emotions — `suppressConditions` лишається поза вибором до 11d-2; поза групою hypnotic-pattern — `endsOn ['allyHelp']`.

**B → FULL (21):** alarm (`zone.side enemies`), animate-dead (апкаст +2/рівень), astral-projection, demiplane, plane-shift, gate (+`askDm`) — лише вердикт †; continual-flame, light, mage-hand, floating-disk — вердикт; creation, fabricate, magnificent-mansion, rope-trick, secret-chest — `narrative()` → `utility()`; guards-and-wards (`utility(SELF,[sheet(24,'hour'), askDm()])`); dancing-lights (коло 10 `light dim`, `move {60, bonusAction}`, range 120); divine-word (`area enemy 20, range 30`; `when targetCreatureType [C/E/F/F] → leaveMap banish 14400`); jump (прибрати note 2014); move-earth (`utility(…,[askDm()])`, без миттєвих клітинок); reverse-gravity (`inputDice` стеля, `immobilized` замість restrained, грант `effectExpired → dealDamage` падіння).

**B → NARR:** create-food-and-water, elementalism, mending (`utility()` + вердикт NARRATIVE). **B N → P:** arcane-lock, knock, contingency, passwall, stone-shape (`utility()` + `sheet`/`askDm`), create-or-destroy-water (`utility()`), feather-fall (`utility()`, mark 1 хв), forbiddance (куб 200, 14400 р., `onEnter`+`onTurnEnd who {tags: 6 типів}` 5d10), prismatic-wall (новий override: лінія 90 / кільце, `blocksSight`, `side enemies`, `onEnter` Dex half 12d6 fire — один шар). **B баги на P-рядках:** wind-wall (прибрати difficult і `blocksFire`; лінія `blocksMissiles {groups [ammunition, thrown]}`), tsunami (`saveHalf`), animate-objects (стати 5.2).

**C → FULL (10):** bless (лише вердикт), blink (`grantAbility self turnEnd chance 50 → leaveMap ethereal 1`), chill-touch (новий ключ: `flag noHealing` 1 раунд), finger-of-death (`when all[targetDead, humanoid] → summon zombie at target`; перевірити, що `when` бачить смерть у тому ж касті), goodberry (`area ally ≤10` + `grantCast eventTarget uses 1 heal 1`), phantom-steed, planar-ally (+`askDm`), reincarnate (+`askDm`) — `utility`; resilient-sphere (`speed −50%`, `resistance all 100`, `spellImmunity`, `no_hostile_spells`, `filter.sizes.max large`), shillelagh (`chooseOne` [weaponOverride force, без типу]).

**C баги на рядках, що лишаються P:** conjure-minor-elementals (2014 → 2024: `anchoredZone 15 enemies onEnter/onTurnStart → mark cme` + `damageBonus +2d8 perMark cme`), wish (прибрати `restoreSpellSlot 3` і `grantAction`), sanctuary (третій грант `damageTaken role source → endEffect`), enlargereduce (`chooseOne` [enlarge, reduce: `roll −1d4`, `saveDisadvantage str`, `checkDisadvantage athletics`]).

### 7.2 S-рядки 11d-1 (FULL +38)

C (28): lesser/greater-restoration, heal, mass-heal, remove-curse, dispel-evil-and-good (§5.1); searing/shining-smite, ensnaring-strike, divine-smite (§5.2); conjure-fey, dragons-breath, flame-blade, produce-flame, resistance (§5.3); protection-from-poison (§5.4); contagion, vitriolic-sphere, aura-of-life (§5.5); conjure-animals, conjure-celestial, holy-aura (§5.6); shocking-grasp, slow, true-strike (§5.7); globe-of-invulnerability, prismatic-spray, prayer-of-healing (§5.8).
Злиття з A/B (10): stinking-cloud (TURNSTART-SKIP), dominate-beast/person/monster (A-CHARM-IMM), suggestion, mass-suggestion (LINK), weird (DOT-TICK), contact-other-plane, blight, levitate (SAVE-EXT).

### 7.3 11d-2 (FULL +24)

fear, eyebite, irresistible-dance, phantasmal-killer, mind-spike, arcanists-magic-aura, glibness (N→F), dream, calm-emotions (9); forbiddance, private-sanctum, tiny-hut, wind-wall, create-or-destroy-water, web, incendiary-cloud, feather-fall, tree-stride, animate-objects (10); minor-illusion, silent-image, major-image, programmed-illusion, phantasmal-force (5).

### 7.4 Вердикти й ключі

Вердикти правляться в останній задачі кожної половини: FULL-рядки — `{verdict:'FULL', keys:[]}`; NARR — `NARRATIVE`; PARTIAL-рядки, що лишаються, отримують чесні ключі хвостів (`CAST_VARIANT`, `DOOR_OPS`, `TERRAIN_CARVE`, `TRAP_ARM`, `MULTI_AREA`, `DISARM`, `STORED_SPELL`, `PRISM_LAYERS`, `POSSESSION`, `MOUNT`, `SUMMON_COPY`, `DECOYS`, `EXTRA_TURNS`, `ANCHORED_TERRAIN`, `ZONE_ROTATE`, `ZONE_CARRY`, `ZONE_PICK`, …). Застарілі ключі (bless, slow `SAVE_MOD_BY_CREATURE_TYPE`, plane-shift `PLANE_SHIFT_BANISH`) прибираються.

## 8. Тести (рівні)

- Схеми: `lib/utils/spells/model/__tests__/`, `lib/utils/abilities/schema/__tests__/` — нові поля приймаються, межі відхиляються.
- Рушій: юніт-тести поряд із читачем (`__tests__` сусідньої теки) — по одному на поведінку з §5–6.
- Дані: `scripts/srd/__tests__/spell-overrides*.test.ts` — рядок має очікувані ефекти; у підсумковій задачі половини — `data-integrity*`, знімок `spells-derive.json`, `pnpm content:coverage`.
- Системний контракт: `lib/__tests__/system-contract.test.ts`, `lib/__tests__/d6pool-battle.test.ts` — при зміні ядрових схем (у підсумковій задачі; повний `test:run` — контролер).

## 9. Поза межею (хвости)

M/L з перерахунку: CAST-VARIANT (control-water, forcecage, glyph, hallow, magic-circle, symbol, wall-of-ice), DOOR-1 (arcane-lock, knock, stone-shape), TERRAIN-CARVE (passwall, stone-shape, disintegrate), TRAP-ARM, MULTI-AREA (fire-storm, meteor-swarm), DISARM-1 (heat-metal, telekinesis), STORED-SPELL, PRISM, POSSESS (magic-jar), MOUNT (find-steed), SUMMON-COPY (simulacrum), DECOYS (mirror-image), EXTRA-TURNS (time-stop), ATTACK-GATE-SAVE (sanctuary), ORB-LEAP, DELAYED-BEAD, DISPEL-BY-LEVEL, SIZE-CHANGE, CAST-VIA-COMPANION, SUPPRESS-BAKED (antimagic-field), WISH-PACK, A-DIR (compulsion), A-REACTMOVE (dissonant-whispers), A-AURA (antipathysympathy), A-MANUAL (geas), BARRIER-ANCHOR (antilife-shell), ZONE-ROTATE (gust), ZONE-CARRY (tsunami), ZONE-PICK (storm), UPCAST-SUMMON-CHOICE (create-undead), SUMMON-PICK-CR (true-polymorph), anchored terrain + DAMAGE-BONUS-TYPE (conjure-minor-elementals), POCKET-1, ABILITY-TELEPORT (boon-of-dimensional-travel), LIGHT-PASSIVE як справжній пасив.

**S без метрики — теж у хвости:** ZONE-PHASE (storm), ZONE-DECAY (tsunami), SEGMENT-REMNANT (wall-of-ice) — їхні рядки все одно чекають M-партнера. Узгодження прецедентів tongues/commune ↔ message/speak-with-* — окремо.

## 10. Корекції відносно README і груп

1. **guards-and-wards → FULL уже в D** (рішення власника §6.1), README цей рядок не врахував: D-сценарій 219, не 218; після 11d-2 — 281, не 280.
2. **Злиття переносить A/B-рядки в 11d-1:** dominate ×3 (A-CHARM-IMM — це баг рушія), suggestion ×2 (LINK будується для contagion), weird (DOT-TICK будується для vitriolic), contact-other-plane, blight, levitate (SAVE-EXT). Тому 11d-1 = 257, а не ≈ 246; 11d-2 = +24, а не ≈ +34.
3. **LIGHT-PASSIVE** — не S (§3); night-spirit робиться даними на тригерах `turnStart`/`moved` + COND-ENDS-OWN-ACTION.
4. **ZONE-SIDE-SPLIT і WILLING-SAVE** зводяться до наявних умов `actorIsEnemy`/`not`.
5. **«Одне на вибір» у CLEANSE-FILTER** — через `chooseOne`, без нового діалогу.
6. **Файли на бюджеті** (§4): перерахунок пропонував дописувати в `effects.ts`, `schema.ts`, `hp.ts`, `index.ts`, `turn-start.ts` — усі рівно на бюджеті; звідси підготовча задача T1.
7. **phantasmal-killer** лишається в 11d-2: потрібен якір LINK на грант із `saveEnds` (PK-LINK), а не на стан.

## 11. Питання власнику (варіант за замовчуванням)

1. **night-spirit, Resistance:** стан світла перевіряється на старті ходу й після кожного свого переміщення (зміна світла посеред чужого ходу підхоплюється на наступному). Вважати FULL? **Так.** Справжній пасив зі світлом (M) — у хвости.
2. **mass-heal:** 700 HP ділиться рівними частками з перерозподілом надлишку понад max HP, без ручного розподілу. **Так.**
3. **prayer-of-healing:** «переваги короткого відпочинку» = перезарядка `rest: short`-ресурсів без витрати Hit Dice. **Так**; якщо виклик відпочинку з utility-каста потребує нового маршруту — рядок лишається P.
4. **Злиття переносить 10 A/B-рядків у 11d-1** (§10.2). **Так.**
5. **prismatic-spray, промінь 8 («два промені»)** — перекид d8 серед 1–7 один раз (наближення). **Так.**
6. **ZONE-PHASE, ZONE-DECAY, SEGMENT-REMNANT** — у хвости разом із M-партнерами (без метрики). **Так.**

## 12. Межі системи, ратчети, ризики

- Ядро не називає систем; d20-речі — `systems/d20` (Study, `d20Grapple`, `dragFree`, floor для `check`, рятівки кінця ходу). Ратчети `system-imports`, `system-literals`, `i18n-exempt`, `cyrillic-comments`, `file-size`, `ui-scale` лише зменшуються.
- **Міграцій БД немає**, нових HTTP-маршрутів немає (Study і повтор рятівки — через наявні `ability-action`/`core-action` мутації з Zod + `runBattleMutation` + дельти).
- **Ризики:**
  - TURNSTART-SKIP змінює поведінку **кожної** зони з маркерами на старті ходу — це виправлення; регресійний тест на зону без маркерів.
  - CLS-FIX може змінити клас інших рядків (Grim/HOMM) — задача порівнює `--json` до/після для всіх шаблонів.
  - LINK/DOT-TICK чіпають тики DoT усіх систем — тест: `dot` без `tick` поводиться як раніше (d20 і d6pool).
  - A-CHARM-IMM: монстри з імунітетом до charmed перестають переходити на бік від `charm` (HOMM puppet-master, Grim gentle-beast) — це канон; перевірити тести шаблонів.
  - ILL-1 (M): поглядові зміни зору найризикованіші; зір для глядачів без `seenThroughBy` — байт-у-байт як раніше.
  - OpenAPI-стеля і i18n-бюджети — §4.
