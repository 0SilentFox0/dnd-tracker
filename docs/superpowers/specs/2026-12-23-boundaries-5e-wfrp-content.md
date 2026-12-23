# Межі: 5e з ядра, wfrp на модулі, вміст у шаблони (хвиля 6 аудиту)

Дата: 2026-12-23. Статус: погоджено власником 2026-12-23 (рішення — розд. 12). План: [2026-12-23-boundaries-5e-wfrp-content.md](../plans/2026-12-23-boundaries-5e-wfrp-content.md).
Джерело: зріз S7 аудиту (S7-2, S7-5…S7-11, S7-20), S8Q-4, S8Q-5. Модель «база + модулі» — з [E2](../../archive/superpowers/specs/2026-11-11-e2-d20-homm-modules-design.md), тест «механізм чи правило» (розд. 3.1 там само) діє без змін.

Числа пораховано скриптами по дереву `fix/audit-wave-0` 2026-12-23 без тестів, якщо не сказано інше. Словник d20 — з ratchet-а хвилі 5, на момент заміру ще не закоміченого.

## 1. Мета й критерій готовності

Ядро не тлумачить жодної таблиці 5e. wfrp складається з бази й модулів. Вміст (HOMM, демо) живе в пакетах, а не в TS.

| Критерій | Зараз | Ціль |
|---|---|---|
| `system-vocab` для d20 у `lib app components types` | 2 165 входжень, 338 файлів | ≤ 1 150 після частин 3–5; 0 лише з частиною «хвіст» (розд. 8) |
| `systems/wfrp` | 566 файлів, 55,7 тис. рядків | база ≤ 30 тис. рядків; 6 модулів по 2–8 тис. |
| Імпорти «база wfrp → код модуля» | 79 (без входових файлів; fate й momentum лишаються в базі) | 0, стежить ESLint |
| Способи тримати стан модуля в бою | 4: реєстр d20, `extend` сцени, ручне читання, плоскі поля wfrp | 1: `defineModuleExt` |
| `characters/{classes,level-up}`, `spells/{spell-slots,class-slots}`, таблиці критів і CR у ядрі | ~1,8 тис. рядків | 0 |
| Адаптери 5e-компендіуму в ядрі | 44 файли, 6 986 рядків | 0; чужа система отримує 404 |
| `morale` у ядрі | 76 входжень у 35 файлах і колонка бою | 0 у коді; колонка чекає окремого DROP |
| `data/library` | 26 файлів, 12 487 рядків | видалено |
| Демо-тексти в TS | 1 385 рядків | JSON-пакет з валідацією |
| Тестова база `d6pool` | вимикає 5e-поняття явним списком (хвиля 5) | проходить `system-contract` з порожнім списком для класів, слотів, виборів і компендіуму |

Поведінка не змінюється. Доказ: golden-и до й після кожної частини (розд. 3.4), `battle-sweep` × 3 шаблони, `computeFairScaling` на закріплених числах хвилі 5.

## 2. Що перевикористовуємо

| Готове | Де | Чому не досить |
|---|---|---|
| `SystemSlot`, `defineSlot`, `SlotCodec.extend` | `lib/utils/rules/systems/slot.ts` | читає й пише `ext`, але не знає плоских старих полів |
| `registerD20Ext` | `systems/d20/rules/state.ts` | глобальний реєстр лише для d20; усі поля видно всім |
| `participant.upgradeState`, `legacyShapes` | `types-participant.ts` | досить: сюди йдуть оновлення старих форм |
| `composeParts`, `defineAddon` (масиви зливаються, скаляри через `claims`) | `lib/utils/rules/systems/compose.ts` | немає місця для власних гачків wfrp |
| `characteristicsColumns`, `STORED_COLUMN` | `stored-columns.ts` | лише для героїв і юнітів, не для учасника бою |
| Корені здібностей (`module-effects`, `system-flags`, `system-recipes`) і `pnpm systems:index` | `scripts/shared/systems-index.ts` | немає кореня для тригерів |
| `define-resource`, `SystemServer.{battle,operations,routes,dmPages,contentKinds}`, `noMagic` | `lib/server/systems/types.ts`, контракт бази | досить; `drafts` треба дозволити модулю |
| `readPack`, `include`, `extras` маніфесту, `template-manifest` | `scripts/templates/lib/pack.ts` | немає позначки «внутрішній пакет» |
| Скрипти з CAS і знімком для відкоту (`backfill-ext-*`, `backfill-d20-ext-state`) | `scripts/db/**` | досить, пишемо за зразком |
| `QuizDef`, `QuizShell`, `StepIndicator` | `types/quiz.ts`, `components/{quiz,common/shell}` | контракт `SystemUi.creationQuiz` додає етап 4 квізу |

