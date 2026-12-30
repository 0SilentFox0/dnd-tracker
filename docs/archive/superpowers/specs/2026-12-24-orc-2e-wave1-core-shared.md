# ORC 2e, хвиля 1 — ядро і спільний шар

Дата: 2026-12-24, переписано 2026-12-30 під конструктор правил. Статус: рішення власника внесено 30.12.2026; далі план. Епік: [2026-12-24-orc-2e-design.md](../../../superpowers/specs/2026-12-24-orc-2e-design.md) (розділ «Стик із конструктором правил»).
Докази звірено з локальним main @ `d4911a0ebf`. Шляхи: `B/` = `lib/utils/battle/`, `R/` = `lib/utils/rules/systems/`, `D/` = `systems/d20/rules/`.

## Мета

Додати в ядро шви, яких бракує базі `pf2e` після аудиту й конструктора, і завести спільний шар для систем із жорсткою межею імпортів. Коду `systems/pf2e` у хвилі немає. Очікування наявних тестів `d20`/`wfrp` не змінюються; нові шви покриває фікстура `d6pool`.

## Що змінилося з 24.12

| Було в спеці | Тепер |
|---|---|
| чекаємо злиття аудиту | злито 26.12, умову знято |
| писати `combat.economy` | **готово** (2а, 2б): `economyOf`, `combat.actionRules`. Лишилися чотири доробки (шов 1) |
| додати `actionAmount` у контент | **готово**: закляття `casting.actionAmount`, уміння `actionAmount`, 1–9, з редакторами |
| закрити прогалини опорів | **закрито іншими епіками**: періодична шкода отримує `rules`; шкода здібностей і зон іде через `applyDealDamage` і хук `combat.resistsAbilityDamage` (канонічний d20 — так, HOMM навмисно ні). Окремої задачі й зміни очікувань немає |
| ранг 0–10 у схемах заклять | плюс нові місця конструктора: ціни мани, здоров'я й зарядів — рівно 9 чисел |
| ступені лише для рятунків | їх потребує й блок `check` власних механік (дві гілки) |
| — | оплата кампанії діє на всі закляття; focus-закляття мають бути поза нею (шов 7) |

## Таблиця розподілу

| Механіка | Шар | Стан у коді |
|---|---|---|
| Бюджет дій і вартість дії | ядро | є: `B/economy/`; `combat.actionRules` ще не дає жодна база, `pf2e` буде першою |
| Вердикт зі ступенями і наслідок для шкоди | ядро, вужче | атака має чотири виходи; рятунок бінарний: `B/spell/cast/outcome/save.ts:194-204`, `B/spell/zones/fire.ts:235,240-255`, `B/maneuvers/fire-burst.ts:132`. Умова `saveResult { byAtLeast }` уже читає запас, але не зсув від натуральних 20/1 |
| Межі схем із маніфесту | ядро | немає; літерали: шов 3 |
| Словники навичок і типів шкоди | ядро | навички: `vocab.skills` і `sheet.skills` бази є, та UI й схеми ядра читають об'єднання `SKILL_KEYS`; типи шкоди — константа `lib/constants/battle/damage.ts` |
| Перегляд рятунку на клієнті | ядро | слоти атаки й листа є, рядка журналу рятунку від системи немає |
| Пом'якшення шкоди системою | ядро | є для зброї (`combat.damage`) і закляття (`magic.soakSpellDamage`); решта джерел знає лише відсотки ядра |
| Кидок d20 проти DC/AC | спільне | `D/dice/roll-d20.ts`, `D/dice/roll-mods.ts`; споживач лише d20 |
| Шість атрибутів, модифікатор | ядро на час епіку | рішення власника 4 |
| Рятунки, слоти заклять | система → спільне у хвилі 2 | форму визначить другий споживач |
| Пласкі опори, штраф повторних атак, dying, focus і hero points | система | не виконує жодна наявна система |

## Спільний шар

**Розташування:** `systems/_shared/{rules,server,ui,hooks}/<родина>/`, перша родина — `d20roll`. Другий сегмент шляху мусить бути шаром: так його читають `layerOfFile` (`scripts/shared/system-core-roots.mjs`), `eslint.config.mjs` і `scripts/shared/ui-layers.mjs`.

**Напрямок імпортів:** система → `_shared` → входи кіта ядра. Заборонено: ядро → `_shared`; `_shared` → будь-яка система; система → система.

