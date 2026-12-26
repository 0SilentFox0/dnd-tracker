# ORC 2e, хвиля 1 — ядро і спільний шар

Дата: 2026-12-24. Статус: рішення власника внесено 24.12.2026 (розділ наприкінці); план пишеться після злиття аудиту. Епік: [2026-12-24-orc-2e-design.md](2026-12-24-orc-2e-design.md).
Докази зібрано на `fix/audit-wave-0` @ `3b6e39903` (не на main: див. «База»). Шляхи: `B/` = `lib/utils/battle/`, `R/` = `lib/utils/rules/systems/`, `D/` = `systems/d20/rules/`.

## Мета

Узагальнити в ядрі п'ять швів, яких бракує новій базі `pf2e`, і завести спільний шар для систем із жорсткою межею імпортів. Коду `systems/pf2e` у хвилі немає. Очікування наявних тестів `d20`/`wfrp` не змінюються, крім свідомого виправлення прогалин опорів (шов 5); нові шви покриває фікстура `d6pool`.

## База і сусідні сесії

| Гілка | Стан на 24.12 | Перетин |
|---|---|---|
| `fix/audit-wave-0` | 414 комітів попереду main, активна, не злита | 963 файли в бойових і системних шляхах; відкриті задачі W6 2.2 (`R/types.ts`), 3.6–3.8 (слоти, вибори), 4.5 (`B/damage/**`), 4.7 (`B/actions/legendary-*`, `lib/server/battles/**`) |
| `refactor/audit-wave-7a` | активна, відгалужена від audit-wave-0 | `B/pipeline`, `lib/server/battles/{mutations,store}` |
| `feat/character-quiz-wfrp` | 2 коміти, тиха | немає |

**Рішення власника:** чекаємо закінчення аудиту; гілка хвилі 1 стартує від локального main **після** злиття `fix/audit-wave-0` (W6 закрито). Старт від нинішнього main означав би переписувати шви, яких там уже немає в такому вигляді (`rollSave` в ядрі, навички константою тощо).

## Таблиця розподілу: підсумок перевірки

