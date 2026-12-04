# Покриття здібностей 10d — системи й риси — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`. Агенти: лише точкові тести (`pnpm test:run <file>` / `pnpm test:related <files>`) і `pnpm exec eslint --fix <touched>`, без `git stash/reset/checkout/clean`, без повного `test:run`, без рев'ю після кожної задачі. Коміт наприкінці кожної задачі. Робота лише в `../dnd-tracker-p10d` (гілка `feat/ability-coverage-p10d`).

**Goal:** риси й таланти, що лишилися PARTIAL/NONE після 10a–10c, отримують механіку: тригер відпочинку (Inspiring Leader), обмін ініціативою (Alert), ігнорування опору (Irresistible Offense), змінна, прив'язана до вибору на аркуші (Magic Initiate, Inspiring Leader, Irresistible Offense), відновлення слота саме того рівня, що його витрачено (Spell Recall). Grim: таланти-брами відкривають списки заклинань, економічні таланти змінюють downtime.

**Architecture:** без міграції. Усе живе в наявних JSON-колонках (`abilities`, `feats.choices`, `characters.resources`, `characters.characteristics`, `spells.lists`). Ядро отримує тригер `rest`, прапор `ignoreResistance`, поля `restoreSpellSlot.level/maxSlotLevel` і прив'язку вибору (`bindsAbility`). Обмін ініціативою — системний бойовий маршрут d20 з прапором d20. Grim — два системні ефекти WFRP (`wfrpSpellList`, `wfrpDowntimeMod`), споживачі в `systems/wfrp` (завантажувач `learnedSpells` і `EndeavourCtx`). Ядро не називає систем.

**Spec:** `docs/archive/superpowers/specs/2026-12-04-ability-coverage-p10-utility.md` (розділ 10d). Зразок формату — `docs/archive/superpowers/plans/2026-12-04-ability-coverage-p10c-map.md`.

## Рішення (конкретизація напряму 10d)