Покладаємось на хвилю 5: `vocabTokens` d20 з baseline, `progression.xpFor`, `GameClass` у схемі d20, константи heroscaling і `racial-skills` у модулях, нейтральний `HeroProgress`, UI-слот інструментів учасника (lair), розширений `d6pool`.

## 3. Частина 1. Стан модулів і склад кампанії

### 3.1 `defineModuleExt` (нове, `lib/utils/rules/systems/module-ext.ts`)

```ts
export interface ModuleExt<T> {
    module: string;
    read(slot: SystemSlot | null | undefined): T | undefined;
    /** undefined прибирає запис; порожнє значення не створює слот */
    write(slot: SystemSlot | undefined, value: T | undefined): SystemSlot | undefined;
}
export function defineModuleExt<T>(
    host: Pick<SlotCodec<unknown>, 'key'>,
    module: string,
    codec: {
        parse(raw: unknown): T | undefined;
        /** Плоскі поля слота до ext: читаються, коли ext порожній, і зникають з першим записом цього модуля */
        legacy?: { fields: readonly string[]; read(data: SystemData): T | undefined };
    }
): ModuleExt<T>;
export function participantExt<T>(ext: ModuleExt<T>): {
    of(p: BattleParticipant): T | undefined;
    patch(p: BattleParticipant, value: T | undefined): Partial<BattleParticipant['battleData']>;
    with(p: BattleParticipant, value: T | undefined): BattleParticipant;
    upgrade: StateUpgrade;
};
```

- Глобального реєстру немає: модуль тримає свій кодек і чіпає лише `data.ext[module]` та власні `legacy.fields`. Решту `data` він переносить як є.
- `SlotCodec.extend` стає обгорткою над `defineModuleExt`. Сцена (`MORALE_SCENE`, `SWAP_SCENE`) не змінює форми.
- `registerD20Ext`, `D20ParticipantState` і його аугментації зникають. Шість модулів і обмін ініціативою d20 переходять на власні кодеки. Масові оновлення йдуть через наявний список `participant.upgradeState`.
- **База зберігає чуже.** `wfrpStateData` сьогодні переписує `data` лише відомими полями. Після переїзду поля `frenzy` в модуль база стерла б його ще до першого запису модуля. Тому базовий запис переносить усі невідомі йому ключі. На це є окремий тест.

### 3.2 Публічна поверхня wfrp

База відкриває модулям чотири файли: `systems/wfrp/{rules,server,ui,hooks}/public.ts`. Один файл, як у d20, тягнув би серверний код у клієнтський граф. ESLint-правило «аддон бере з бази лише `public`» зараз зашите під d20, воно стає загальним для кожної бази з `requires`.

### 3.3 Склад: вбудовані модулі й заперечення

Знахідка, яка визначає дизайн: `initialRules` пише склад явно, тож кампанії wfrp лежать у БД і як `{ "key": "wfrp" }`, і як `{ "key": "wfrp", "modules": [] }`. Після розрізу `[]` означало б «гола база», і стара кампанія втратила б кар'єри, магію, псування.

Рішення: модуль, вирізаний з бази, позначено `builtin: true`. Він увімкнений, якщо його явно не вимкнули. Вимкнення пишеться запереченням `"-wfrpdowntime"`.

```ts
interface SystemMeta { builtin?: true; toggle?: 'free' | 'setup' | 'fixed'; /* решта без змін */ }
export const RETIRED_MODULES: readonly string[]; // зниклі id: ігноруються, а не валять увесь список
// composition(): positives(list) ∪ (builtin(base) \ negatives(list)), без RETIRED_MODULES
```