**Зміни інструментів:**
1. `scripts/shared/systems-index.ts` і `lib/__tests__/system-contract.test.ts`: `_shared` не є системою (без `meta.ts`, без кореня).
2. `scripts/shared/system-requires.mjs` (`foreignSystemGroup`): `_shared` не «чужа» для систем; для самої `_shared` чужі всі системи.
3. `eslint.config.mjs`: зона `shared/zone` — `@/systems/_shared/**` заборонено всюди поза `systems/`, включно з `SYSTEM_ROOTS`. Без baseline.
4. `R/__tests__/eslint-isolation.test.ts`: випадки на обидва напрямки.
5. Новий `lib/__tests__/shared-layer.test.ts` (у `RATCHET_TESTS`): 0 імпортів ядра поза кітом; кожен модуль має споживача серед систем; `_shared` не оголошує i18n-namespace.

**Ratchet:** `ratchets/shared-single-consumer.json` — модулі з одним споживачем; лише зменшується. Стартує з двох файлів і стає `[]` наприкінці хвилі 2.

**Переїзд (лише `git mv` і шляхи імпорту):** `D/dice/roll-d20.ts` і `D/dice/roll-mods.ts` → `systems/_shared/rules/d20roll/`. `damage-roll-mods.ts`, рятунки, перевірки, вправність, концентрація й `magic/*` лишаються в d20.

## Шви ядра

Усі необов'язкові; відсутній хук = нинішня поведінка.

### 1. Економіка дій: чотири доробки

**а) Втрата частини дій.** Нині `EconomyReset.lost` забирає весь бюджет, а slowed 1 має забрати одну дію з трьох.

```ts
interface EconomyReset { …; take?: number }        // одиниць `main` забрати на початку ходу, не нижче 0
turn.actionsLost?(p: BattleParticipant, rules: Ruleset): number;   // R/types/turn.ts
```

`turn-flags.ts` передає `take`; додаткова дія (quickened) спершу додається, потім діє втрата. `coreEconomy`: `take ≥ 1` = втрачена дія. Зменшення значення stunned на втрачене робить сама система в тиках станів.

**б) Залишок руху.** Нині куплений рух можна продовжити після удару; у PF2e крок не ділиться іншою дією. Поле лише для бази: `actionRules.moveRest?: 'keep' | 'lose'`, типово `keep`. За `lose` будь-яка інша оплачена дія закриває куплені, але не пройдені клітинки. **Не** через `movementOver`: він викуповує ще й усі майбутні рухи.

**в) «Свої дії» починаються з дій бази.** Розділ `actionBudgets` типово має 1 дію й 1 бонусну (`ACTION_BUDGETS_DEFAULTS`), тож у системі з трьома діями перемикання на «свої» мовчки забрало б дві.
- `ownFromBase(rules)`: перехід на `mode: 'own'` з незайманого розділу копіює `combat.actionRules` бази; без них — нинішні типові.
- Екран у режимі системи показує дії бази, а не типові розділу (`useActionBudgets`: `attacksOf(section)` → `actionRulesOf`).
- `lib/utils/rules/presets/offered.ts`: набори з трьома діями не пропонуються, коли база має `actionRules`.

**г) Темп балансу.** `attacksPerTurn` (`B/balance/pace.ts`) для своїх дій = `attacksOf(свої) / attacksOf(база)`, без `actionRules` дільник 1. Інакше кампанія з тими самими трьома діями дала б ворогам HP ×3.

### 2. Ступені — `combat.degree?` і `combat.saves.verdict?`

```ts
type Degree = 0 | 1 | 2 | 3;     // крит. провал, провал, успіх, крит. успіх
combat.degree?(input: { total: number; target: number; natural: number | null; rules: Ruleset }): Degree;

interface SaveVerdict {
    success: boolean;            // для місць «накласти/пропустити»
    damageFactor: number;        // множник лише шкоди
    degree?: Degree;
    line?: LogLine;              // замість battleActions.spell.save
}
// B/saves/verdict.ts
saveVerdictOf(rules)(input: { result: SaveRollResult; onSuccess: 'none' | 'half' | 'full'; target; rules }): SaveVerdict
```

- Викликають усі три місця з таблиці й `resolveSaveOutcome`; без хука — нинішня таблиця разом з `evasion.factor`.
- `damageFactor > 1` множить лише шкоду, не решту кинутих ефектів. Легендарний опір перераховує вердикт.
- Умова `saveResult` отримує `degree?`; `saveResolved` і запис рятунку теж. `byAtLeast` лишається.
- **Блок `check` механік:** необов'язкові гілки `criticalSuccess`, `criticalFailure`; порожня критична гілка = звичайна. Їх обирає `combat.degree`; без хука вони не спрацьовують, а редактор їх не показує. Торкається: схема й редактор, вікно кидка, превью й шанси (`previewOdds`), картка книги правил, перевірка файлу обміну, `rules.propose-mechanic`.

### 3. Межі — `limits?`

```ts
interface SystemLimits {
    spellRank?: { min: number; max: number };
    dc?: { min: number; max: number };
    unitLevel?: { min: number; max: number };
    actionAmount?: { max: number };
}
systemLimitsOf(rules)                          // R/limits.ts; ім'я limitsOf зайняте тарифами
assertWithinSystemLimits(rules, kind, value)   // 422 LIMIT_EXCEEDED { kind, min, max }
```