| Питання | Рішення | Чому |
|---|---|---|
| Міграція | не потрібна | усі нові дані — поля наявних JSON-колонок |
| Тригер `rest` | `{ event: 'rest', kind: 'short' \| 'long' \| 'any' }`, група `boundaries`. Стріляє в `restParty` для дій `short`/`long` (не для `close`/`session`). `applyWorldRest` іде через `restParty`, тож друга точка не потрібна | одна точка запису відпочинку |
| Як виконується `rest` | не `runAbilities`, а чистий планувальник `restAbilityOutcome` за прецедентом `arcaneRecoveryOffer`: читає `p.battleData.resolvedAbilities` зібраного учасника, суми через `resolveFlat`/наявний резолвер кількостей і пише `CharacterResources` у тій самій транзакції | поза боєм немає сцени. Наслідки треба писати в ресурси, а не в учасника. Так ми уникаємо зворотного мапінгу учасник → ресурси |
| Ефекти й цілі `rest` | лише `tempHp`, `heal`, `restoreSpellSlot` (найнижчий витрачений); цілі `self` або `allAllies` (= загін, що відпочиває, разом із власником; обрізання за `maxTargets` у порядку: власник, далі за порядком `characterIds`). Refine у схемі здібності відхиляє інше | Inspiring Leader (2024) — тимчасові HP після короткого чи довгого відпочинку. Вибір «до шести» без UI вибору — хвіст |
| Учасники для `rest` | `buildCharacterParticipant` для кожного героя, що відпочиває, до транзакції (лише для `short`/`long`) | формули (`hero_level`, `chosen_mod`) потребують учасника. Відпочинок рідкісний, тож вартість прийнятна |
| `ignoreResistance` | ядровий прапор `{ flag: 'ignoreResistance', damageTypes?: string[] }`. `applyResistance`/`getCombinedResistancePercent` отримують `attacker?: BattleParticipant` у `ResistanceOptions`. Якщо в атакувальника є прапор зі збігом типу (`matchesDamageType`), відкидаються збіги `0 < percent < 100`. Імунітет (≥100), вразливість (<0) і `damageReduction` лишаються | RAW «ignores Resistance». Опір — ядровий конвеєр (`flag: 'resistance'`), тож прапор теж ядровий |
| Де передається `attacker` | зброя (`compute.ts`, `damage.ts` additional, `miss.ts`, `hit-rider.ts`, d20 `mastery.ts`), заклинання (`spell/cast/deal-damage.ts`), ability `dealDamage` (`registry/effects/hp.ts`), `resisted-ability-damage.ts`, прев'ю (`damage/breakdown-helpers.ts`) | «damage you deal». Thorns, hazard, DoT на початку ходу, pending-hits — хвіст |
| Spell Recall | `restoreSpellSlot` += `level?: 'cast'`, `maxSlotLevel?: 1..9`. Подія `spellCast` отримує `slotLevel?` (рівень справді витраченого слота). `level: 'cast'` відновлює саме його, і лише якщо `slotLevel ≤ maxSlotLevel`. Без `slotLevel` (грант, кантрип) нічого не відбувається. Дані: `chance: 25`, `level: 'cast'`, `maxSlotLevel: 4`, фільтр `spellLevels` прибрати | RAW: d4 = рівень слота 1–4 → 25 % для кожного рівня 1–4, а слот не витрачається |
| Змінна вибору | у `Choice` нове поле `bindsAbility?: true` (лише `abilityScore` або `option` з id-ключами характеристик; не більше одного на власника). У формулах здібностей того ж власника (риса, раса, передісторія, клас) `chosen_mod`/`chosen_score` підставляються під час збирання (`choiceSelections`, за прецедентом `class_level`/`withClassLevel`) у `<abbr>_mod`/`<abbr>_score`, де `abbr = key.slice(0,3)`. Якщо вибору ще немає → `max(...)` за `choice.abilities`. Якщо прив'язаного вибору немає взагалі → змінна d20 з фолбеком 0 | формули читають лише учасника, джерела вони не знають. Підстановка під час збирання — наявний патерн |
| Здібність заклинань Magic Initiate | вибір `spellcasting-ability` (`kind: 'option'`, опції `intelligence`/`wisdom`/`charisma`, `bindsAbility`). Spell-вибори з `castWithBound?: true` пишуть `ChoiceSelections.spellAbility[spellId]`. Учасник отримує `spellcasting.abilityBySpell?`. Каст бере `abilityBySpell[spell.id] ?? grant?.dcAbility` для DC (`spellSaveDc` уже приймає ability) і для атаки (`spellAttackBonus(caster, rules, weapon, ability)` → `magic.spellAttackBonus?(caster, weapon, ability)` у d20) | RAW: здібність обирається для заклинань риси незалежно від шляху касту (слот, грант чи кантрип) |
| d20-змінні | `str_score…cha_score`, `chosen_mod`/`chosen_score` (фолбек 0) у `D20_ABILITY_VARIABLES` | Overwhelming Strike = значення характеристики, а не модифікатор |
| Alert, обмін ініціативою | прапор d20 `initiativeSwap` + системний бойовий маршрут d20 `initiative-swap` (`systems/d20/server/battle/`), тіло `{ actorId, allyId }`. Умови: раунд 1; актор має прапор (`collectModifiers`); союзник тієї ж сторони, не той самий, обидва без стану `incapacitated` (через наявні маркери стану d20). Обидва ще не ходили: індекс > `turnIndex`, а поточний учасник — лише якщо не витратив дію, бонусну дію й рух. Один обмін за бій на власника (поле бази d20 у `battleData.system`). Обмін = значення ініціативи + позиції (`reorderParticipants` + `enterChangedTurn`, як у `initiative-reorder`) | ядро не знає Alert. Наявний DM-реордер дає готову механіку зміни черги |
| Згода союзника | «willing» вважається даною, обмін пишеться в журнал бою | прецедент 10c (подорож чужих героїв). Питання власнику нижче |
| UI обміну | панель `heroPanels` d20 (поруч із `SpellSlotsPanel`): видима в раунді 1, якщо герой має прапор і обмін ще дозволений; select союзника + кнопка | наявний слот системного UI, ядро без змін |
| Grim, брами | системний ефект `wfrpSpellList { spellLists: string[] (1..4) }`, static. Завантажувач `learnedSpells` WFRP додає до `knownSpells` id усіх заклинань кампанії, чий `lists` перетинається зі `spellLists` талантів героя (`advancement.talentsOf` → `talentGroups` + `loadFeatsById`) | лист і каст поза боєм читають `participant.spellcasting.knownSpells` — одне джерело. У WFRP немає вивчення заклинань за XP: «Lore Casting: cast spells from the School» = доступ до всього списку |
| Локалізація списків | поле зветься `spellLists`. `localize-template-bundle` перекладає ключ `spellLists` під `effects` тією самою мапою `maps.classes`, що й `spells.lists` | в uk-кампаніях списки перекладено («Школа Жару»). Правило спирається на ім'я поля, а не на систему |
| Списки в контексті бою | `CampaignSpellContext.spells[]` += `lists?: unknown` (select у `start-build-context.ts`). Без контексту — запит `prisma.spell.findMany({ where: { campaignId }, select: { id, lists } })`, лише коли в героя є `wfrpSpellList` | без зайвого egress для героїв без брам |
| Grim, економіка | системний ефект `wfrpDowntimeMod { endeavour: 'earn'\|'train'\|'tend'\|'any', skill?: SkillKey, sl?: -3..3≠0, unitsSl?: true, coins?: 1..20, altSkills?: SkillKey[] (1..4) }`. Refine: хоча б одне з `sl/unitsSl/coins/altSkills`; `coins`/`altSkills` лише для `earn` | один ефект на всі механічні ECON-таланти, `{ endeavour, amount }` зі спеки розгорнуто в конкретні поля |
| Як downtime читає таланти | сервер (`periodHeroes`) кладе в `PeriodHero.talentAbilities` пасивні здібності з `talentGroups` (повтор за рангом). Чиста `downtimeModsOf(abilities, endeavour, skillRef)` у `systems/wfrp/rules/downtime/mods.ts` збирає `wfrpDowntimeMod` і наявні `wfrpTestMod` зі збігом за `testKeyMatches`. Результат іде в `EndeavourCtx.mods` і `validateEndeavour` | прецедент читання поза боєм — `arcaneRecoveryOffer`. `wfrpTestMod` уже виражає «Advantage on Trade», тож Gifted Craftsman працює і в downtime, і на аркуші |
| Імена ефектів | `wfrpSpellList`/`wfrpDowntimeMod` замість `grantSpellList`/`downtimeMod` зі спеки | конвенція `wfrp*` для системних ефектів (`ability-effects.ts`) |
| Хвіст 10a «мискаст поза боєм не логується» | `log.data.test.miscast?: true`, коли `cast.miscast !== null`. `describe-log` показує позначку | нейтральний прапор у журналі. Таблиця мискасту поза боєм так і не застосовується (поза обсягом спеки) |