| Збережене `rules.system` | Нова збірка | Стара збірка (відкіт, стара вкладка) |
|---|---|---|
| `{key:'wfrp'}` або `modules: []` | усі вбудовані модулі | моноліт, як було |
| `modules: ['-wfrpdowntime']` | без downtime | невідомий id, список відкидається, моноліт: дані цілі |
| `modules: ['morale','unitstacks',…]` (homm) | `unitstacks` ігнорується | без змін |

- Міграції списків немає. Правило однаково читає `campaigns.rules`, закріплені `battle_scenes.rules`, версії шаблонів, експорти й бекапи. Кожен модуль можна випускати окремо.
- Відкинуто: SQL-міграція списків (не дістає бекапів, експортів і вкладок); поле `rev` у `rules.system` (секція — `strictObject`, стара збірка впала б з `RulesSystemError`); пресет `wfrp` над новою базою (перейменування ключів слотів).
- `toggle: 'fixed'` — модуль існує в коді, але перемикача немає, а PATCH з його запереченням відхиляється. Які саме модулі вмикає майстер — питання 1 до власника.

### 3.4 Фікстури старих форм (створюються до будь-якого переносу)

Журнали трьох шаблонів уже є в `lib/utils/battle/log/__tests__/fixtures/e2-golden/`.

| Фікстура | Що в ній |
|---|---|
| `lib/utils/battle/store/__tests__/fixtures/e2-legacy/homm5-participants.json` (є) | два рядки бою: колонка `morale: 1`, `snapshot.abilities.moraleCap: 3`, плоский `retaliationsUsed` |
| `systems/wfrp/__tests__/fixtures/legacy/participants-flat.json` (нова) | `battle_participants.state.system = {key:'wfrp', data:{…}}` з усіма сьогоднішніми плоскими полями |
| `…/legacy/characteristics.json` (нова) | `characters.characteristics` з `career`, `downtime`, `corruption`, `ledger[]` старих видів |
| `lib/utils/rules/systems/__tests__/fixtures/stored-systems.json` (нова) | усі форми `rules.system` з таблиці 3.3 |
| `systems/d20/__tests__/fixtures/hero-build.json` (нова) | герої SRD: один клас, мультиклас, pact-слоти, підклас з рисою, герой без класів, герой HOMM з прогресією слотів раси |

## 4. Частина 2. wfrp: база й шість модулів

### 4.1 Вердикт по групах

Кількість імпортів «база → група» пораховано без входових файлів (`index.ts`, `server/index.ts`, `ui/index.ts`, маршрути).

| Група | Файлів / рядків | База → група | Вердикт |
|---|---|---|---|
| downtime | 43 / 4,0 тис. | 6 | модуль `wfrpdowntime`, пілот; `requires: ['wfrp']`, після винесення кар'єр — ще `wfrpcareers` |
| careers | 56 / 5,5 тис. | 7 | модуль `wfrpcareers` (просування й kind `careers`); таланти лишаються в базі |
| creation | 54 / 5,3 тис. | 3 | модуль `wfrpcreation`; `requires: ['wfrp','wfrpcareers']` |
| corruption | 31 / 2,1 тис. | 17 | модуль `wfrpcorruption` |
| psychology | 19 / 2,1 тис. | 23 | модуль `wfrppsychology`; загальні перевірки `psych-test.ts` переходять у базу |
| magic | 72 / 7,7 тис. | 23 | модуль `wfrpmagic`, останній; ефекти здібностей (`condition-rules`, `resist-test`, `targetable`) переходять у базу |
| momentum | 21 / 2,0 тис. | 16 | **лишається в базі** |
| fate | 11 / 1,1 тис. | 28 | база (так і в аудиті) |

Momentum відрізняється від аудиту свідомо. Його читають 11 файлів базового бою й 3 файли магії, він є в обох редакціях (`edition.momentumModel`: `side` або `participant`), а варіанта «без нього» немає. Модуль тут дав би 16 гачків і жодної можливості вимкнути. Замість цього — тека `rules/combat/momentum/` з одним входом.

Id без дефіса, бо `MODULE_ID_RE = /^[a-z0-9]+$/`.