- Статичні Zod-схеми розширюються до конверта (ранг 0–10, DC 1–60, рівень −1…30), нинішні межі стають типовими для кожного місця. Перевірка — на записі; збережене заднім числом не перевіряється.
- **Ранг:** `lib/constants/spells/spells.ts:11`, `lib/schemas/content/{spells,units}.ts`, `lib/schemas/battle/battles.ts:216,275,287`, `lib/schemas/characters/out-of-combat.ts:137`, `lib/utils/abilities/schema/{triggers,flags/*,effects/{spell-slot,modifier}}.ts`, `lib/utils/spells/model/**`, `SlotLevel` (`B/view/dock/slots.ts:35`), `maxSlotLevel ?? 9`.
- **Ранг у конструкторі:** `byLevel` (`lib/utils/rules/magic-layers/schema.ts:23`) приймає 9 або 10 чисел; `roll.fromLevel` до 10. Збережені 9 лишаються як є. Для системи з рангом 10 бракуюча ціна дочитується з типових, форма малює рядків стільки, скільки рангів. Перехід ресурсу (`magic-layers/convert/`) рахує силу слота 10-го рангу тією самою ціною.
- **DC і рівень:** `lib/schemas/content/units.ts:135,152,184,228`, `lib/schemas/maps/battle-map-config.ts:98`.
- Форми беруть межі з `useSystemLimits()` (`lib/hooks/systems`).

### 4. Словники — навички й типи шкоди

```ts
vocab.skillPattern?: string;     // відкриті ключі, напр. 'lore:<slug>'
vocab.damageTypes?: { id: string; family?: 'physical'; fx?: FxElement; label: string }[];
damageTypesOf(system); isPhysicalType(system, id); skillAbilityOf(system, id)
```

- **Навички:** списки в UI ядра й форми читають `sheet.skills` системи кампанії, а не `SKILL_KEYS` (`CharacterSkillsSection.tsx:77`, `lib/constants/characters/skill-levels.ts`, варіанти в `lib/utils/abilities/registry/effects/{static,flags/kit,hp/push-dot-fields}.ts`). Об'єднання лишається для схем збережених даних, туди ж додається `skillPattern`. `ABILITY_OF` (`R/skill-keys.ts`) бере першу систему за id: однакова навичка у двох системах мусить резолвитися за системою.
- **Типи шкоди:** `DAMAGE_ELEMENT_OPTIONS` стає словником d20 із тими самими id і порядком; wfrp оголошує свої літерали. Пікери (юніт, мапа, місцевість, шаблони вмінь) читають `damageTypesOf`; `B/resistance/match.ts` і `B/damage/breakdown-helpers.ts` — `isPhysicalType`; enum небезпек (`lib/schemas/battle/battles.ts:111`) → рядок + перевірка на записі.
- Жоден id не зникає й не перейменовується.

### 5. Пом'якшення шкоди — `combat.mitigate?`

```ts
type DamageSource = 'ability' | 'zone' | 'dot' | 'hazard' | 'pending' | 'rider' | 'thorns' | 'extra';
combat.mitigate?(input: {
    target: BattleParticipant; amount: number; damageType?: string;
    source: DamageSource; attacker?: BattleParticipant; rules: Ruleset; rng: Rng;
}): MitigateResult | undefined;
mitigateBySystem(input): { amount: number; steps: DamageStep[] }   // B/damage/system-mitigate.ts
```

- Виклик після відсоткового `applyResistance` і перед `applyRawDamage`: `lib/utils/abilities/registry/effects/hp/hp.ts` (покриває й зони), `B/turn/effects.ts`, `B/grid/obstacles/hazard.ts`, `B/spell/pending-hits.ts`, `B/attack/process/hit/{damage,rider,thorns}.ts`, `B/attack/process/miss.ts`, `B/damage/resisted-ability-damage.ts`.
- `combat.damage` і `magic.soakSpellDamage` лишаються; зведення в один шов — після хвилі 2.
- Слабкість PF2e збільшує шкоду, тож результат може бути більшим за `amount`.

### 6. Перегляд рятунку на клієнті

Журнал (закляття й `zoneSave`) пише `verdict.line`, якщо він є; `SystemUi.ActionResult` отримує `saves: { targetId, success, degree? }[]`. Нових UI-слотів немає.

### 7. Закляття поза оплатою кампанії

```ts
magic.ownPay?(spell: { id: string; level: number; casting?: … }): RuleSystemMagicResource | undefined;
```