**Не входить (descope):** `unlockSchool` HOMM — спека робить його лише під рядок, якому він потрібен. Zehir (`personal-zehir`, PARTIAL без ключа) — кандидат, але його немає в переліку 10d (питання власнику). Вибір конкретних цілей Inspiring Leader («до шести») і конкретних заклинань для Minor Gift / Wild Spark (потрібен UI вибору в талантах; лишаються NONE з ключем `GATE_PICK`). `ignoreResistance` для thorns/hazard/DoT. Кухарство, рибалка й статус (Line and Net, Game Finder, Gentle Birth …) — NARRATIVE.

## Що перевикористовується (пошук «reuse before writing»)

| Потреба | Наявне |
|---|---|
| Відпочинок | `restParty` (`lib/server/characters/core/rest-handler.ts`), `applyRest`, `lockCharacters`, `writeCharacterLog`, `applyWorldRest` (делегує), `currentHp` (`lib/utils/characters/resources/hp`), `describe-log.ts` |
| Ефекти поза боєм з учасника | `arcaneRecoveryOffer` (`resources/arcane-recovery.ts`) як зразок, `buildCharacterParticipant`, `resolveFlat`/резолвер кількостей `engine/core/amount`, `triggerMatches` |
| Опір | `applyResistance`/`matchingResistances`/`matchesDamageType` (`lib/utils/battle/resistance/index.ts`), `collectModifiers(..., { flag })`, `withSelf` |
| Слоти | `applyRestoreSpellSlot` (`registry/effects/state/index.ts`), `slotRestoreOrder`, `EffectApplyInput.event`, `state.info` події `spellCast` (`spell/cast/init-cast.ts`, `finish.ts`) |
| Підстановка у формули | `withClassLevel`/`applyClassScale` (`lib/utils/abilities/class-columns.ts`), `choiceSelections`/`addFeat`/`take` (`lib/utils/characters/choices/selections.ts`), `abilityPicksOf`, схема `lib/schemas/choices.ts` |
| DC/атака гранту | `SpellGrantPolicy.dcAbility`, `buildCharacterSpellGrants`, `spellSaveDc(rules, caster, ability)`, `spellAttackBonus` (`spell/power.ts`), `magic.spellAttackBonus` d20 |
| Ініціатива | `reorderParticipants`, `enterChangedTurn`, `initiativeReorderMutation` (зразок), `turnStartEvents`, системні бойові маршрути (`systems/d20/server/index.ts` → `battle`), `SystemOpBody` (`systems/d20/api/battle.ts`), `heroPanels`/`HeroPanelProps`, `defineSlot` (`rule-systems.md`) |
| Grim | `LearnedSpellsLoader` + зразок `resolveLearnedSpellsAndMastery` (skilltrees), `talentGroups`, `loadFeatsById`, `readSpellLists`, `WFRP_EFFECT_SCHEMAS`/`WFRP_EFFECT_ROWS`, `wfrpTestBonus`/`testKeyMatches` (`percentile/test-bonus.ts`), `resolvePercentileTest` (`mode: 'advantage'`), `difficultyStepSl`, `resolveEndeavour`/`validateEndeavour`/`runEndeavour`, `localize-template-bundle.ts` |
| Метрика | `pnpm content:coverage --template <key>`, `verdicts.json`, `scripts/srd/overrides/feats.ts`, `data/templates/grim-d100/feats.json` (+ `i18n/uk.json`) |

## Global Constraints
- Міграцій немає. Якщо виконавець вважає, що без неї не обійтися, він зупиняється й питає контролера.
- Ядро не називає систем: прапор `initiativeSwap`, маршрут, панель і d20-змінні живуть у `systems/d20`; `wfrp*` — у `systems/wfrp`. Ядро читає лише `ruleSystemOf`/`systemServerOf`/слоти.
- Здібності: бонуси в бою — лише через `collectModifiers`/`runAbilities`; колонка `abilities` — лише через `lib/utils/abilities/read.ts`. Поза боєм (rest, downtime) читаються `resolvedAbilities` учасника або `talentGroups` (прецедент arcane recovery), а не сирий JSON.
- Бій: `initiative-swap` = Zod-схема + `<action>-mutation.ts` + чиста функція. Учасники пишуться лише через `runBattleMutation`, тож `snapshotHash` пише пайплайн. Відповідь — дельта.
- **Ліміт розміру (`ratchets/file-size-exempt.json`, лише зменшується):** `lib/utils/abilities/schema/effects.ts` (845), `registry/effects/flags.ts` (553), `registry/triggers.ts` (507), `registry/effects/hp.ts` (675), `battle/attack/process/compute.ts` (545), `attack/process/run.ts` (592), `lib/constants/api-errors.ts` (633) не ростуть. Нові схеми й рядки йдуть в окремі файли, а з файлів-лімітів переноситься стільки, щоб чисте число рядків зменшилося. Нове значення ліміту записується через `pnpm ratchet:file-size --write`. `lib/utils/characters/choices/selections.ts` має 490 рядків, тож логіка прив'язки йде в новий файл. Нові помилки d20/WFRP — у системні `*_ERRORS`, а не в `api-errors.ts`.
- `pnpm cycles`: при виносі рядків реєстрів спільні типи й хелпери переносяться в `*-kit.ts`, щоб уникнути циклу «реєстр ↔ розширення».
- `route.ts` тонкі. Помилки — `ContentError`/`BattleRuleError` з ключами в обох `messages/{uk,en}`. Кирилиця лише в `messages/uk` і даних шаблонів, коментарі англійською й мінімальні.
- Гейти 10b/10c: нові ключі на сторінках → `lib/i18n/test/route-budgets.ts`/`route-scope-allow.ts` (бюджет піднімати лише до виміру). Нові HTTP-маршрути → `lib/server/assistant/__tests__/helpers/coverage.ts` (системні бойові дії йдуть через загальний системний маршрут — перевірити, чи потрібен запис).