### 4.2 Гачки замість імпортів

Ядро дає одне порожнє місце, форму описує сам wfrp:

```ts
// lib/utils/rules/systems/types.ts
export interface SystemExtensions {}
interface RuleSystemDefinition { ext?: SystemExtensions }

// systems/wfrp/rules/extensions.ts
export interface WfrpExtensions {
    characteristicReaders?: readonly CharacteristicReader[]; // career, downtime, corruption, ledger
    foldCharacteristics?: readonly ((c: Characteristics, ctx: FoldCtx) => Characteristics)[];
    sheetParts?: readonly SheetPart[];
    attackSl?: readonly ((ctx: AttackTestCtx) => number)[];
    damageBonus?: readonly ((ctx: DamageCtx) => number)[];
    assertAction?: readonly ((ctx: ActionCtx) => void)[];
    momentumBlocked?: readonly ((p: BattleParticipant) => boolean)[];
    purchaseKinds?: readonly PurchaseKind[]; // магія додає закляття до просування
}
declare module '@/lib/utils/rules/systems/types' {
    interface SystemExtensions { wfrp?: WfrpExtensions }
}
```

| Модуль | Що підключає |
|---|---|
| downtime | читач `downtime`, `purchaseKinds` (тренування), вкладка, операції, маршрути, `describeWfrpLog` |
| careers | секція `advancement`, kind `careers`, читач `career`, `reconcile`, `dmSections`, `AdvancementTab` |
| creation | `drafts`, `creation: true`, `DraftForm` / `creationQuiz`, `RaceProfileEditor` |
| corruption | `foldCharacteristics` (мутації), `sheetParts`, ефекти таблиць, `joinGuard`, `corruption: true` |
| psychology | `attackSl`, `damageBonus`, `assertAction`, `momentumBlocked`, ходові гачки `turn.*` |
| magic | claim `magic` і прапорець `spells`, `purchaseKinds`; база отримує `noMagic` |

- Списки зливає наявний `composeParts`. Порядок частин = порядок `requires`.
- `lib/server/systems/compose.ts` забороняє аддону `drafts`. Заборона стає «слот має рівно одного власника».
- Плоскі прапорці ядра `downtime`, `corruption`, `creation` лишаються: їх ставить модуль замість бази.

### 4.3 Дані wfrp

| Сховище | Зараз | Після | Старі рядки |
|---|---|---|---|
| `characters.characteristics.{career,downtime,corruption,ledger}` | плоскі ключі | **без змін**, ключ читає й пише модуль-власник | читаються як є |
| `battle_participants.state.system.data` | плоскі поля | `data.ext.wfrppsychology` (`frenzy`, `frenzyTried`, `fear`, `compelled`, `hatredKill`, `fearTestBy`, `psychologyTested`), `data.ext.wfrpmagic` (`channelledSl`, `channelledNow`, `miscastSl`, `malignant`, `noMagicThisTurn`, `lastCast`, `dispelProgress`, `dispelRound`); решта, зокрема `sin` і `pending`, — база | `legacy.fields`; переїзд з першим записом модуля; `battle_snapshots.state` читається так само |
| `campaigns.rules.{advancement,edition,tables}` | власник `wfrp` | `advancement` належить `wfrpcareers`, шлях той самий | — |
| таблиця `careers`, колонка `races.profile` | `systems/wfrp.prisma`, ядро | `systems/wfrpcareers.prisma`; колонка на місці; SQL без змін | — |

Характеристики навмисно не йдуть в `ext`: вигода нульова, а ризик — усі листи wfrp.

Вимкнений модуль не стирає дані: ключі лишаються в JSON, `reconcile` переносить невідомі. Увімкнули назад — усе на місці.

### 4.4 Тексти, вміст, новини

- Простори `wfrpDowntime`, `wfrpCorruption`, `wfrpCareers`, `wfrpAdvancement`, `wfrpCreation`, `wfrpStory`, `wfrpMagic`, `wfrpMagicEditor` міняють лише власника в `meta.i18n`, імена й ключі ті самі. Від psychology в `battleWfrp` відділяється `wfrpPsychology`, старі ключі журналу — через `legacyKeys`.
- `gameTerms.module.<id>.{name,summary}` — 6 нових пар у `uk` і `en`.
- 14 записів `whatsNew` розходяться по модулях за темою, id не змінюються (на них дивляться прапорці перегляду).
- Маніфест `grim-d100` не змінюється: усі модулі вбудовані.

