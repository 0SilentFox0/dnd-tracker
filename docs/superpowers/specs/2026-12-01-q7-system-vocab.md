# Q7. Словник систем із ядра — spec

Смуга Q7 плану `docs/superpowers/plans/2026-11-28-audit-fixes.md`. Джерела: звіт `docs/superpowers/research/2026-11-28-code-audit.md` §3 п.2, 3, 7 і Minor «Ядро»; зріз `research/2026-11-28-audit-slices/F1-boundary.md` I2, I3, I6, M3, M5, M6, M9; хвости Q1, Q2 і Q5 з позначкою Q7. Стан коду перевірено на `main` `0d11ec5d2` (2026-12-01). Номери рядків нижче відповідають цьому коміту.

## 1. Мета й межі

**Мета.** Ядро (усе поза `systems/`) перестає називати поняття конкретної бази чи модуля: ресурси й коди помилок wfrp, моделі контенту d20/wfrp/skilltrees, мораль і лігво, терміни магії wfrp, 5e-монстрів, лексику skill-tree. Кожне таке поняття переходить у власника (`systems/<id>/`) і доходить до ядра лише через наявні механізми: слот (`defineSlot`/`SystemData`), хук композиції (`RuleSystemDefinition`/`SystemServer`) або словник (`meta.vocab`). Сканери ratchet отримують змогу помітити новий витік.

**Поведінка не змінюється.** API-відповіді, тексти, збережені JSON, хеші знімків і шаблонів лишаються тими самими. Є два винятки, обидва внутрішні: форма тіла `PUT …/resources` і `POST …/roll` між власним клієнтом і сервером (§3.2). Публічного API для цих ендпоінтів немає. MCP і AI-інструменти ресурси не пишуть (перевірено grep `lib/ai`).

**Схема БД не змінюється.** Q7 не містить жодної DDL-міграції:
- перенос моделі між файлами `prisma/schema/**` дає порожній `prisma migrate diff`;
- ресурси wfrp лишаються під тими самими ключами в `characters.resources`;
- `moraleCap` переходить із `snapshot` у JSON `battle_participants.state`.

Якщо виконавець виявить, що крок потребує DDL, він зупиняється й повертається до цього spec. Правила тоді такі: міграція лише expand-only, `ENABLE ROW LEVEL SECURITY` для кожної нової таблиці, contract-крок окремим деплоєм.

**Поза межами:**
- колонка `battle_participants.morale`: рішення D6 хвилі 4 її залишає (див. питання 2);
- перенесення читачів моделей контенту з ядра в хуки (лише облік, §3.1);
- шов магії поза названими місцями;
- `GameClass` (див. питання 3);
- 18 тонких оболонок `app/campaigns/[id]/dm/*` (M8);
- `lib/utils/skills/progression` (модель дерева читають бій і шаблони, рішення L4c).

## 2. Поточний стан (перевірено)