## Review Focus
1. Відпочинок: Inspiring Leader дає temp HP загону після `short` і `long`; temp HP не стакаються (береться max); мертві не отримують нічого; `close`/`session` не стріляють; кампанія без `persistResources` → 409, як раніше (тригер не обходить заборону).
2. `ignoreResistance` знімає лише опір 0<%<100 зазначених типів і лише для шкоди цього атакувальника. Імунітет і вразливість не змінюються. Прев'ю шкоди збігається з фактом.
3. Spell Recall відновлює саме витрачений рівень і ніколи не спрацьовує на слот 5+, на грант чи кантрип.
4. Прив'язка вибору: зміна ASI на аркуші змінює формулу (Inspiring Leader `wis` → `cha`); старі риси без `bindsAbility` збираються байт-у-байт так само; Magic Initiate з вибраною Wisdom кастує грант і слот з DC/атакою від Wis.
5. `initiative-swap`: чужий гравець → 403; раунд 2 → 422; союзник уже ходив → 422; повторний обмін → 422; `incapacitated` → 422; черга й `turnIndex` після обміну коректні (`enterChangedTurn`).
6. Grim: герой без талантів-брам має ті самі `knownSpells`; uk-кампанія з `Lore Casting (Embers)` отримує заклинання «Школа Жару»; downtime без талантів дає той самий результат при тому самому rng (регресія).

---

### Task 1: ядро — `ignoreResistance` і `restoreSpellSlot` рівня касту

**Files:** Create `lib/utils/abilities/schema/flags-damage.ts` (сюди переїжджають `damageReduction`, `damageThreshold`, новий `ignoreResistance`; експорт `DAMAGE_FLAG_SCHEMAS` у союз `FlagSchema`), Modify `lib/utils/abilities/schema/effects.ts` (розгорнути `...DAMAGE_FLAG_SCHEMAS`; `RestoreSpellSlotSchema` += `level: z.literal('cast').optional()`, `maxSlotLevel: z.number().int().min(1).max(9).optional()`, refine «`maxSlotLevel` лише з `level`»), Create `lib/utils/abilities/registry/effects/flag-rows-damage.ts` (рядки трьох прапорів; спільні хелпери `flagSeg` тощо винести в `flag-kit.ts`, якщо інакше виникає цикл), Modify `registry/effects/flags.ts`, `registry/effects/index.ts` (опис `restoreSpellSlot` з рівнем), `registry/effects/state/index.ts` (`applyRestoreSpellSlot`), `types/abilities.ts` (`spellCast` += `slotLevel?: number`), `lib/utils/battle/spell/cast/{init-cast,state}.ts` (або місце списання слота: `info.slotLevel` лише коли справді списано слот), `lib/utils/battle/resistance/index.ts` (`ResistanceOptions.attacker?`), call sites із таблиці рішень, `messages/{uk,en}/abilityRegistry.json` (точний простір імен — за наявним `summary.effects.restoreSpellSlot`/`flags.damageReduction`). Tests: `lib/utils/battle/resistance/__tests__`, `registry/effects/__tests__` (restore), схеми прапорів, `attack/process/__tests__` (одна інтеграція зброї), `spell/cast/__tests__` (slotLevel).

**Produces:**
- `IgnoreResistanceSchema = { ...flagBase, flag: 'ignoreResistance', damageTypes?: string[1..13] }` (як у `damageReduction`).
- `ignoresResistance(attacker, damageType, opts): boolean` у `resistance/index.ts` (`collectModifiers(withSelf(opts.participants ?? [], attacker), attacker.id, { flag: 'ignoreResistance' })` + `matchesDamageType`). `matchingResistances` відкидає `0 < percent < 100`, коли повертається true. Крок пробою додається в `breakdown`/`steps` (`battleLog.resistance.ignored`).

- [ ] Тести опору: B/P/S-атака власника прапора проти `resistance slashing 50` → повна шкода; проти `immunity 100` → 0; вразливість лишається; вогонь (тип не в списку) → опір діє; без `attacker` → як раніше; прев'ю (`breakdown-helpers`) = факт.
- [ ] Тести слота: каст 3-м слотом + `level: 'cast', maxSlotLevel: 4` → відновлено рівень 3; слот 5 → нічого; грант/кантрип (`slotLevel` відсутній) → нічого; без `level` → як раніше (найнижчий).
- [ ] Ліміти: `wc -l` effects.ts/flags.ts/hp.ts/compute.ts/run.ts не більші за exempt; exempt оновлено вниз. `pnpm cycles` чистий.
- [ ] `pnpm test:related <touched>` + `pnpm test:run lib/__tests__/file-size.test.ts` → PASS. Коміт `feat(p10d): ignore-resistance flag and cast-level slot restore`.

### Task 2: тригер `rest` поза боєм