## 5. Частина 3. Герой 5e йде в `systems/d20`

Змінюється лише код. Колонки ті самі: `characters.{classes,feats,raceChoices,backgroundId,backgroundChoices,backgroundFeatPicks,spellSlots}`, `races.spellSlotProgression`, `campaigns.rules.criticals`. Це форма сховища, вона лишається ядру (E2, 3.1 п. 3), а тлумачить її база.

### 5.1 Слот «побудова героя»

```ts
// lib/utils/rules/systems/types-hero.ts
export interface RuleSystemHeroBuild {
    /** Хто дає вибори: раса, передісторія, клас, риса. Обхід, підрахунок і чистка лишаються в ядрі */
    choiceOwners(state: ChoicesState, refs: HeroRefs, opts: { level: number }): readonly ChoiceOwnerVisit[];
    resolve(input: HeroBuildInput): HeroBuild;
}
export interface HeroBuild {
    saves: readonly string[];
    spellcastingAbility: string | null;
    slots: StoredSpellSlots;
    pools: Record<string, AbilityPool>;
    abilityGroups: readonly ChoiceGroup[];
    spellGrants: readonly SpellGrant[];
    finalize?(p: BattleParticipant): BattleParticipant; // броня класу
}
// lib/server/systems/types.ts
export interface SystemHeroServer {
    loadRefs(db: HeroDb, campaignId: string, state: ChoicesState): Promise<HeroRefs>;
    onCreate(input: HeroWriteInput): Promise<HeroColumns>;
    onPatch(input: HeroWriteInput & { current: HeroRow }): Promise<HeroColumns>;
}
// components/systems/types.ts
interface SystemUi {
    hero?: { PathTab?; LevelUp?; ChoicesSection?; ClassField?; RaceFormTabs? /* компоненти, дані з useProfile() */ };
}
```

Немає `heroBuild` — немає класів, слотів і виборів: герой має лише те, що дають раса й власні частини системи. `d6pool` перевіряє саме це.

### 5.2 Що куди

| Що | Рядків | Куди |
|---|---|---|
| `classes`, `level-up`, `spells/{spell-slots,class-slots}`, `lib/hooks/classes`, `lib/utils/{classes,backgrounds}`, `constants/classes`, схеми й типи класів | ~2,3 тис. | `systems/d20/{rules/classes,rules/slots,hooks/classes,…}` |
| `choices`: `plan`, `selections`, `wizard`, `class-*`, `kit`, `ability`, `bound-ability`, власники з `walk` | ~1,45 тис. | `systems/d20/rules/choices` |
| `choices`: `read`, `picks`, `count`, `pending`, `prune`, `validate`, `requirements`, обхід | ~1,45 тис. | ядро, без слів 5e |
| `components/choices`, `character-profile/{level-up,path}` | 4,7 тис. | `systems/d20/ui/hero` |
| `apply-classes`, `choices/*`, `choices-handler`, `derive-character-defaults`, класова частина `from-character/*` | ~0,9 тис. | `systems/d20/server/hero` |
| `challenge`, `exhaustion`, `weapon-mastery`, `skills`, школи з `spells` | ~250 | `systems/d20/constants`; ядро питає `sheet.skills`, `conditionSet` |
| `critical-effects`, `save-critical-effects`, `crit-choice/catalog` | ~420 | `systems/d20/rules/crit`; ядро бачить тип `CriticalEffect` і `combat.critCatalog?` |

`crit-choice/{gate,pending,run-with-crit-choice}` — механізм «пауза на вибір», він лишається в ядрі (його використовує і Fate у wfrp). Id критів у правилах і журналі не змінюються.

### 5.3 Квіз