| Механіка | Було | Стало | Доказ |
|---|---|---|---|
| Бюджет дій і вартість дії | ядро | **ядро** (підтверджено) | стан — три булеві `actionFlags.hasUsed{Action,BonusAction,Reaction}` (`B/store/types.ts:64-66`); контракт `actionEconomy?: { bonusAction, reaction }` лише про наявність (`R/types-combat.ts:473`); d20 задає обидва (`systems/d20/index.ts:104`), wfrp і d6pool — ні, але wfrp теж витрачає `hasUsedAction` через `applyMainActionUsed` (`systems/wfrp/server/battle/aim-mutation.ts:61`). Обмежена дія на хід є в 3 із 3 систем; вартість 2–3 не виражається ніде |
| Вердикт кидка зі ступенями і наслідок для шкоди | ядро | **ядро, вужче**: лише «вердикт → наслідок» | атака вже має чотири виходи й `margin` (`B/types/attack.ts:7-28`); рятунок бінарний (`B/saves/types.ts:41-54`), множник 0/½/1 зашито в `B/spell/cast/outcome-save.ts:193-199`, `B/spell/zone-fire.ts:255-258`, `B/maneuvers/fire-burst.ts:113`, `B/spell/cast/outcome.ts:73-79`; сам кидок рятунку вже в d20 (`D/saves/roll-save.ts:191`) за швом `savesOf(rules).roll`; wfrp передає `passed` через `magic.tested.resistTest` |
| Межі схем із маніфесту | ядро | **ядро** (підтверджено) | ранг 0–9: `lib/constants/spells.ts:11`, `lib/schemas/spells.ts:33,73,138`, `lib/schemas/battles.ts:466,522,534`; DC ≤30: `lib/schemas/units.ts:130,147`, `lib/utils/abilities/schema/ability.ts:266`; DC ≤40: `lib/schemas/battles.ts:120`, `lib/constants/battle.ts:7`; рівень 1–30: `lib/schemas/units.ts:179,221`. Уже від системи: `progression.initiativeRange` (`R/types.ts:153`), рейтинг істоти через vocab (`lib/utils/units/rating.ts:3-7`) |
| Словники навичок і типів шкоди | ядро | **ядро**: навички — доробити, типи шкоди — зробити | навички: `vocab.skills` (`R/meta.ts:122`, лише d20: `systems/d20/meta.ts:63-82`), але UI ядра читає об'єднання всіх систем (`CharacterSkillsSection.tsx:77`), об'єднання бере першу систему за id (`R/vocab.ts:56-63`), ключ підпису `gameTerms.dndSkills.*` зашито. Типи шкоди — константа ядра (`lib/constants/damage.ts:1-22`), родина `physical` — гілка в `B/resistance/index.ts:81`, строгий enum лише в `lib/schemas/battles.ts:361-381` |
| Перегляд кидка на клієнті | ядро | **ядро, вужче**: лише рятунки | атака й кидок із листа вже йдуть слотами (`RollBody`, `ActionResult`, `RollDialogBody`: `components/systems/types.ts:49-57,185-190,265-352`; wfrp заповнює всі). Бракує: рядок журналу рятунку від системи (`outcome-save.ts:234-255`) і ступінь на ціль у картці закляття (`ActionResultCard.tsx:159-201`) |
| Пом'якшення шкоди системою для всіх джерел | ядро | **ядро** (підтверджено) | шов є для зброї (`combat.damage`, `B/attack/process/compute.ts:201,238,424`) і миттєвої шкоди закляття (`magic.soakSpellDamage`, `B/spell/cast/deal-damage.ts:192,207`); без шва: здібності (`lib/utils/abilities/registry/effects/hp.ts:79-82,119-128`), тригери зон (`B/spell/zone-fire.ts:330-358`), періодична шкода (`B/turn/effects.ts:35-40`), небезпеки (`B/grid/hazard.ts:190`), відкладені удари, шипи, додаткова шкода |
| Кидок d20 проти DC/AC | спільне | **спільне** (підтверджено) | `D/dice/roll-d20.ts` (21 рядок), `D/dice/roll-mods.ts` (453); імпортує лише d20, wfrp і d6pool не виконують |
| Шість атрибутів, модифікатор | спільне | **лишається в ядрі до окремого рішення** | `lib/constants/abilities.ts:58` — 112 імпортерів у ядрі, форма учасника несе їх, wfrp читає `abilities.modifiers`. Це хвіст аудиту «d20-словник = 0» (≈1116 влучань), відкладений до повторного аудиту (хвиля 8) |
| Рятунки | спільне | **система, доки немає другого споживача** | `D/saves/roll-save.ts:149,215` тягне штраф броні 5e; три рятунки нової бази мають іншу формулу |
| Слоти й ранги заклять | спільне | **система → спільне у хвилі 2** | таблиці класів ідуть у d20 задачею аудиту W6 3.8; `D/magic/{resource,slot-key}.ts` має гілку `isFiveE`; форму спільного коду визначить другий споживач |
| Пласкі опори | спільне | **система** | у d20 їх немає: ядро рахує відсотки (`B/resistance/index.ts:206-336`), d20 дає лише правило згортки (`systems/d20/index.ts:108`); число опору/слабкості є лише в новій базі |
| Чотири ступені ±10, штраф повторних атак, три дії, dying/wounded, hero points тощо | система | **система** (підтверджено) | не виконує жодна наявна система |

## Спільний шар

**Розташування:** `systems/_shared/{rules,server,ui,hooks}/<родина>/`, перша родина — `d20roll`. Шар-перший порядок тек обов'язковий: наявні правила шарів (`eslint.config.mjs:258-299`), `system-ui` (`scripts/shared/ui-layers.mjs:105`) і `layerOfFile` (`scripts/shared/system-core-imports.ts:65-69`) читають другий сегмент шляху.