**Files:** Modify `lib/utils/abilities/schema/triggers.ts` (`{ event: 'rest', kind: z.enum(['short','long','any']).default('any') }`), Create `lib/utils/abilities/registry/trigger-kit.ts` (`TriggerDefinition`, `Matcher`, `id`, `sameSide`, спільні `FieldMeta`), `lib/utils/abilities/registry/triggers-extra.ts` (переїжджають `moraleCheck`, `reaction`, `action`, `bonusAction` + новий `rest`), Modify `registry/triggers.ts` (розгорнути, чисте зменшення), `types/abilities.ts` (`AbilityEvent` += `{ type: 'rest'; kind: 'short' | 'long'; actorId: string }`), `lib/utils/abilities/schema/ability.ts` (refine: тригер `rest` → ефекти лише `tempHp`/`heal`/`restoreSpellSlot` без `level`, цілі `self`/`allAllies`; ключ `abilities.validation.restEffects`), Create `lib/utils/characters/resources/rest-abilities.ts`, Modify `lib/server/characters/core/rest-handler.ts`, `lib/utils/characters/resources/describe-log.ts`, `messages/{uk,en}` (`triggers.rest.*`, `summary.triggers.rest`, `abilities.validation.restEffects`, `rest.log.restAbility`). Tests: `rest-abilities.test.ts`, наявний `rest-handler` test, schema triggers/ability, describe-log.

**Produces:**
```ts
export interface RestAbilityGain {
    ability: string; sourceId: string; targetId: string;
    tempHp?: number; healed?: number; slotLevel?: number;
}
export function restAbilityOutcome(input: {
    kind: 'short' | 'long';
    party: { participant: BattleParticipant; resources: CharacterResources; maxHp: number }[];
    rng: Rng;
}): { resources: Map<string, CharacterResources>; gains: RestAbilityGain[] };
```
- Для кожного живого учасника (`!resources.dead`) і кожної `resolvedAbilities` з `triggerMatches(trigger, { type: 'rest', kind, actorId })`: кількість — наявний резолвер кількостей (формула або кубики через `rng`). `tempHp` = `max(current, amount)`, `heal` = `min(maxHp, current + amount)` через `currentHp`, `restoreSpellSlot` = зменшити `slotsSpent` найнижчого рівня. Цілі: `self` | `allAllies` (загін; спершу власник, обрізання за `ability.maxTargets`).
- `restParty`: для `short`/`long` до транзакції завантажити рядки з `inventory` і `buildCharacterParticipant` (паралельно). Після `applyRest` у транзакції викликати `restAbilityOutcome` над уже відпочилими ресурсами. `gains` іде в `data.restAbilities` наявного запису журналу відпочинку. Порядок: `applyRest` → тригер (temp HP після довгого відпочинку не губиться).

- [ ] Тести планувальника: Inspiring Leader (`hero_level + cha_mod`, `maxTargets: 6`, `allAllies`) на загін із 3 → кожен отримує temp HP, наявні більші temp HP не зменшуються; `kind: 'short'` не стріляє на `long` і навпаки, `any` — на обидва; мертвий не отримує; `heal` не перевищує max; без rest-здібностей → ресурси байт-у-байт.
- [ ] Тести схеми: `rest` + `dealDamage` → issue `restEffects`; `rest` + `tempHp target: 'eventTarget'` → issue.
- [ ] Тест `restParty` (наявний мок-стиль): лог містить `restAbilities`, `close` не будує учасників.
- [ ] `pnpm test:related <touched>` + `pnpm cycles` → PASS. Коміт `feat(p10d): rest trigger fired by party rest`.

### Task 3: змінна вибору й здібність заклинань риси

**Files:** Modify `types/choices.ts` (`Choice.bindsAbility?: true`, `Choice.castWithBound?: true`; `ChoiceSelections.spellAbility: Record<string, AbilityKey>`), `lib/schemas/choices.ts` (поля + refine списку: `bindsAbility` лише на `abilityScore`/`option`, у `option` усі `options[].id` — ключі характеристик, не більше одного на список; `castWithBound` лише на `spell` і лише якщо в списку є `bindsAbility`), Create `lib/utils/characters/choices/bound-ability.ts` (`boundAbilityOf(defs, picks): AbilityKey | AbilityKey[] | null`, `withBoundAbility(abilities, bound)`), Modify `lib/utils/characters/choices/selections.ts` (мінімальні виклики в `take`/`addFeat`/`addOptions`), `lib/server/battles/participant/from-character/spells.ts` (`spellcasting.abilityBySpell`), `types/battle.ts` (`BattleParticipantSpellcasting.abilityBySpell?`), `lib/utils/battle/spell/cast/build-state.ts` + `lib/server/battles/mutations/spell/cast-execute.ts` (ability для DC), `lib/utils/battle/spell/power.ts` + `lib/utils/rules/systems/types-magic.ts` + d20 `magic.spellAttackBonus` (опційний `ability`), `lib/utils/battle/spell/cast/outcome-attack.ts`, `systems/d20/rules/ability-variables.ts` (`str_score…cha_score`, `chosen_mod`, `chosen_score` → 0), редактор вибору `components/choices/editor/ChoiceKindFields.tsx` (два чекбокси), `messages/{uk,en}` (`choices.fields.bindsAbility|castWithBound`, issue-ключі). Tests: `bound-ability.test.ts`, `selections` test, схема choices, `spell/cast/__tests__` (DC/атака за `abilityBySpell`), d20 variables.