| Пункт | Де зараз | Що вже є |
|---|---|---|
| Fortune/Fate/Sin | `types/characters.ts:412-416` (`CharacterResources`), `:441` (`SheetRollExtra.fortune`), `:456-472` (`SheetPercentileRollResult`), `:505-507` (`ResourcesEditBody`); `lib/schemas/out-of-combat.ts:30-34, 57-77, 103-105`; `lib/utils/characters/resources/schema.ts:26-28`, `rest.ts:62-64`; `roll-handler.ts:27, 90, 145-147, 207-210` | хуки `resources.limits`/`resources.seed` (`lib/utils/rules/systems/types.ts` ~122), wfrp — `systems/wfrp/index.ts:101-110` |
| Прихований розрізнювач | `lib/utils/characters/resources/edit.ts:16-37` (`fateMax === undefined` = «не wfrp»), єдиний виклик — `resources-handler.ts:90` | — |
| Коди помилок wfrp | `lib/constants/api-errors.ts`: ~45 кодів (55-66 кар'єри, 289-305 просування/простій/корупція, 549-583 Fortune/Fate/Momentum/бій); 27 файлів wfrp; ядро — лише `roll-handler.ts` (NO_FORTUNE/NO_FATE) і `campaign-refs.ts` (FOREIGN_CAREER) | ключі в ns `errors`; `translateErrorBody` перекладає будь-який ключ, який знає транслятор |
| Log-типи | `lib/constants/character-log.ts:3-21` (`career_set`, `career_advance`, `downtime`, `corruption`); гілки `describe-log.ts:61-74, 96-128, 155-200` | `meta.vocab.characterLogTypes` (inspiration, `systems/inspiration/meta.ts:21`) |
| Моделі контенту | `core.prisma`: Skill :683, Background :804, Career :829, MainSkill :899, SkillBase :1655, BackgroundBase :1764, MainSkillBase :1787, CareerBase :1808 | `prisma/schema/systems/{skilltrees,artifactsets}.prisma`; `ContentTableMeta` (`meta.ts:65`); `contentTables` у skilltrees (MainSkill/Skill уже названо там) і artifactsets |
| Перелік видів | `lib/constants/content-kinds.ts:1-19` (статичний union), `content-tables.ts:9` (`CORE_TABLES_BEFORE_MODULES` з classes/careers/backgrounds), `bundle.ts:53-62` (`CORE_MODELS` з careers/backgrounds), `system-ratchet.ts:246` (`SCHEMA_FILES` = лише core), `:331` (`MODULE_MODELS` вручну) | `meta.contentKinds` у d20/wfrp/skilltrees; ресурси CRUD уже в `systems/*/server/content/` |
| Читачі моделей у ядрі | `reference-data.ts` 3, `campaign-refs.ts` 3, `content/import/export.ts` 4, `dashboard.ts` 2, `read-skills-list.ts` 2, `assistant/reads/reference.ts` 2, ще 6 файлів по 1, 5 `page.tsx`, ~15 скриптів | — |
| Кіт | `lib/utils/battle/kit`, `lib/server/systems/kit` відсутні; ~401 різний шлях ядра з `systems/**` (84 під `@/lib/utils/battle/*`) | ESLint `ui-layers/zone` для UI |
| moraleCap | `types/battle.ts:257-258`; `split-participant.ts:161-167` (легасі `abilities.moraleCap`); `moraleCapOf` (`lib/utils/abilities/build/morale-stat.ts:3`, `?? 3`); писарі `from-character/stats.ts:188`, `from-unit.ts:282`, `systems/morale/rules/cap.ts` | `registerD20Ext` (`systems/d20/rules/state.ts:24`), `upgradeState` + `backfill-d20-ext-state` |
| Лігво | `systems/lair/rules/state.ts:44-62` (`legacyLair`, `resistSpentOf`), `:81` `upgradeLairState` не зареєстровано | лічильники `legacyBattleData`/`legacyMoraleCap` (`scripts/db/lib/battle-state-plan.ts:158-205`) |
| `hpTerm` | `types.ts:82` `'hp' \| 'wounds'`, 11 споживачів у `components/battle/**` і `DmCharacterCard.tsx:63` | — |
| `percentile` | `roll-handler.ts:27`, `types/characters.ts:461`; `flows/percentile-input.ts:20-37` (`castPreviewOf` → `channelTarget`, `channelled`, `armourSl`); `spell/cast/prepare-cast-test.ts:45-135` (`avertMiscast`, `overcast`, `slBonus`) | `magic.tested` |
| Слоти заклять у ядрі | `spell/slot.ts:57-68` `slotKeyFor` (виклик `counter-window/deps.ts:66-71`); `MyTurnControls.tsx:148-152` | `magic.resource` (`types-magic.ts:268`) |
| 5e-монстр | `isMonster5e` (`lib/utils/units/monster.ts:21`): `from-unit.ts:34, 53, 264, 332`, `balance/stats.ts:34, 227` | — |
| HeroProgress | `lib/server/systems/types.ts:100-108` (`levels`, `magicMainSkillIds`); виробник skilltrees, споживач `systems/d20/server/balance.ts:12-20` | `declare module`-розширення (`D20ParticipantState`) |
| Інше | `eslint.config.mjs:184` `D20_PRESETS` літералом; `lib/utils/rules/registry.ts:16-36` статична копія `MECHANIC_REGISTRY`; `systems/wfrp/rules/rules-preset.ts:33-42` вимикає секції d20-аддонів; 2 тести `systems/wfrp/__tests__` імпортують `@/systems/d20/**`; `systems/unitstacks` — TODO, гейт стеків не знайдено як один шов | — |

Уже закрито раніше: d20-ключі i18n у ядрі (Q0.4, лишився `scripts/loadtest/battle.js:156`), `d20-rider`/`weapon-mastery` (Q5.3), `damageModel`-літерали (Q5.3), balance без чужого ext (Q5.2), дефолти d20 у `defaults.ts` (M6 у частині секцій уже в core-only, лишився `MECHANIC_REGISTRY`).

## 3. Дизайн

### 3.1 Моделі контенту й перелік видів (I3)

- **Файли схеми.** Моделі й їхні `*Base` переходять так:
  - `Career`, `CareerBase` → `prisma/schema/systems/wfrp.prisma`;
  - `Background`, `BackgroundBase` → `prisma/schema/systems/d20.prisma`;
  - `Skill`, `SkillBase`, `MainSkill`, `MainSkillBase` → `prisma/schema/systems/skilltrees.prisma`.

  `*Base` переносяться у маркер-блок `scripts/db/gen-base-models.ts` у файлі власника; генератор знаходить файл за джерельною моделлю. Зворотні relation-поля (`Campaign.careers`, `Character.background`, `SpellGroup`/`Spell` ↔ `Skill`) **лишаються** в `core.prisma`. Їхнє видалення дало б новий FK-дрейф, як у `skill_trees`.

  Приймання: `pnpm exec prisma migrate diff --from-schema-datamodel <core.prisma+systems до> --to-schema-datamodel prisma/schema --script` порожній. Порівнюється стан «до» (git `main`) зі станом «після» обома шляхами datamodel, а не з БД, бо в БД є відомий дрейф 14 FK. Крім того, `prisma generate` без змін у згенерованих типах (diff `node_modules/.prisma/client/index.d.ts` до/після порожній).
- **meta.** d20 отримує `contentTables.backgrounds` (`model: 'Background'`, `delegate: 'background'`, `kind: 'backgrounds'`), wfrp — `contentTables.careers`. Значення `order` і `detach` такі, що повний порядок таблиць лишається тим самим. Порядок пінить тест: знімок порядку з `main` = порядок після переносу.
- **Похідні переліки.** Нижче вручну зібрані переліки та звідки кожен тепер виводиться:
  - `CONTENT_KINDS`/`ContentKind`: згенерований блок `pnpm systems:index`, `CORE_CONTENT_KINDS` + `meta.contentKinds` у стабільному порядку. Порядок пінить тест на рівність із поточним масивом.
  - `CORE_TABLES_BEFORE_MODULES`: без `careers`/`backgrounds`, вони приходять з `MODULE_CONTENT_TABLES`.
  - `CORE_MODELS` у `bundle.ts`: без careers/backgrounds, бере таблиці з meta.
  - `MODULE_MODELS` у `system-ratchet.ts`: з `meta.contentTables`.
  - `SCHEMA_FILES`: `core.prisma` + `systems/*.prisma`.
- **Облік читачів.** Після того як career/background потраплять у `MODULE_MODELS`, `countModuleModelAccess` почне бачити наявні прямі читання з ядра (~25 у коді + скрипти). Це не новий витік, а видимість уже наявного. Знімок пишеться з `--allow-growth "Q7: моделі wfrp/d20 стали видимими сканеру"` (питання 4). Читачі, для яких хук уже є, переводяться в тій самій частині й зменшують це число: `campaign-refs.ts` → `SystemServer.contentRefs` (разом із `FOREIGN_CAREER`), `bundle.ts`. Решту читачів залишаємо в baseline.
- **`classes`/`GameClass`** лишаються в `core.prisma` і в `CORE_TABLES_*` (питання 3).

### 3.2 Ресурси й тест листа wfrp (I2, ч.1)

- **Сховище не змінюється.** `characters.resources` зберігає `fortune`, `fate` і `sin` на верхньому рівні JSON, як і зараз. Міграції даних немає.
- **Пули.** `RuleSystemDefinition.resources` отримує `pools: ResourcePoolSpec[]`. Хук `limits` видаляється, `seed` лишається.

  ```ts
  type ResourcePoolSpec = {
    key: string;                         // ключ у characters.resources
    label: TextRef;
    bound: number;                       // статична межа тіла запиту: вище → 400, як нинішній Zod max
    max: (row: CharacterRow) => number | undefined;  // межа обрізання; undefined = без межі
    editableBy: 'dm' | 'owner';
    onReset?: 'max' | 'keep' | 'drop';   // що робить «скинути ресурси»
    keepOnRest: boolean;
  };
  ```

  Значення wfrp: `fortune` (`max` = `fortuneMax(c)`, `onReset: 'max'`), `fate` (`max` = `c.fate`, `onReset: 'drop'`), `sin` (`max` 10, `editableBy: 'dm'`, `onReset: 'keep'`). Поточна поведінка лишається: Zod-межі `fortune`/`fate` 0–9 і `sin` 0–10 (вище — 400) переходять у `bound`, а обрізання до `fateMax`/`fateLimit` — у `max`.
- **Ядро.** `CharacterResources` втрачає три поля. Збережена форма `ResourcesStored = CharacterResources & PoolValues`, де `PoolValues = Record<string, number>` — значення пулів під їхніми ключами, без окремого вкладеного ключа. `resourcesSchema` (`resources/schema.ts`) пропускає числові ключі, які оголосила композиція. Валідація йде через `poolsSchema(specs)`, а не через `passthrough` без меж. `rest.ts` зберігає ключі з `keepOnRest`.

  `editResources(prev, body, { pools, slotMax })`:
  - `tempHp` пишеться, коли в композиції `resources.tempHp !== false`. Новий необов'язковий прапорець; wfrp ставить `false`, d20 нічого не ставить.
  - `reset` застосовує `onReset` кожного пулу.
  - значення пулу обмежується `[min, max(row)]`.
- **Тіло `PUT resources`**: `{ …ядрові поля, pools?: Record<string, number> }` замість `fortune/fate/sin`. Сервер перевіряє, що ключ є серед пулів композиції (інакше 422 `RESOURCE_POOL_UNKNOWN`) і що власник не пише DM-пул (403, як зараз для `sin`). Клієнт — `lib/api/characters.ts` і хук `useOutOfCombat`; компонент wfrp, що редагує пули, бере специфікацію з композиції.
- **Тест листа.** У `sheetRollSchema` гілки `kind: 'test'` поля `fortune`, `rerolls` і `critical` замінюються на `extra: SystemData`, яке парсить `system.sheetTest.parseExtra`. `SheetPercentileRollResult` переїжджає у `systems/wfrp/rules/sheet-test` як `data` результату `{ kind: 'system', data }`. `SheetRollResult` у ядрі отримує цей варіант замість `'percentile'`.

  `sheetTest.roll` повертає ще:
  - `spends: string[]` — ключі пулів, які витрачає кидок. Ядро порівнює `now[k] !== before[k]` → `'stale'` (раніше `staleFortune`/`staleFate`; ключ помилки лишається той самий, зведення в один — ні);
  - `logData` — дані для журналу. Гілка `roll-handler.ts:26-59` переходить у систему.

  `NO_FORTUNE`/`NO_FATE` кидає система. `spends.length > 0` вмикає `assertNotInActiveBattle` (раніше `!!body.fortune`).
- **Збережені журнали.** `character_logs.data` для `test` пишеться тими самими ключами (`label`, `rawRoll`, `sl`, …). Пін-тест порівнює `logData` до/після на фікстурі.

### 3.3 Коди помилок і журнал wfrp (I2, ч.2)

- **Коди.** ~45 кодів wfrp переходять із `API_ERRORS` у `systems/wfrp/constants/errors.ts` (`WFRP_ERRORS`, та сама форма `CODE: 'ns.key'`), і 27 файлів wfrp переходять на нього. `API_ERROR_PARAMS` для цих кодів переїжджають туди ж; `translateErrorBody` бере параметри з обʼєднаної таблиці `apiErrorParams()`. Таблицю збирає корінь реєстру з `SystemServer.errorParams`, щоб ядро не імпортувало систему. Тест покриття `api-errors-coverage.test.ts` розширюється на коди систем.
- **Тексти.** Ключі переходять із `errors.*` у namespace системи `wfrpErrors`, оголошений у `meta.i18n` wfrp. Старі ключі ніде не зберігаються (помилки — відповідь, не дані), тому `legacyKeys` не потрібні.

  Умова: серверний `getTranslator` має знати namespace системи. Якщо він вантажить лише core-ns, крок зупиняється, і ключі лишаються в `errors` з baseline у `system-surface` messages (питання 5). Перевіряє це перша задача частини.
- **Log-типи.** `career_set`, `career_advance`, `downtime` і `corruption` переходять у `systems/wfrp/meta.ts` `vocab.characterLogTypes` (механізм inspiration); у `CharacterLogKind` вони зникають. Гілки `describe-log.ts` для них, а також percentile-частина `test` і `advance`-undo wfrp переходять у хук композиції `characterLog.describe(kind, data) => LogLine | null`. Він читається через `ruleSystemOf(rules)`; `CharacterLogTab` уже має доступ до правил кампанії. Збережені рядки й тексти не змінюються: пін-тест прогоняє фікстури журналу до/після.
- **Сканер словника.** У `SystemMeta` з'являється `vocabTokens?: readonly string[]` — поняття бази, які ядро не повинне вимовляти. Для wfrp це `fortune`, `fate`, `corruption`, `career`, `momentum`, `miscast`, `channel`, `overcast`, `percentile`. `system-ratchet.ts` рахує збіги в коді ядра як ідентифікатори: межа слова або camelCase-частина, нечутливо до регістру, коментарі не рахуються. Baseline — новий файл `ratchets/system-vocab-exempt.json` (`{ file: count }`, лише падає, той самий `ratchet-growth`). Короткі слова (`sin`, `sl`) у токени не йдуть: забагато хибних збігів. Baseline знімається в кінці частини 3 (§4), коли вже зроблено §3.2 і §3.3, щоб у ньому не було того, що прибрали.

### 3.4 Бойові шви (I2 залишок, п.7, M3, M5, хвости Q1/Q5)

- **moraleCap → `ext.morale.cap`.**
  - `systems/morale` реєструє `registerD20Ext({ key: 'morale', … })` з полем `cap`. `combatStats.moraleCap` зникає з `BattleParticipantCombatStats`.
  - `moraleCapPart` пише в ext.
  - Писарі ядра `from-character/stats.ts:188` і `from-unit.ts:282` ставлять зараз `0`. Вони перестають писати поле: відсутній ext = «модуля нема».
  - `moraleCapOf` переїжджає в `systems/morale/rules`, а ядровий виклик у `abilities/build/morale-stat.ts` іде через хук, який уже дає мораль.
  - **Значення без змін:** без модуля моралі зараз 0 (писар) або `?? 3` (читач без поля). Тест пінить `moraleCapOf` для трьох випадків: модуль увімкнено, вимкнено, легасі-знімок.
  - Збережена мораль `battle_participants.morale` лишається колонкою (D6, питання 2).
- **Легасі moraleCap.** `upgradeD20State` (`state.ts:96`) отримує legacy-читання. Якщо `ext.morale` відсутній, а знімок має `combatStats.moraleCap` або `abilities.moraleCap`, ext заповнюється з нього. Так легасі-читання переходить із `split-participant.ts:161-167` (ядро) у `systems/morale`, де живе до contract-кроку.

  Бекфіл-скрипт `scripts/archive/db/backfill-morale-cap-ext.ts` (dry-run типово, `--apply`) переносить значення в `state` активних і призупинених боїв. Він іде за зразком `backfill-d20-ext-state`, пише лише `state`, `snapshot`/`snapshotHash` не чіпає.

  `active-battles-report` рахує `legacyMoraleCap` і в `state`, і в `battle_snapshots` незавершених боїв: відкат повертає стару форму.
- **Лігво.** `upgradeLairState` реєструється в тому самому `upgradeState`. `resistSpentOf` читає `legendary.resistSpent ?? ext.lair.resistSpent ?? 0`; чи живе `resistSpent` у `ext.lair`, перевіряє перша задача.

  Fallback `legacyLair` і legacy-гілка `resistSpentOf` видаляються, лише якщо прод-звіт показує `legacyBattleData.lair = 0`, `legacyMoraleCap = 0` і 0 рядків з `battleData.lair.resistSpent` без `legendary.resistSpent`. Для останнього звіт отримує новий лічильник `legacyResistSpent`. Інакше fallback-и лишаються в `systems/{lair,morale}` з умовою в коментарі (питання 6).

  `battle.md:441` («постійний fallback, бо snapshot не переписується») оновлюється. Завершені бої лігво не читають; це перевіряє grep читачів `lairStateOf` поза активним боєм.
- **`hpTerm` → `progression.hpLabel: { short: TextRef; long: TextRef }`.** Значення беруться з тих самих ключів, які зараз обирає `hpTerm`. 11 споживачів читають `hpLabel` через `useBattleRules`. Тип `'hp' | 'wounds'` видаляється. Тексти не змінюються: снапшот-тест рендеру на d20 і wfrp.
- **Шов магії.**
  - `magic.resource` отримує `slotKeyFor(caster, level): string | undefined` і `hasAvailable(caster): boolean`. d20 реалізує їх тілом нинішніх `spell/slot.ts:57-68` і `MyTurnControls.tsx:148-152`; ці функції переходять у `systems/d20/rules/magic`. `counter-window/deps.ts` і `MyTurnControls` питають хук, а база без `resource` дає `undefined`/`false`, як зараз d6pool.
  - `castPreviewOf` (`flows/percentile-input.ts`) повертає `SystemData`. Тип і рендер прев'ю живуть у wfrp: `SystemBattleUi.castPreview` уже читає UI wfrp. `parsePercentileField` переходить у `systems/wfrp/rules/percentile`. Файл ядра видаляється, реекспорт із `flows/index.ts` знімається.
  - У `spell/cast/prepare-cast-test.ts`, `cast-test.ts`, `state.ts` і `projectiles.ts` поля `percentile`, `avertMiscast`, `overcast`/`overcastDamage`, `slBonus` перейменовуються на нейтральні: `testRoll`, `avert`, `extension`/`extensionDamage`, `degreeBonus`. Сам тип лишається в контракті `magic.tested`, бо ядро передає ці поля й не читає їх.

    Перейменування поля збереженого стану (`overcastDamage` у стані касту на сцені) потребує легасі-читання. Тому `overcastDamage` у збереженій формі **не перейменовується**: перейменовується лише TS-ідентифікатор, з коментарем про збережений ключ.
- **5e-монстр.**
  - `isMonster5e(unit)` замінюється хуком `participant.unitStatblock?(unit): boolean`. d20 реалізує його як `cr != null`; база без хука дає `false`.
  - Копіювання `cr` у `from-unit.ts:264` переходить у `fromUnit`-частину d20.
  - `balance/stats.ts:34, 227` отримує прапорець через параметр від d20-балансу (`systems/d20/server/balance.ts` уже викликає `getCharacterStats`).
  - `lib/utils/units/monster.ts` лишається в ядрі. Це спільний парсер statblock для імпорту; перейменування — лише якщо інших 5e-термінів у ньому немає (перевіряє задача).
- **HeroProgress.**
  - `lib/server/systems/types.ts` оголошує порожній `interface HeroProgress {}`.
  - `systems/d20/rules/public.ts` розширює його через `declare module`: `levels`, `magicMainSkillIds`. Це той самий патерн, що й `D20ParticipantState`.
  - `systems/skilltrees` пише ці поля. Ядро форму не знає.
  - `getCharacterStats` лишається з параметром `magicMainSkillIds`, бо це вхід балансу d20 і викликає його d20. Перенос `balance/stats.ts` у d20 — не Q7.
- **M3.** `systems/wfrp/rules/rules-preset.ts:33-42` більше не називає `morale`, `deathSaves`, `outOfCombat.inspiration`. Ці секції на wfrp не ставляться, і `validateSections` їх і так ігнорує. Пін-тест: `parseRules(WFRP_RULES)` дає ту саму ефективну форму.
- **M6.** `MECHANIC_REGISTRY` (`lib/utils/rules/registry.ts:16-36`) стає згенерованим блоком `systems:index` з `mechanicRegistryOf(allSections())`. Ручна копія видаляється, тест рівності лишається.
- **unitstacks.** Перша задача частини шукає гейт стеків (`scale-units`, `participant.count`). Якщо це один шов, його виносять у `systems/unitstacks` хуком `participant.fromUnit` або `turn.actGates`. Якщо шов розмазаний (>3 місць), TODO лишається з переліком місць у `index.ts` і записом у хвостах.

### 3.5 Кіт ядра для систем (I6)

- **Барелі.** `lib/utils/battle/kit/index.ts` для логіки бою та `lib/server/systems/kit/index.ts` для серверних утиліт (run-mutation, store, errors, content). До кіта йде не все, а те, що системи імпортують найчастіше: `pipeline/run-battle-mutation`, `store`, `log/lines`, `common/control`, `modes/engine` та решта шляхів, які імпортують ≥3 системи. Список складає задача за grep.
- **Ratchet.** Тест `lib/__tests__/system-core-imports.test.ts` разом із `--write` у `system-ratchet.ts` рахує імпорти з `systems/**/{rules,server}/**` (не тести) у ядро поза дозволеними коренями: `kit`, `lib/utils/common`, `lib/utils/rules/systems`, `lib/server/systems/types`, `types/*`, `lib/constants/*`. Baseline зберігається в `ratchets/system-core-imports-exempt.json` (`{ file: count }`), лише падає.

  Стартовий baseline знімається **після** переводу на кіт усіх систем, а не до нього. Ціль: ≤ половини з ~401 шляху. ESLint-правило не додається: ratchet-тест достатній і не ламає тести.
- **Цикли.** Барель, що реекспортує рушій, може створити цикл. `pnpm cycles` після кожного переведеного модуля; кіт реекспортує конкретні імена (`export { x } from`), а не `export *`.
- **Тести wfrp → d20.** 2 тести `systems/wfrp/__tests__/**`, що імпортують `@/systems/d20/**`, переїжджають у `lib/__tests__/cross-system/`. Це хвіст Q5.
- **`D20_PRESETS`** (`eslint.config.mjs:184`) стає згенерованим блоком `systems:index`: база `d20` + пресети з `preset.base === 'd20'`.

## 4. Частини й порядок

Кожна частина — окрема сесія Sonnet-виконавців. Робота йде в гілці від локального `main` у worktree `../dnd-tracker-q7`, гілка `refactor/q7-system-vocab`; частини — послідовні коміти однієї гілки, мердж — після частини 5. Якщо власник захоче мерджити поштучно — після кожної частини.

| # | Частина | Залежності й конфлікти |
|---|---|---|
| 1 | Моделі контенту й перелік видів (§3.1) + M6 + `D20_PRESETS` | незалежна; `scripts/shared` (ratchet) може зачепити Q6 — rebase |
| 2 | Ресурси й тест листа (§3.2) | після 1 (`campaign-refs`); зачіпає `lib/server/characters/core` — сусідить із Q6.2 (`characters/operations/patch.ts`), файли не перетинаються |
| 3 | Коди помилок, журнал, сканер словника (§3.3) | після 2 (`roll-handler` кидає вже системні коди) |
| 4 | Бойові шви (§3.4) | **після мерджу Q4** (11 споживачів `hpTerm` у `components/battle/**` — зона Q4); прод-звіт перед видаленням fallback-ів |
| 5 | Кіт і ratchet імпортів (§3.5) | останньою: чіпає імпорти в усіх `systems/**`, після неї інші смуги в systems роблять rebase |

**Деплой.** Схема не змінюється, тому деплой звичайний, без `migrate deploy`-кроку. Порядок після мерджу:

1. Push і деплой. Читання легасі-форми (upgrade-on-read у `systems/morale` і `systems/lair`) працює одразу.
2. `pnpm exec tsx scripts/archive/db/backfill-morale-cap-ext.ts` на проді: спершу dry-run, `--apply` лише після «так».
3. `active-battles-report` на проді.
4. Якщо всі три лічильники = 0, окремий коміт видаляє legacy-читання (частина 4, остання задача). Якщо ні, читання лишаються в системах, а в STATUS записується умова.

**Відкат.** Код до Q7 читає `combatStats.moraleCap` зі знімка. Учасники, записані після Q7, його не мають, тож старий код дасть `moraleCap ?? 3` замість значення з ext. Тому відкат з частини 4 — лише без активних боїв (`active-battles-report --expect-idle`), як для L4a/L4b. Решта частин відкочується вільно.

## 5. Тестування й приймання

- Пін-тести, обов'язкові для кожної частини:
  - порядок таблиць і `CONTENT_KINDS` до/після;
  - порожній `migrate diff` (скрипт у тесті або в кроці гейтів);
  - `logData` тесту листа і `describeCharacterLog` на фікстурах;
  - `editResources` (наявні тести `edit-fate`, `edit-fortune`, `sin`, `edit-charges` переводяться на `pools`, а очікувані значення не змінюються);
  - `moraleCapOf` для трьох випадків;
  - ефективні правила `WFRP_RULES`;
  - рендер HP-підпису на d20/wfrp.
- Гейти смуги: `tsc`, `cycles`, `lint:dirs --changed main`, один повний `pnpm test:run`, `system-contract` і `d6pool-battle` зелені. Перевіряються ratchet-и: `system-surface` (код, schema, messages) знижується або росте лише на `--allow-growth` з §3.1, `system-vocab` і `system-core-imports` — нові baseline.
- Фінальне ревʼю Opus на весь diff; `/simplify` одним агентом.
- Live-run (Sonnet, `next build && next start`, prodcopy):
  - wfrp: тест листа з Fortune і з Fate, редагування ресурсів DM/власником (sin лише DM), журнал персонажа з `career_set`/`corruption`, каст із прев'ю, помилка `NO_FORTUNE` українською й англійською;
  - d20 HoMM: бій з моралью (cap), лігво (опір), контр-закляття (вибір слота), підпис HP;
  - DM: сторінки classes/backgrounds/careers/skills, копіювання контенту між кампаніями, імпорт шаблону.

## 6. Ризики

- **Порядок таблиць у шаблонах.** Зміна порядку ламає імпорт пакетів через FK-порядок. Захищає пін-тест і порівняння хешів `template bundle` до/після на SRD та Grim.
- **Транслятор сервера** може не знати namespace системи. Перевірка — перша задача частини 3; є запасний варіант (питання 5).
- **Ріст сканера в частині 1** — це видимість, а не витік. Записується в тіло коміту через `Ratchet-growth:`.
- **Цикли від барелів** у частині 5. Іменні реекспорти, `pnpm cycles` після кожного модуля.
- **Зона Q4.** Частина 4 до мерджу Q4 дасть конфлікти в `components/battle/**`.

## 7. Питання власнику (з типовими відповідями)

**Рішення власника 2026-12-01: усі типові.**

1. **Сховище ресурсів wfrp:** лишити `fortune`/`fate`/`sin` на верхньому рівні `characters.resources` без міграції даних, а ядро бачить їх лише як пули, оголошені системою. Альтернатива — переселити в `resources.pools.*` з бекфілом і подвійним читанням. *Типово: лишити, без міграції.*
2. **Колонка `battle_participants.morale`:** лишається в ядрі (D6), у `ext.morale` йде лише `cap`. *Типово: так; повний перенос — окремий епік P15.*
3. **`GameClass` (classes):** лишити в `core.prisma` — ядро читає клас у прогресії, `Character.classId` і бою. Альтернатива — перенести файл у `d20.prisma` разом із Background. *Типово: лишити, записати хвостом.*
4. **Разовий ріст `system-surface` у частині 1** через те, що сканер почав бачити читання career/background (~25 у коді): прийняти з `--allow-growth`. *Типово: так.*
5. **Тексти помилок wfrp** — у власний namespace `wfrpErrors`, якщо серверний транслятор його бачить; інакше лишити в `errors` під baseline. *Типово: так, з таким запасним варіантом.*
6. **Прод-звіт** `active-battles-report` (лише читання) і бекфіл `moraleCap` (`--apply`) на проді в частині 4 — за окремим «так» у момент запуску. Якщо лічильники ≠ 0, fallback-и лишаються в системах. *Типово: так, кожен запуск з окремим підтвердженням.*
7. **Мердж:** одна гілка, мердж у `main` після частини 5, з окремим «так». *Типово: так; поштучно — якщо Q3/Q4/Q6 активно мерджаться паралельно.*
8. **Частина 4 чекає мерджу Q4.** *Типово: так; якщо Q4 затягнеться, частину 4 ділимо на 4a — шви без `components/battle` — і 4b — `hpTerm` після Q4.*