Відхилено: верхньорівнева `shared/` (треба дописати її в ~10 списків тек: lint, cycles, file-size, type-escapes, coverage тощо) і `lib/systems-shared/` (рахується ядром: ratchet літералів і словника, заборона UI).

**Напрямок імпортів:** система → `_shared` → кіти ядра (`B/kit`, `lib/server/systems/kit`, `SYSTEM_UI_KIT`). Заборонено: ядро → `_shared`; `_shared` → будь-яка система; система → система (як зараз).

**Зміни інструментів:**
1. `scripts/shared/systems-index.ts:512-527` і `lib/__tests__/system-contract.test.ts:43-58`: тека `_shared` не є системою (без `meta.ts`, без кореня).
2. `scripts/shared/system-requires.mjs:27-50` (`foreignSystemGroup`): `_shared` не «чужа система» для систем; сама `_shared` лишається в `SYSTEM_IDS` і отримує заборону на всі системи та правила шарів.
3. `eslint.config.mjs`: нова зона `shared/zone` — `@/systems/_shared/**` заборонено всюди поза `systems/`, **включно з коренями `SYSTEM_ROOTS` і файлами з `ratchets/system-imports-exempt.json`** (їх пропускає `systems/zone`, `:744-768`). Без baseline.
4. `lib/__tests__/eslint-isolation.test.ts`: випадки на обидва напрямки.
5. Новий тест `lib/__tests__/shared-layer.test.ts` (у `RATCHET_TESTS`): файли `_shared` мають 0 прямих `@/`-імпортів поза кітами (жорстко, без запису в `system-core-imports-exempt.json`); кожен модуль `_shared` має споживача серед систем; `_shared` не оголошує i18n-namespace (тексти повертає ключами, namespace оголошує система-споживач).

**Ratchet:** `ratchets/shared-single-consumer.json` — модулі `_shared` з одним споживачем; лише зменшується. Стартує з двох файлів цієї хвилі й має стати `[]` наприкінці хвилі 2 (коли `pf2e` їх імпортує).

**Переїзд у хвилі 1 (лише `git mv` + шляхи імпорту):**

| Файл | Куди | Чому зараз |
|---|---|---|
| `D/dice/roll-d20.ts` | `systems/_shared/rules/d20roll/roll-d20.ts` | чистий кубик, нуль 5e-залежностей |
| `D/dice/roll-mods.ts` | `systems/_shared/rules/d20roll/roll-mods.ts` | перевага/перешкода й бонусні кубики без правил 5e; прямі імпорти ядра — через кіт |

**Лишається в d20:** `saves/roll-save`, `checks/roll-check` (виснаження 2014/2024, `:81,:131`), `attack/{resolve,roll}` (крит, майстерності), `proficiency/level`, `concentration/*`, `characteristics/codec` (параметризація й переїзд — хвиля 2, коли відома форма статблока `pf2e`), `magic/{resource,slot-key}`.
**Лишається в ядрі, хоч і d20-подібне (поза хвилею):** шість атрибутів і модифікатор, `B/attack/{bonus,bonus-math}.ts`, `B/proficiency` (5e-броня, кандидат у d20), `B/conditions/exhaustion`, дані `saveEnds`, запасний `D20RollBody` у `RollStep.tsx:51-55`.

## Нові шви ядра

Усі необов'язкові; відсутній хук = нинішня поведінка. Читання лише через аксесори поруч із наявними (`savesOf`, `proficiencyOf`).

### 1. Економіка дій — `combat.economy?`