- Один рушій кроків: `QuizShell` + `QuizDef`. `QuizStepper` стає варіантом `StepIndicator` (він клікабельний і вже вміє done/current; ним користується й імпорт). Це закриває S8Q-4.
- `SystemUi.creationQuiz` вводить етап 4 квізу в іншій сесії. Хвиля 6 бере цей контракт готовим і другого не створює.
- `buildPlayerQuiz(caps)` отримує ті самі `lineage` й `alignments`, що й `buildDefaultQuiz`. `HeroPreview.scores` стає `{ key: string; labelKey: string; value: number; mod?: number }[]` від системи (S8Q-5).
- Файли зони квізу імпортують класи й вибори. Тому частина 3 спершу вводить слоти й переводить решту викликів, а `git mv` і зону квізу робить останнє завдання.

## 6. Частина 4. Компендіум, мораль, решта таблиці

**Компендіум.** У ядрі лишається конвеєр: план, запуски, джерела, медіа, ідемпотентність (~4,9 тис. рядків). Адаптери (44 файли) і `feature-resolution.ts` переходять у `systems/d20/server/compendium`, разом ~7,6 тис.

```ts
export interface CompendiumServer {
    version: string; // входить у fingerprint, як зараз ADAPTER_VERSION
    adapt(root: Compendium, options: AdaptOptions): AdaptedCompendium;
    customConditions(root: Compendium, input: ImportInput): CustomConditionRule[];
}
interface SystemServer { compendium?: CompendiumServer }
interface RuleSystemDefinition { compendium?: true } // клієнтський прапорець
```

Без слота `preview`, `confirm`, `options`, `media`, `reports` дають 404, сторінка — `notFound()`, пункт у рейці й кнопки ховаються. Зараз `rail-model.ts:138` показує розділ кожному майстру, тобто й у wfrp. Маршрут `entries` лишається відкритим: з нього читають примітки про джерело. `version` не змінюється, тож відкритий preview і повторний імпорт переживають реліз.

**Мораль у бою.** `combatStats.morale` зникає з ядра, значення живе в `state.system.data.ext.morale.value` поряд з `cap`.

```ts
interface SystemMeta { participantColumns?: readonly { column: string; sqlType: 'int'; path: readonly string[] }[] }
// мораль: { column: 'morale', sqlType: 'int', path: ['ext', 'morale', 'value'] }
```

| Крок | Схема | Код |
|---|---|---|
| Реліз 1 | `ALTER TABLE battle_participants ALTER COLUMN morale SET DEFAULT 0` | **читає колонку**, пише обидва місця (дзеркало за `participantColumns`) |
| Після релізу 1 | — | `scripts/db/backfill-battle-morale-ext.ts`: `battle_participants.state`, dry-run, CAS, знімок для `--revert`; `battle_snapshots` читається через той самий запасний шлях |
| Реліз 2 | — | читає `ext`, колонку лише коли `ext.value` немає (бекапи, знімки ходів); колонку не пише |
| Реліз 3, окремо | `DROP COLUMN morale` | лише після нуля в `active-battles-report` |

У релізі 1 правдою лишається колонка: після відкоту стара збірка пише тільки її, і читання з `ext` повернуло б застаріле число. `snapshotHash` не чіпаємо: мораль не входить у `snapshot`. Стара вкладка між релізом 1 і оновленням показала б порожню мораль, тому у відповіді одну версію лишається поле `combatStats.morale` з того ж дзеркала. Тригер `moraleCheck` переходить у новий генерований корінь `system-triggers` (схема + рядок реєстру), JSON здібностей не змінюється.

**Решта таблиці S7.**

| Що | Куди | Спосіб |
|---|---|---|
| Off-hand у `attack-phase/request.ts:75-264` | `systems/offhand` | `combat.secondaryAttack` отримує `pick(attacks, id)` і `assert(attacker, attack)`; поле `hand` лишається |
| `legendary-mutation`, `legendary-options`, `legendary-attack`, діалог, панель (~1 тис.) | `systems/d20` (властивість статблока, не лігва) | `SystemServer.battle.legendary`, слот інструментів учасника з хвилі 5 |
| `hero-dm-multiplier`, `hero-archetypes` | `systems/heroscaling` | `combat.damageScale?(p, value, kind)`, `identity.archetypes?` |
| `lib/{utils,hooks,server}/skills`, `components/skills`, `lib/api/main-skills`, сторінки (46 файлів, 2,3 тис.) | `systems/skilltrees` | сторінки через `dmPages`; старі адреси — постійне перенаправлення |
| `unitstacks` | питання 6 до власника | id іде в `RETIRED_MODULES` |