`castResourceOf(rules, caster)` (`B/spell/pay/resource.ts`, ≈17 місць виклику) отримує закляття: якщо база повернула власний ресурс, шар кампанії (мана, копії, здоров'я, шкала, без оплати) і нестача здоров'ям його не чіпають. Кидок кампанії на такі закляття діє, як на решту. Перехід ресурсу їх пропускає. Без хука — як зараз.

## Фікстура і тест-кейси

`d6pool` отримує: `actionRules` (`main` 2, рух 1, `moveRest: 'lose'`), `actionUses`, `turn.actionsLost`; `degree` і `saves.verdict` (0 / ½ / ×2); `limits { spellRank 0–3, dc 1–12, unitLevel 0–10, actionAmount 2 }`; `vocab.skills` + `skillPattern`, `vocab.damageTypes`; `combat.mitigate` (−1); `magic.ownPay` для одного закляття. Якщо `actionRules` ламають наявні d6pool-тести, нові поля йдуть в окремий варіант фікстури, а не в правку очікувань.

| Тест | Кейси |
|---|---|
| `B/economy/__tests__/base-rules.test.ts` | дії бази без розділу кампанії; дія за 2 після дії за 1 → `short`; `take 1` лишає 1 з 2, `take 5` → 0; додаткова дія + втрата; `moveRest: 'lose'` закриває залишок після удару, за `keep` він лишається; `lib/__tests__/economy-parity` без змін |
| `lib/utils/rules/action-budgets/__tests__/own-from-base.test.ts` | перехід на «свої» копіює дії бази; d20 — нинішні типові; пресет трьох дій не пропонується базі з діями; темп: свої = бази → 1, удвічі більше → 2, d20 із трьома → 3 |
| `B/saves/__tests__/verdict.test.ts` | без хука `none/half/full` × успіх/провал дорівнює нинішній таблиці; evasion; легендарний опір перераховує; `damageFactor 2` множить лише шкоду; `degree` в умові й події |
| `lib/utils/abilities/**/check-degrees.test.ts` | чотири гілки за хуком; порожня критична = звичайна; база без хука критичних гілок не запускає; `previewOdds` у сумі 100 % |
| `R/__tests__/limits.test.ts` | типові = нинішні літерали; d6pool: ранг 4 → 422; збережене поза межею читається; `magicLayers` із 9 цінами читається без змін, 10-та ціна дочитується лише системі з рангом 10 |
| `R/__tests__/vocab-dictionaries.test.ts` | навички лише системи кампанії; той самий id у двох системах; `skillPattern`; `damageTypesOf(d20)` = колишня константа за складом і порядком |
| `B/damage/__tests__/system-mitigate.test.ts` | без хука сума не змінюється для кожного джерела; d6pool −1 для кожного; збільшення; не нижче 0; крок у `damageSteps` |
| `B/spell/pay/__tests__/own-pay.test.ts` | кожна оплата кампанії × закляття з `ownPay`: платить власний ресурс, запас кампанії цілий |
| `lib/__tests__/shared-layer.test.ts`, `eslint-isolation.test.ts` | обидва напрямки заборон; `systems-index` і `system-contract` не бачать `_shared` |

Під час роботи — `pnpm test:changed`; раз наприкінці — `pnpm test:run`, `pnpm test:ratchets`, `pnpm cycles`, `pnpm lint:dirs --changed main`, `tsc`, `battle-sweep` на профілях `d20`/`homm`/`wfrp` без відмінностей.

## Критерії готовності

- Очікування наявних тестів не змінено; дифф тестів — лише шляхи двох переїжджих файлів і нові випадки.
- Кампанії d20, HOMM і Warhammer зі своїми діями, маною й механіками грають як до хвилі.
- Ratchet-файли не ростуть; виняток — два стартові записи `shared-single-consumer.json`.
- У ядрі немає назви нової системи; кожен хук має рядок у таблиці `docs/architecture/rule-systems.md`; там же розділ «Спільний шар»; оновлено `battle.md`, `balance.md`, `STATUS.md`.

## Поза хвилею

- Код `systems/pf2e`; шість атрибутів і решта d20-словника ядра.
- Ціна на вибір гравця (1–3 дії), вільна дія кнопкою, друга реакція — спека хвилі 2, разом з UI.
- Ранги вправності замість 0/0.5/1/2 — хвиля 4.
- Зміни БД: жодних.

## Рішення власника (24.12.2026) і їхній стан

1. База: після злиття аудиту — виконано. Гілка `feat/orc-2e-wave1` від локального main (рішення 30.12).
2. Ratchet спільного шару з двома файлами — чинне.
3. Прогалини опорів — закрито без цієї хвилі; лишився тільки шов 5.
4. Шість атрибутів у ядрі на час епіку — чинне.
5. `actionAmount` у контенті — зроблено в 2б.
6. Чотири гілки в блоці `check` — у цій хвилі (30.12).