```ts
type ActionCost = { kind: 'main' | 'minor' | 'reaction'; amount?: number }; // amount типово 1
interface RuleSystemEconomy {
    blocker(p: BattleParticipant, cost: ActionCost, rules: Ruleset): TextRef | null;
    spend(p: BattleParticipant, cost: ActionCost, rules: Ruleset): BattleParticipant;
    reset(p: BattleParticipant, scope: 'turn' | 'reaction'): BattleParticipant;
    left(p: BattleParticipant, rules: Ruleset): { kind: ActionCost['kind']; left: number; max: number }[];
}
// B/actions/economy.ts
economyOf(rules): RuleSystemEconomy   // без хука — coreEconomy
```

- `coreEconomy` = нинішня логіка: `actionFlags` + `pendingExtraActions` + `actionEconomy.{bonusAction,reaction}`; `amount > 1` для неї — відмова.
- Єдиний шлях витрати: `applyMainActionUsed`/`applyBonusActionUsed` (`B/participant/helpers.ts:66,85`), `spendCastEconomy` (`B/spell/cast/finish.ts:40`) викликають `economyOf(rules).spend`. Прямі записи прапорців переводяться на хелпер: `B/reaction/execute.ts:58`, `B/attack/critical.ts:230-236`, `B/spell/cast/finish.ts:50`, `B/maneuvers/dive.ts:52,101`, `systems/opportunity/rules/opportunity.ts:158`, `systems/retaliation/rules/after-attack.ts:52`.
- Єдиний шлях перевірки «чи можу»: `USAGE` (`B/pipeline/ability-use.ts:67-85`), `B/attack-phase/request.ts:107`, `B/interaction/can-start-attack.ts:10`, `lib/server/battles/mutations/spell/cast-preflight.ts:261`, `turnExhausted` (`B/view/turn-exhausted.ts:13`) → `blocker`/`left`.
- Скидання: `B/turn/turn-flags.ts:48-69` → `reset`.
- Вартість у контенті: необов'язкове `actionAmount` (ціле 1–9) у схемі закляття (`lib/utils/spells/model/schema.ts:77-82`) і здібності; збережені `action`/`bonusAction`/`reaction` читаються як `main`/`minor`/`reaction` без міграції. Стелю `amount` перевіряє `limits` (шов 3).
- Система з лічильником тримає його у своєму слоті й ставить `hasUsedAction` на нулі, тож читачі прапорця, яких хвиля не чіпає, лишаються правильними.

### 2. Вердикт рятунку — `combat.saves.verdict?`

```ts
interface SaveVerdictInput {
    result: SaveRollResult;                 // success уже з урахуванням нат. 20/1
    onSuccess: 'none' | 'half' | 'full';
    target: BattleParticipant; rules: Ruleset;
}
interface SaveVerdict {
    success: boolean;        // для всіх місць «накласти/пропустити»
    damageFactor: number;    // множник лише шкоди
    effects: 'full' | 'none';
    degree?: number;         // непрозоре для ядра
    line?: LogLine;          // рядок журналу замість battleActions.spell.save
}
// B/saves/verdict.ts
saveVerdictOf(rules)(input): SaveVerdict   // без хука — нинішня таблиця + evasion.factor
```

- Викликають: `rollTargetSave` (`outcome-save.ts:193-199`), `zone-fire.ts:255-258`, `fire-burst.ts:113`, `outcome.ts:73-79`.
- `damageFactor` відділяється від множника решти кинутих ефектів (`B/spell/cast/effects.ts:324-337` зараз множить усе на `factor`): `damageFactor > 1` діє лише на шкоду.
- Легендарний опір (`resolve`: провал → успіх) перераховує вердикт.
- `saveResolved` (`B/…/event-builders.ts:44-55`) і запис рятунку (`types/battle-actions.ts:116`) отримують необов'язкове `degree`.
- Вердикт атаки не чіпаємо: `isHit/isCritical/isCriticalFail` + `margin` + слот `system` достатні.

### 3. Межі — `limits?`