## 7. Частина 5. Вміст у пакети

### 7.1 `data/library` проти `heroes-homm`: звірка значень

Звірено механіку й українські тексти; відсилання зведено до slug. 8 рас, 8 дерев, 13 гілок, 146 навичок, 6 сетів збігаються повністю. Серед 174 юнітів, 61 закляття і 20 артефактів різниця така:

| Де | `data/library` | Пакет | Висновок |
|---|---|---|---|
| Закляття «Фантом» (4 рівень, Природа) | є | немає | **єдина річ, яка зникне**, питання 2 |
| Верховний ліч; Баньші, Вісник смерті | заклять немає; 1×1 | «Лісове відродження», «Чума»; 2×2 | пакет (виправлення `cc3b3f292`) |
| Віверна, Темна віверна, Паокай | примітка «Літає» | примітки немає (у решти 33 літунів є) | дописати в пакет, питання 2 |
| Телепортація; Корені | лише примітка; без знерухомлення | переносить до 60 футів; + `immobilized` | пакет |
| Магічний імунітет | усі стани | 8 перелічених станів | пакет |
| Прикликання обраного елементаля, Аватар | школа «Особисті» | «Природа» | пакет |
| Лук з рогу єдинорога, Посох Сар-Ісси | зброя в `modifiers` | ті самі числа в `weapon` | лише форма |
| Тексти: 9 із 863 | «Сар-Іссус», «Підняття мертвих», 2 описи | «Сар-Ісса», «Лісове відродження» | пакет |

### 7.2 Перехід

- `scripts/shared/pack-library.ts`: `packLibrary(key, locale)` поверх `readPack` дає рядки за slug і за назвою. Ним користуються симуляції, seed-и й тести.
- 49 тестів поза `data/library` (11,8 тис. рядків) переходять на `packLibrary`. З 16 тестів усередині ті, що перевіряють баланс вмісту, переїжджають до `scripts/templates/heroes-homm/__tests__`; ті, що дублюють `validate`, видаляються.
- `assertSeedTarget` та інші захисти зі `seed-library-lib.ts` імпортують 60 файлів. Вони першими переходять у `scripts/shared/seed-target.ts`. Сам `seed-library` видаляється: локальну кампанію дає CLI шаблонів.
- `no-content-names` бере назви з усіх трьох пакетів і падає на зайвих винятках (S7-20).
- `spell-preview.ts` отримує власний тип замість `LibrarySpell`, dev-сторінка читає пакет.

### 7.3 Демо

Пакет `data/templates/demo-5e`: `manifest.json` з `internal: true` (його не публікують і не показують), `include` потрібних рядків `srd-5.2`, `extras`: `campaign`, `heroes`, `scenario`, `world`, `battles`, `quests`, `tracks`. Zod-схема — `lib/schemas/demo-pack.ts`. Посилання на сутності — токени `demo:pages.scene`, які розгортає наявний `demoIds(campaignId)`. `lib/server/demo` лишається копіювальником. Нової таблиці немає, тож і нового RLS немає. Уже створені копії демо не змінюються; нова версія приходить лише зі скиданням демо. Правка тексту й далі потребує деплою, зате не потребує TS і проходить валідацію.

## 8. Чесно про «словник d20 у ядрі — 0»

Перелічені частини не дають нуля. Розклад baseline (2 165 у 338 файлах): частина 3 — до 733 входжень, частина 4 — 297, частина 5 — 19. **Лишиться близько 1 116 у 225 файлах**, переважно `lib/utils/battle` (362), `lib/utils/abilities` (122), `lib/utils/characters` (96), `lib/utils/units` (81), `lib/server/battles` (64).