**Produces:**
- `withBoundAbility`: рекурсивно, як `withClassLevel`, у полях `formula` замінює `\bchosen_mod\b` → `${k.slice(0,3)}_mod`, `\bchosen_score\b` → `${k.slice(0,3)}_score`. Масив дозволених без вибору → `max(a, max(b, c))`. `null` → без змін (фолбек d20 = 0).
- Застосування: група риси/опції отримує підставлені формули до `prefixed(...)`; spell-вибір із `castWithBound` пише `out.spellAbility[spellId] = bound` (лише коли вибір зроблено).

- [ ] Тести: Inspiring Leader із pick `charisma` → формула `hero_level + cha_mod`; без pick → `max(wis_mod, cha_mod)` (поведінка як зараз); Irresistible Offense з pick `dexterity` → `dex_score`; риса без `bindsAbility` — глибока рівність зі старим виходом; два `bindsAbility` → issue; `castWithBound` без прив'язки → issue.
- [ ] Каст: персонаж-Wizard (Int) з Magic Initiate (Wis) кастує вибране заклинання слотом і грантом → DC = 8 + prof + wis_mod, атака = prof + wis_mod (+ наявні бонуси предметів). Інше заклинання — від Int.
- [ ] `pnpm test:related <touched>` → PASS. Коміт `feat(p10d): choice-bound ability variable and per-spell casting ability`.

### Task 4: d20 — обмін ініціативою (Alert)

**Files:** Modify `systems/d20/rules/ability-flags.ts` (`initiativeSwap`), рядок прапора d20 (там, де живуть рядки `D20_FLAG_SCHEMAS`; потім `pnpm systems:index`, якщо генерований корінь потребує), Create `systems/d20/rules/initiative/swap.ts` (чиста `swapInitiative`), `systems/d20/server/battle/initiative-swap-mutation.ts` (+ Zod `initiativeSwapSchema = { actorId, allyId }`), Modify `systems/d20/server/index.ts` (`battle['initiative-swap']`: `access: 'member'`, `blockedByMode: true`, `missing: <D20 error>`), `systems/d20/api/battle.ts` (`initiativeSwapOp`), Create `systems/d20/hooks/battle/useInitiativeSwap.ts`, `systems/d20/ui/battle/InitiativeSwapPanel.tsx`, Modify `systems/d20/ui/index.ts` (`heroPanels: [SpellSlotsPanel, InitiativeSwapPanel]`), d20 errors (там, де живуть `CRIT_CHOICE_*`/системні ключі; не `api-errors.ts`), `messages/{uk,en}` (`battleLog.initiativeSwapped`, підписи панелі, помилки). Tests: `systems/d20/__tests__/rules/initiative-swap.test.ts`, тест мутації, `InitiativeSwapPanel.test.tsx`.

**Produces:**
```ts
export type SwapRefusal = 'notAllowed' | 'notAlly' | 'round' | 'acted' | 'incapacitated' | 'used';
export function swapInitiative(input: {
    participants: BattleParticipant[]; actorId: string; allyId: string;
    round: number; turnIndex: number;
}): { ok: true; order: string[]; participants: BattleParticipant[] } | { ok: false; reason: SwapRefusal };
```
- Обмін значення ініціативи — поле, яке пише `rollInitiative` (звірити з `roll-initiative.ts`), позиції в порядку й позначка «використано» в слоті d20 актора. Мутація: права (контролер актора або ДМ), далі `enterChangedTurn`, як у `initiativeReorderMutation`, рядок журналу й `turnStartEvents`.

- [ ] Тести правил: усі шість відмов; успіх змінює порядок і значення; поточний учасник без витрат може обмінятися на пізніший слот → новим поточним стає союзник (`enterChangedTurn`); повторний обмін → `used`.
- [ ] Тест мутації: чужий гравець → 403, дельта містить лише учасників і `turnIndex`.
- [ ] Панель: видна в раунді 1 власнику з прапором, прихована в раунді 2 і після обміну; список союзників без `incapacitated`.
- [ ] `pnpm test:related <touched>` (+ `lib/__tests__/system-contract.test.ts`, якщо зачеплено реєстр) → PASS. Коміт `feat(p10d): d20 initiative swap for Alert`.

### Task 5: Grim — таланти-брами відкривають списки заклинань

**Files:** Modify `systems/wfrp/rules/ability-effects.ts` (`WfrpSpellListSchema = { kind: 'wfrpSpellList', spellLists: z.array(z.string().trim().min(1).max(60)).min(1).max(4) }`), `systems/wfrp/rules/ability-effect-rows.ts` (static-рядок, поле `spellLists` input `strings`, опис `summary.effects.wfrpSpellList`), `systems/wfrp/rules/trait-kinds.ts` (якщо там перелік видів ефектів талантів), Create `systems/wfrp/server/participant/learned-spells.ts` (`wfrpLearnedSpells: LearnedSpellsLoader`), Modify `systems/wfrp/server/index.ts` (`participant.learnedSpells: [wfrpLearnedSpells]`), `lib/utils/battle/types/participant.ts` (`spells[].lists?: unknown`), `lib/server/battles/mutations/start/start-build-context.ts` (`lists: true`), `lib/server/templates/localize-template-bundle.ts` (ключ `spellLists` під `effects` → `maps.classes`), `scripts/templates/grim-d100/validate.ts` (дозволити вид), `lib/server/characters/core/utility-cast-handler.ts` + `describe-log.ts` (хвіст 10a: `test.miscast?: true`), `messages/{uk,en}`. Tests: `systems/wfrp/__tests__/server/learned-spells.test.ts`, localize test, схема ефекту, utility-cast-handler (miscast).