```ts
interface SystemLimits {
    spellRank?: { min: number; max: number };
    dc?: { min: number; max: number };
    unitLevel?: { min: number; max: number };
    actionAmount?: { max: number };
}
// R/limits.ts
limitsOf(rules): Required<SystemLimits>-подібний об'єкт з дефолтами ядра
assertWithinLimits(rules, kind, value): void   // ContentError 422 LIMIT_EXCEEDED { kind, min, max }
```

- Статичні Zod-схеми розширюються до конверта (ранг 0–10, DC 1–60, рівень −1…30), а нинішні межі стають дефолтами `limitsOf`; перевірка на записі — за зразком `assertEffectsInComposition` (`lib/server/content/traits-guard.ts:132-176`). Збережені значення не перевіряються заднім числом.
- Дефолти дорівнюють нинішнім літералам **кожного місця** (DC 30 у юнітів і здібностей, 40 у бою): `d20`/`wfrp` нічого не розширюють. Система, що задала `limits.dc`, перекриває обидва.
- Форми беруть межі з `useSystemLimits()` (`lib/hooks/systems`). Нейтральні правки ядра: `SlotLevel` 1…10 (`B/view/hero.ts:66-71`), `.circle-10` (`components/hud/hud.css:50-64`), `components/hud/metal.ts:17`.

### 4. Словники — `vocab.skills`, `vocab.damageTypes`

```ts
// R/meta.ts
vocab.skills?: { id: string; ability?: string; label: string /* i18n-ключ */ }[];
vocab.skillPattern?: RegExp-джерело рядком;     // відкриті ключі, напр. 'lore:<slug>'
vocab.damageTypes?: { id: string; family?: 'physical'; fx?: FxElement; label: string }[];
// R/vocab.ts
skillsOf(system): …; skillAbilityOf(system, id): string | undefined;
damageTypesOf(system): …; isPhysicalType(system, id): boolean;
```

- Навички: списки в UI ядра читають `skillsOf(система кампанії)`, а не об'єднання (`CharacterSkillsSection.tsx:77`, `BackgroundFields.tsx:22-30`, `ChoicePicker.tsx:99`, `lib/constants/skill-levels.ts:22,58`); `skillAbility` резолвиться за системою (`D/checks/roll-check.ts:35` і читачі ядра); підпис — з `label` (d20 віддає наявні `gameTerms.dndSkills.*`, ключі не перейменовуються). Об'єднання лишається тільки для статичних enum-ів збережених даних; до нього додається перевірка `skillPattern`.
- Типи шкоди: `lib/constants/damage.ts` стає списком у `systems/d20/meta.ts` (ті самі id і порядок); wfrp оголошує свої нинішні літерали (`extract-attacks.ts:196`, `spell-damage.ts:154`). Пікери (юніт, карта, місцевість, `ItemCastingFields.tsx:19-31`) читають `damageTypesOf`; `B/resistance/index.ts:81` читає `isPhysicalType`; строгий enum небезпек (`lib/schemas/battles.ts:361-381`) → рядок + перевірка на записі. `B/fx/element.ts:3-27` бере `fx` зі словника, запасний варіант лишається.
- Зміни лише додають: жоден id не зникає й не перейменовується.

### 5. Пом'якшення шкоди — `combat.mitigate?`

```ts
type DamageSource = 'ability' | 'zone' | 'dot' | 'hazard' | 'pending' | 'rider' | 'thorns' | 'extra';
interface MitigateInput {
    target: BattleParticipant; amount: number; damageType?: string;
    source: DamageSource; attacker?: BattleParticipant; rules: Ruleset; rng: Rng;
}
combat.mitigate?(input: MitigateInput): MitigateResult | undefined;   // MitigateResult — наявний тип
// B/damage/system-mitigate.ts
mitigateBySystem(input): { amount: number; steps: DamageStep[] }      // без хука — amount без змін
```