| Слово | Лишиться ≈ | Чим закривається |
|---|---|---|
| legendary | 314 (частина — рідкість предметів, не механіка) | поля юніта й «опір» — у частину статблока d20; рідкість — виняток сторожа |
| concentration | 234 | нейтральне «утримання закляття» (`sustain`) у ядрі, перевірка — в d20 |
| spell slot | 192 | нейтральний «пул магії»; колонка `spellSlots` лишається |
| proficiency | 136 | `saves` і `proficiency` за гачком, що вже є |
| exhaustion; subclass та інше | 92; 50 | рівневий стан без назви в `conditionSet`; дрібні поля схем |

Це окрема частина 6 «хвіст»: п'ять завдань, ~200 файлів бойового конвеєра, найбільший ризик регресій у бою за всю хвилю. Рекомендація: не вмикати її в хвилю 6, а зафіксувати новий baseline (питання 5).

## 9. Активні бої, шаблони, старі вкладки, відкіт

- **Активний бій** продовжується: склад береться з `battle_scenes.rules` за правилом 3.3, стан читається з плоских полів. Зміна модулів під час бою, як і зараз, дає 409.
- **Збережена версія шаблону** не перезаписується, її `rules.system` читається за 3.3. Перепублікація потрібна лише після частини 5, якщо змінився пакет HOMM.
- **Стара вкладка**: відсутній чанк уже ловить `SystemGate` і перезавантажує сторінку. Стан, що переїхав в `ext`, стара вкладка wfrp не покаже до оновлення; усі ці поля необов'язкові, падіння немає. Якщо стара вкладка збереже список модулів, вимкнений вбудований модуль знову ввімкнеться; втратити щось так не можна.
- **Відкіт збірки** під час бою wfrp: стара збірка не бачить `ext.wfrppsychology` і `ext.wfrpmagic`, тобто губить лють, страх і накопичену магію цього бою. Подвійного запису не робимо; перед релізом частини 2 дивимось `active-battles-report`.

## 10. Ризики

| Ризик | Захист |
|---|---|
| Базовий запис стирає ще не перенесені поля модуля | правило 3.1 і тест «база пише — плоский `frenzy` живий» |
| Розріз змінює числа бою wfrp | golden до першого `git mv`; `battle-sweep` grim з тим самим seed після кожного модуля |
| Модуль не потрапив у граф маршруту (`SystemNotInstalledError`) | `system-install-entries`, `client-entry-imports` у перевірці кожного завдання |
| Паралельна сесія квізу | її зона — в останньому завданні частини 3; `wfrpcreation` — після етапу 4 |

## 11. Поза обсягом

- Частина 6 «хвіст словника» (розд. 8, питання 5) і перейменування колонок `spellSlots`, `classes`, `legendaryActions`: ризик для даних без користі користувачу.
- Перенесення characteristics wfrp в `ext` (розд. 4.3), fate і momentum як модулі (розд. 4.1).
- ~77 системних ключів у `errors.json`: переїжджають разом із кодом, який їх кидає; окремого завдання немає, залишок рахує `system-surface`.
- Папки маршрутів `careers`, `classes`, `feats`, `backgrounds` → `[kind]` (межам не заважають); редагування демо без деплою (питання 4).

## 12. Рішення власника (2026-12-23)

1. Перемикач на сторінці правил мають `wfrpdowntime`, `wfrpcorruption`, `wfrppsychology` (`toggle: 'free'`); `wfrpcareers`, `wfrpcreation`, `wfrpmagic` — `toggle: 'fixed'`.
2. «Фантом» не переноситься. Віверна, Темна віверна й Паокай отримують примітку «Літає» в пакеті; решта відмінностей — за пакетом. Перепублікація шаблону на прод — окреме «так».
3. Зона квізу — після етапу 4 в іншій сесії (завдання 2.7 і 3.8).
4. Демо — пакет у репозиторії.
5. Частина 6 «хвіст словника» не входить у хвилю. Рішення про неї — після повторного аудиту хвилі 8; до того критерій «словник d20 = 0» з «Цілі 9» не виконано.
6. `unitstacks` видаляється, id іде в `RETIRED_MODULES`.
7. Імпорт компендіуму у wfrp сховано й закрито на сервері.
8. Мораль: релізи 1 і 2 — зі звичайними push-ами, `DROP COLUMN` — через реліз після них.