**Produces:** `wfrpLearnedSpells({ character, knownSpells, context })`: `talentsOf(character)` порожні → повернути вхід без запитів; інакше `talentGroups(talents, featsById)` → `spellLists` усіх `wfrpSpellList` пасивних здібностей → id заклинань із перетином `readSpellLists(lists)` → `knownSpells` ∪ ці id, `schoolMastery: {}`. Помилка завантаження → `logger` + вхід без змін (як у skilltrees).

- [ ] Тести: герой з `Lore Casting (Embers)` отримує всі 13 «School of Embers»; два таланти → об'єднання без дублів; без талантів — жодного запиту; ранг 2 не дублює; uk-бандл: `spellLists` перекладено так само, як `spells.lists` (одна мапа); утиліта-каст поза боєм бачить надане заклинання (регресія через `participant.spellcasting.knownSpells`).
- [ ] Miscast: фейковий `castTest` з `miscast: 'minor'` → `log.data.test.miscast === true`, describe показує позначку.
- [ ] `pnpm test:related <touched>` → PASS. Коміт `feat(p10d): grim gate talents grant spell lists`.

### Task 6: Grim — економічні таланти в downtime

**Files:** Modify `systems/wfrp/rules/ability-effects.ts` (`WfrpDowntimeModSchema`, див. рішення), `ability-effect-rows.ts` (рядок + опис `summary.effects.wfrpDowntimeMod`), Create `systems/wfrp/rules/downtime/mods.ts`, Modify `systems/wfrp/rules/downtime/{endeavours,roll,types}.ts`, `downtime/plan-period/{types,endeavours}.ts`, `systems/wfrp/server/downtime/plan-period.ts` (+ місце, що кличе `periodHeroes`: один `loadFeatsById(campaign.id, true)`), UI підсумку періоду (компонент, що рендерить `EndeavourSummary`; рядок «Таланти: …»), `messages/{uk,en}` (`wfrp*.downtime.talents`, `summary.effects.wfrpDowntimeMod`). Tests: `downtime/__tests__/mods.test.ts`, наявні `endeavours`/`plan-period` тести, рендер підсумку.

**Produces:**
```ts
export interface DowntimeMods {
    sl: number; mode: TestMode; difficultyStep: number;
    unitsSl: boolean; coins: number; altSkills: string[]; sources: string[];
}
export function downtimeModsOf(abilities: readonly Ability[], e: Endeavour, ref: WfrpTestRef): DowntimeMods;
```
- `EndeavourCtx.mods?: DowntimeMods`; `validateEndeavour(e, c, earningSkill, mods?)` приймає навчену `altSkills`. `skillOf` для `earn` обирає найкращий навчений target серед [базова, ...altSkills].
- `rollDowntimeTest` отримує `mode` (advantage/disadvantage сальдо) і `slBonus` (`sl + difficultyStepSl(difficulty, step)`). `unitsSl` при успіху: `sl = max(sl, roll % 10)`. `coins` при успіху `earn` додається до суми (одна монета статусу). `EndeavourSummary.talents?: string[]` = `sources`.

- [ ] Тести: Deep Pockets ранг 2 → +2 монети при успіху, 0 при провалі; Skim the Till: базовий навик не навчений, Bribery навчений → тест проходить з target Bribery; Gifted Craftsman (`wfrpTestMod trade:smith advantage`) → режим advantage лише для `trade:smith`; Seasoned Tradesman `unitsSl`; `endeavour: 'tend'` не впливає на `earn`; без талантів — той самий результат на тому самому rng/presetRoll (регресія canon і legacy).
- [ ] `pnpm test:related <touched>` → PASS. Коміт `feat(p10d): grim economy talents modify downtime`.

### Task 7: дані, вердикти, whatsNew, документація