- Викликається в кожному джерелі без шва, після наявної логіки ядра для цього джерела і перед `applyRawDamage`: `hp.ts` (`applyDealDamage`), `zone-fire.ts`, `B/turn/effects.ts`, `B/grid/hazard.ts`, `B/spell/pending-hits.ts`, `B/attack/process/{damage,hit-rider,miss,thorns}.ts`, `B/damage/resisted-ability-damage.ts`. У `B/turn/effects.ts` і `zone-fire.ts` для цього прокидається `rules`.
- **Прогалини опорів закриваємо в цій хвилі (рішення власника).** Окрема задача з окремим комітом, після введення шва:
  - тригери зон (`zone-fire.ts:330-358`) і шкода здібностей поза подією `hit` (`hp.ts:79-82,119-128`) проходять `applyResistance` (опір, вразливість, імунітет, `damageReduction`, поріг) як решта джерел;
  - періодична шкода (`B/turn/effects.ts:35-40`) отримує `rules`, тож діє `combineResistance` системи.
  - Це змінює реальну шкоду в боях `d20` і `wfrp` (у wfrp — лише прапорці ядра, TB/AP не додаються). Очікування тестів, що зафіксували шкоду без опору, оновлюються; кожна така правка перелічена в тілі коміту з причиною. Інших змін очікувань у хвилі немає.
  - Перед правкою — перелік шаблонного контенту, якого це торкається (зони й здібності зі шкодою проти істот з опором того типу), у звіт задачі.
- `combat.damage` (зброя) і `magic.soakSpellDamage` (закляття) лишаються: wfrp на них стоїть, golden-тести не чіпаємо. Зведення трьох швів в один — після хвилі 2, коли є другий споживач обох.

### 6. Перегляд рятунку на клієнті

- Журнал: `outcome-save.ts:234-255`, `zoneSave`, `initialSave` пишуть `verdict.line`, якщо він є.
- Картка: `SystemUi.ActionResult` отримує `saves: { targetId, success, degree? }[]`; `SpellBody` ядра показує лише успіх/провал, як зараз.
- `SaveRolls.tsx:34`: `sides` з `combat.dice` замість літерала 20.
- Нових UI-слотів немає.

## Фікстура і тест-кейси

Фікстура `lib/__tests__/fixtures/d6pool` отримує: `economy` на 2 очки дії (`main`) без `minor`; `saves.verdict` з трьома ступенями (0 / ½ / ×2); `limits { spellRank 0–3, dc 1–12, unitLevel 0–10, actionAmount 2 }`; `vocab.skills` (2 навички + `skillPattern`), `vocab.damageTypes` (2 типи, один `physical`); `combat.mitigate` (−1 з кожного джерела, мінімум 0).

| Тест | Кейси |
|---|---|
| `B/actions/__tests__/economy.test.ts` | без хука: `spend(main)` ставить `hasUsedAction`, друга дія — блок, `pendingExtraActions` дає другу, `minor`/`reaction` за `actionEconomy`; `amount 2` на `coreEconomy` — блок; `reset('turn')` і `reset('reaction')` |
| `lib/__tests__/d6pool-economy.test.ts` | 2 очки: дія за 1 + дія за 1 → вичерпано; дія за 2 після дії за 1 — 422; `left` для UI; `turnExhausted` читає `left`; скидання на новому ході |
| `B/saves/__tests__/verdict.test.ts` | дефолт: таблиця `none/half/full` × успіх/провал дорівнює нинішній; evasion; `resolve` перераховує; `damageFactor 2` множить шкоду й не множить кинуті не-шкодні ефекти; `line` потрапляє в журнал; `degree` у `saveResolved` |
| `R/__tests__/limits.test.ts` | дефолти = нинішні літерали кожного місця; d6pool: ранг 4 → 422 `LIMIT_EXCEEDED`, ранг 3 проходить; рівень −1 проходить конверт і падає на дефолті ядра; збережене значення поза межею читається |
| `R/__tests__/vocab-dictionaries.test.ts` | `skillsOf` віддає лише навички системи кампанії; однаковий id у двох системах резолвить `ability` кожної; `skillPattern` приймає `lore:x`, відхиляє сміття; `damageTypesOf(d20)` = колишня константа за складом і порядком; `isPhysicalType` |
| `B/damage/__tests__/system-mitigate.test.ts` | без хука сума не змінюється для кожного `DamageSource`; d6pool: −1 для здібності, зони, періодичної, небезпеки, відкладеного удару, шипів, додаткової шкоди; крок потрапляє в `damageSteps`; не нижче 0 |
| `B/damage/__tests__/resistance-gaps.test.ts` | зона: ціль з опором 50 % отримує половину, з імунітетом 0, з вразливістю більше; здібність поза `hit`: те саме + `damageReduction` і поріг; періодична шкода: два опори згортаються правилом системи (d20) і додаються за дефолтом ядра; ціль без опорів — шкода як раніше |
| `lib/__tests__/shared-layer.test.ts`, `eslint-isolation.test.ts` | ядро → `_shared` = помилка (і з кореня реєстру); `_shared` → система = помилка; система → `_shared` дозволено; `_shared` без прямих імпортів ядра; `systems-index` і `system-contract` не бачать `_shared` як систему |