**Files:** `scripts/srd/overrides/feats.ts`, `data/templates/srd-5.2/*` (лише крок збирання feats; `srd:build` повністю не запускати — псує `classes.json`, хвіст 10b; або відкотити `classes.json`), `data/templates/grim-d100/feats.json` (+ `i18n/uk.json` для нових `note`), `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, `lib/onboarding/whats-new.ts` (`{ id: '2026-12-05-traits-lores', date: <дата коміту>, audience: 'all' }`), `messages/{uk,en}/whatsNew.json`, `docs/architecture/abilities.md` (розділ «Системи й риси, Ч10d»: `rest`, `ignoreResistance`, `level: 'cast'`, `bindsAbility`/`chosen_*`, `abilityBySpell`), `docs/architecture/battle.md` (опір з `attacker`, `slotLevel`, d20 `initiative-swap`), `docs/architecture/rule-systems.md` (WFRP `learnedSpells` і `downtimeModsOf`), `docs/STATUS.md`.

- [ ] До змін: `pnpm content:coverage --template srd-5.2`, `--template grim-d100`, `--template heroes-homm` → записати числа. Очікувана база: SRD feats 10/8/3/0, spells 174/116/38/12; Grim spells 59/105/59/29, talents 51/42/133/20; HOMM skills 116/2/2/0.
- [ ] SRD: Alert += `{ trigger: passive, effects: [{ kind: 'flag', flag: 'initiativeSwap' }] }` → FULL. Inspiring Leader → тригер `rest { kind: 'any' }`, `maxTargets: 6`, `tempHp { amount: { formula: 'hero_level + chosen_mod' }, target: 'allAllies' }`, прибрати `perRest`; ASI з `bindsAbility` → FULL. Magic Initiate (база й 3 варіанти через `backgroundFeatVariants`): вибір `spellcasting-ability` (option int/wis/cha, `bindsAbility`), обидва spell-вибори `castWithBound` → FULL. Irresistible Offense: свій ASI `asi(1, 30, ['strength','dexterity'])` + `bindsAbility`; здібність «Overcome Defenses» `flag ignoreResistance { damageTypes: ['bludgeoning','piercing','slashing'] }`; Overwhelming Strike `amount: { formula: 'chosen_score' }` → FULL. Spell Recall: `chance: 25`, без `spellLevels`, `restoreSpellSlot { count: 1, level: 'cast', maxSlotLevel: 4 }` → FULL.
- [ ] Grim GATE (25 → FULL): Lore Casting ×8 → `wfrpSpellList` `School of <X>`; Patron's Boon ×12 і Rite Keeper ×3 → відповідні `Rites of …`/`Hearth Rites`; Dark Weave (Pact/Grave) → `Pact Rites`/`Grave Rites`. Назви звірити з `lists` у `spells.json` (точний збіг). Minor Gift, Wild Spark → NONE, ключ `GATE_PICK`. Spell Ward без змін.
- [ ] Grim ECON: Deep Pockets (`coins: 1`, ранг повторює), Skim the Till (`altSkills: ['bribery','evaluate']` — звірити ключі навичок) → FULL. Gifted Craftsman ×6 (`wfrpTestMod trade:<x> advantage`) і Artist's Gift ×4 (`wfrpTestMod art:<x> sl: 1`) → PARTIAL `ADVANCE_FREE`. Seasoned Tradesman ×3 (`wfrpDowntimeMod earn skill trade:<x> unitsSl`) → PARTIAL `TRADE_TEST_OUTSIDE_DOWNTIME`. Lawless Earner, Respected Rogue, Double Life, Dutiful Aide, Gentle Birth, Line and Net, Game Finder, Masterwork Maker, Dose Maker, Jack of Repairs → `note` + NARRATIVE.
- [ ] Після змін — ті самі команди. Очікування (±2 через судження): SRD feats 10/8/3/0 → 18/0/3/0; Grim talents 51/42/133/20 → 78/55/83/30; заклинання й HOMM без змін. Відхилення пояснити в STATUS. Шаблони НЕ публікувати.
- [ ] Тести даних: `pnpm test:run scripts/templates` і `scripts/srd/**/__tests__` → PASS; whatsNew обома мовами без сирих ключів (`pnpm test:related lib/onboarding/whats-new.ts`).
- [ ] Коміти: `data(p10d): traits, gates and economy talents in templates; verdicts` і `docs(p10d): architecture, status and whats-new`.

### Task 8 (контролер, не виконавець): гейти кінця гілки
`pnpm test:ratchets`, один повний `pnpm test:run`, `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`. Далі одне Opus-рев'ю + один фікс-прохід, `/simplify` (1 агент), оновлення `docs/architecture/*` і `docs/STATUS.md` за знахідками. Merge лише після «так», push не робити.

**Живий прогін (контролер, пізніше, `next start` на локальній БД):** SRD — короткий відпочинок загону з Inspiring Leader (Cha) → temp HP у всіх на аркуші, потім бій: temp HP перенеслися. Alert у раунді 1 міняється з союзником → черга на трекері. Варвар з опором під ударом героя з Irresistible Offense → повна шкода в журналі. Magic Initiate (Wis) у Wizard → DC закляття від Wis. Grim — герой з Lore Casting (Embers) бачить школу в книзі; downtime з Deep Pockets → +монети в підсумку.

## Рішення власника (2026-12-04)
- **Обмін ініціативою потребує згоди союзника** (Task 4): актор створює запит (стан у слоті d20 `ext`, за зразком crit-choice — вікно/панель вибору для контролера союзника), союзник (його гравець або ДМ) приймає чи відхиляє окремою мутацією; обмін і позначка «використано» застосовуються лише після прийняття; відхилення знімає запит без витрати; запит скасовується, якщо умови (раунд 1, ще не діяли, не incapacitated) перестали виконуватись. Тести: прийняття, відхилення, чужий гравець не може прийняти (403), запит протухає після кінця раунду 1.
- Inspiring Leader: перші 6 із загону — ок.
- Minor Gift і Wild Spark (Task 5): механіка краща для клієнтів — перевикористати наявний вибір заклинань у `choices` риси (як у Magic Initiate), щоб гравець обирав конкретні заклинання зі списку lore; NARRATIVE лише якщо такої інфраструктури немає (зафіксувати доказ у звіті).
- HOMM `unlockSchool` (Zehir) — не в цьому епіку.

## Хвости (свідомо поза 10d)
- `ignoreResistance` не діє на thorns, hazard, DoT і pending-hits.
- Таланти Grim рахуються для downtime лише з талантів (не з раси й не з артефактів). Seasoned Tradesman діє лише в downtime.
- Тригер `rest` не стріляє для `session` (WFRP «раз за сесію» — ключ `ONCE`).
- Мискаст поза боєм лише позначається, таблиця не застосовується.