**Must-check під час роботи** (решта — один повний прогін наприкінці): нові тести вище; `lib/__tests__/{system-contract,systems-index,d6pool-battle,d6pool-pipeline,system-composition-matrix}.test.ts`; `systems/d20/__tests__/rules/{saves,dice}/**`; `systems/wfrp/__tests__/lib/server/battles/mutations/wfrp-battle-e2e.test.ts`; `B/spell/cast/__tests__/outcome-save*.test.ts`; `B/turn/__tests__/turn-flags*.test.ts`. Наприкінці: `pnpm test:run`, `pnpm test:ratchets`, `pnpm cycles`, `pnpm lint:dirs --changed main`, `tsc`.

## Критерії готовності

- Очікування наявних тестів `d20`/`wfrp` змінено лише в коміті виправлення прогалин опорів, зі списком у тілі коміту; решта диффу тестів — шляхи імпорту двох переїжджих файлів.
- Наявні ratchet-файли не ростуть; нових записів-винятків, крім стартових двох у `shared-single-consumer.json`, немає.
- У ядрі немає назви нової системи й жодної гілки під неї; кожен новий хук має нейтральний дефолт і рядок у таблиці хуків `docs/architecture/rule-systems.md`; розділ «Спільний шар» там же; `docs/STATUS.md` оновлено.

## Поза хвилею

- Будь-який код `systems/pf2e`; усе з рядка «система» таблиці.
- Переїзд шести атрибутів, `bonus`/`bonus-math`, `B/proficiency`, виснаження, `D20RollBody` з ядра (хвіст аудиту «d20-словник», рішення після хвилі 8).
- Спільний код рятунків, слотів і кодека статблока (хвиля 2, з другим споживачем).
- Ранги вправності замість рівнів 0/0.5/1/2 (`lib/constants/skill-levels.ts:3`), пасивні навички (`types/characters.ts:334`) — хвиля 4.
- Піпси дій у HUD (хвиля 2; `economy.left` уже дає дані).
- Гілки ядра за `fire` (`cast-execute.ts:428`, `attack/process/hit.ts:393`, `lib/constants/battle.ts:169`) і псевдоніми імунітетів.
- Зміни БД: жодних.

## Рішення власника (24.12.2026)

1. **База:** чекаємо закінчення аудиту; гілка від локального main після злиття `fix/audit-wave-0`. Перед планом рядки-докази цієї спеки звіряються з новим main.
2. **Ratchet спільного шару:** стартовий список із двох файлів (`roll-d20`, `roll-mods`), порожній наприкінці хвилі 2.
3. **Прогалини опорів:** виправляємо в цій хвилі (шов 5).
4. **Шість атрибутів** лишаються в ядрі на час епіку.
5. **`actionAmount`** у схемі контенту додаємо в хвилі 1.
