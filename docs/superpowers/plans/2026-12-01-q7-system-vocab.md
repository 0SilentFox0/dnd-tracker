# Q7. Словник систем із ядра — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development (Sonnet-виконавці, 2–3 сусідні задачі на виконавця). Кроки — чекбокси `- [ ]`; відмічати `[x]` з хешем у тому ж коміті, що й робота.

**Goal:** ядро перестає називати поняття wfrp/d20/модулів; вони живуть у `systems/<id>/` і доходять до ядра через слот, хук композиції або `meta.vocab`, а сканери ловлять нові витоки.

**Architecture:** п'ять частин, кожна — окрема сесія. Гілка одна: `refactor/q7-system-vocab` у worktree `../dnd-tracker-q7` від локального `main`, частини йдуть послідовними комітами. DDL-міграцій немає. Є один бекфіл-скрипт (`moraleCap`) і читання легасі-форми у системах.

**Tech Stack:** Next.js 16, TS strict, Prisma 6 (multi-file `prisma/schema`), Vitest, `scripts/shared/system-ratchet.ts`, `pnpm systems:index`.

**Spec:** `docs/superpowers/specs/2026-12-01-q7-system-vocab.md` (рішення власника на §7 — усі типові, 2026-12-01). Виконавець читає spec §3 для своєї частини перед стартом.

## Global Constraints

- Поведінка, тексти, API-відповіді (крім тіл `PUT resources` / `POST roll`, §3.2), збережені JSON, `snapshotHash`, хеші шаблонів — без змін.
- Жодної DDL-міграції. Якщо крок її вимагає — стоп, повернутись до spec (expand-only, RLS, contract окремим деплоєм).
- Ratchet-файли лише зменшуються; єдиний дозволений ріст — `--allow-growth "Q7: моделі wfrp/d20 стали видимими сканеру"` у Ч1 (рішення 4).
- Ядро (`lib`, `app`, `components`, `types`, `scripts` поза `DATA_DIRS`) не імпортує `@/systems/*` поза коренями; системи не імпортують одна одну поза `requires`.
- Коментарі — англійською, мінімальні; нові ідентифікатори англійською; документи — українською.
- Виконавці пишуть і переносять тести, але не запускають повний набір; дозволено `pnpm test:related <files>`, `pnpm exec eslint --fix <files>`, `pnpm exec tsc --noEmit`, `pnpm cycles`.
- Головну теку `/Users/silentfox/Work/dnd-tracker` не чіпати; сторонні файли `15`, `battle`, `world` не видаляти.
- Прод-операції (звіт, бекфіл `--apply`) — кожна лише за окремим «так» власника.

## Review Focus

1. Імпорт пакета шаблону (SRD, Grim) після переносу моделей: порядок таблиць і FK не змінились, хеш bundle той самий → пін-тест у Ч1 Task 1.2.
2. Власник персонажа wfrp шле `pools.sin` → той самий код/статус, що зараз; `fortune: 10` / `sin: 11` → 400, як зараз (не обрізання); невідомий ключ пулу → 422, а не мовчазний запис → тести в Ч2 Task 2.2.
3. Тест листа з Fortune, коли Fortune витратили паралельно (`stale`) → та сама помилка й статус, що зараз → тест у Ч2 Task 2.3.
4. Старий журнал персонажа (рядки `career_set`, `corruption`, `test` з percentile-даними) читається тими самими текстами → пін-тест у Ч3 Task 3.3.
5. Активний бій, почато до деплою (знімок з `combatStats.moraleCap` / `abilities.moraleCap` / `battleData.lair`), після деплою дає ту саму межу моралі й опір лігва; відкат (`battle_snapshots`) теж → тест у Ч4 Task 4.1/4.2.

---

## Частина 0. Підготовка (на початку кожної сесії)

- [ ] `git -C ../dnd-tracker-q7 log -1` (Ч2+) або створити: `git worktree add -b refactor/q7-system-vocab ../dnd-tracker-q7 main && cd ../dnd-tracker-q7 && pnpm install --frozen-lockfile`.
- [ ] Ч2+: `git rebase main` якщо `main` пішов уперед; ratchet-и після rebase — регенерувати (`--write`), не мерджити руками.
- [ ] Прочитати spec §3.<N> своєї частини, `docs/architecture/rule-systems.md` (Слоти, Таблиця хуків, Ratchet), для Ч1 — `.claude/rules/db-deploy.md`, для Ч4 — `docs/architecture/battle.md` (Форма знімка, Відкат після переходу на слоти).

---

## Частина 1. Моделі контенту й перелік видів (spec §3.1, M6, `D20_PRESETS`)

### Task 1.1: Перенос моделей між файлами схеми (671a101a3)

**Files:**
- Modify: `prisma/schema/core.prisma` (вирізати `Skill` :683, `Background` :804, `Career` :829, `MainSkill` :899, `SkillBase` :1655, `BackgroundBase` :1764, `MainSkillBase` :1787, `CareerBase` :1808 — номери на `0d11ec5d2`)
- Create: `prisma/schema/systems/wfrp.prisma` (`Career`, маркер-блок з `CareerBase`), `prisma/schema/systems/d20.prisma` (`Background`, блок з `BackgroundBase`)
- Modify: `prisma/schema/systems/skilltrees.prisma` (+`Skill`, `MainSkill`; `SkillBase`, `MainSkillBase` у наявний маркер-блок)
- Modify: `scripts/db/gen-base-models.ts` — якщо таблиця «модель → файл» статична, додати нові файли; генератор має класти `*Base` у файл власника джерельної моделі
- Test: `prisma/__tests__/schema-move-q7.test.ts`

**Рішення:**
- Зворотні relation-поля (`Campaign.careers`, `Campaign.backgrounds`, `Campaign.skills`, `Campaign.mainSkills`, `Character.background`, поля в `SpellGroup`/`Spell` до `Skill`/`MainSkill`) лишаються в `core.prisma`.
- `@@map`, індекси, `@@unique` переносяться байт-у-байт.
- Імена файлів = id системи (`d20`, `wfrp`, `skilltrees`): правило surface «файл називає лише свій модуль».

- [x] **Step 1:** Перед правкою зберегти еталон: `pnpm exec prisma migrate diff --from-empty --to-schema-datamodel prisma/schema --script > <scratchpad>/q7-before.sql` (scratchpad сесії, не репо і не `/tmp`).
- [x] **Step 2:** Перенести моделі; `pnpm exec tsx scripts/db/gen-base-models.ts`; `pnpm exec prisma format`; `pnpm exec prisma generate`.
- [x] **Step 3:** `pnpm exec prisma migrate diff --from-empty --to-schema-datamodel prisma/schema --script > <scratchpad>/q7-after.sql`; `diff <(sort before) <(sort after)` — порожньо (порядок операторів може змінитись, тому порівняння відсортованих рядків + рівність кількості рядків).
- [x] **Step 4:** Тест `schema-move-q7.test.ts`: парсить усі `prisma/schema/**/*.prisma`, перевіряє, що кожна з 8 моделей визначена рівно один раз, у файлі власника (`Career*` → `systems/wfrp.prisma`, `Background*` → `systems/d20.prisma`, `Skill*`/`MainSkill*` → `systems/skilltrees.prisma`), і що жодна модель не визначена двічі.
- [x] **Step 5:** `pnpm exec tsc --noEmit` — без помилок (типи клієнта ті самі). Коміт `refactor(q7): move wfrp/d20/skilltrees content models to system schema files`.

### Task 1.2: `contentTables` у meta d20/wfrp, похідні переліки (427636beb)

**Files:**
- Modify: `systems/d20/meta.ts` (+`contentTables.backgrounds`), `systems/wfrp/meta.ts` (+`contentTables.careers`)
- Modify: `lib/utils/rules/systems/content-tables.ts:9` (прибрати `careers`, `backgrounds` з `CORE_TABLES_BEFORE_MODULES`)
- Modify: `lib/server/templates/bundle.ts:53-62` (`CORE_MODELS` без careers/backgrounds; модульні таблиці — з `MODULE_CONTENT_TABLES`, як уже для skilltrees/artifactsets; звірити, як `bundle.ts` їх зараз підхоплює)
- Modify: `lib/constants/content-kinds.ts` → згенерований блок; `scripts/shared/systems-index.ts` (нова ROOT_SPEC: генерує `CONTENT_KINDS` = `CORE_CONTENT_KINDS` + `meta.contentKinds` у порядку чинного масиву)
- Test: `lib/utils/rules/systems/__tests__/content-order-pin.test.ts`

**Interfaces:**
- Produces: `ContentTableMeta` для `backgrounds` (`{ key:'backgrounds', model:'Background', delegate:'background', kind:'backgrounds', order, detach? }`) і `careers` (аналогічно). Значення `order`/`detach` підбираються так, щоб повний порядок (`CORE_BEFORE` + модульні за `order` + `CORE_AFTER`) збігся з порядком на `main`.

- [x] **Step 1: Failing test** — пін порядку:

```ts
// content-order-pin.test.ts
const MAIN_ORDER = ['spellGroups','races','classes','feats','careers','backgrounds', /* …повний порядок з main, виписати фактичний */ 'units','spells', /* модульні */ 'artifacts','tracks'];
it('content table order is unchanged by Q7', () => {
  expect(allContentTables().map(t => t.key)).toEqual(MAIN_ORDER);
});
it('CONTENT_KINDS is unchanged', () => {
  expect([...CONTENT_KINDS]).toEqual(['units','races','classes','feats','backgrounds','careers','spells','spell-groups','main-skills','skills','artifacts','artifact-sets','tracks']);
});
```

`MAIN_ORDER` виписати, виконавши функцію повного порядку на `main` ДО правок (знайти, хто збирає `CORE_TABLES_BEFORE_MODULES` + `MODULE_CONTENT_TABLES` + `CORE_TABLES_AFTER_MODULES` — grep цих імен).
- [x] **Step 2:** Правки meta/переліків; `pnpm systems:index`; тест зелений.
- [x] **Step 3:** Пін bundle: експорт SRD- і Grim-шаблону до/після (наявний тест/скрипт хешу шаблонів — grep `templateHash|bundleHash` у `lib/server/templates/__tests__`); якщо такого тесту немає — додати тест, що `CORE_MODELS` + модульні таблиці дають той самий список `[table, model, delegate]` у тому самому порядку, що до правок.
- [x] **Step 4:** `pnpm test:related lib/constants/content-kinds.ts lib/utils/rules/systems/content-tables.ts lib/server/templates/bundle.ts`. Коміт.

### Task 1.3: Сканер бачить файли систем; `MODULE_MODELS` з meta; читачі з хуком

**Files:**
- Modify: `scripts/shared/system-ratchet.ts:246` (`SCHEMA_FILES` = `core.prisma` + `glob prisma/schema/systems/*.prisma`, правило «файл називає лише свій модуль» для кожного), `:331` (`MODULE_MODELS` будується з `meta.contentTables` усіх систем: `delegate` і `${delegate}Base` → id системи)
- Modify: `lib/server/campaigns/campaign-refs.ts:39-68` — читання `mainSkill`/`skill`/`career` через `SystemServer.contentRefs` власника (у wfrp — `systems/wfrp/server/content/refs.ts` вже є; skilltrees — `content-contribution.ts`); `FOREIGN_CAREER` кидає wfrp
- Modify: `ratchets/system-surface-exempt.json` (через `--write --allow-growth`)

- [x] **Step 1:** Правка сканера; `pnpm exec tsx scripts/shared/system-ratchet.ts` (без `--write`) — записати в нотатки кількість нових влучань (очікувано ~25 код + скрипти). (7f8b0e150)
- [x] **Step 2:** Перевести `campaign-refs.ts` на `contentRefs` (поведінка: ті самі коди помилок/статуси; наявні тести `campaign-refs` мають лишитись зеленими без зміни очікувань). (7f8b0e150)
- [x] **Step 3:** `pnpm exec tsx scripts/shared/system-ratchet.ts --write --allow-growth "Q7: моделі wfrp/d20 стали видимими сканеру"`; рядок `Ratchet-growth:` — у тіло коміту. (7f8b0e150)
- [x] **Step 4:** `pnpm test:related lib/server/campaigns/campaign-refs.ts lib/__tests__/system-surface.test.ts`. Коміт. (7f8b0e150)

### Task 1.4: Згенеровані `MECHANIC_REGISTRY` і `D20_PRESETS`

**Files:**
- Modify: `lib/utils/rules/registry.ts:16-36` → блок `// <systems:generated>`, вміст = `mechanicRegistryOf(allSections())`
- Modify: `eslint.config.mjs:184` → блок `// <systems:generated>`: `const D20_PRESETS = [<база d20>, ...ids з meta.kind === 'preset' && meta.preset.base === 'd20']`
- Modify: `scripts/shared/systems-index.ts` (дві нові ROOT_SPEC)
- Test: наявний тест рівності `MECHANIC_REGISTRY` (grep `MECHANIC_REGISTRY` у `__tests__`); новий `scripts/shared/__tests__/systems-index-presets.test.ts`: згенерований список = `['d20','dnd5e','homm']`

- [x] **Step 1:** Тест пресетів (очікування = поточний літерал). **Step 2:** генерація; `pnpm systems:index` двічі поспіль → другий прогін без diff. **Step 3:** `pnpm exec eslint systems/offhand systems/opportunity` без нових помилок. Коміт. (56518fc09)

**Кінець Ч1:** `pnpm exec tsc --noEmit`, `pnpm cycles`. Оновити STATUS-рядок Q7 «Ч1 зроблено <hash>». Дати промпт на Ч2 (див. кінець плану).

---

## Частина 2. Ресурси й тест листа (spec §3.2)

### Task 2.1: `ResourcePoolSpec` і пули wfrp (7c1c0babb)

**Files:**
- Modify: `lib/utils/rules/systems/types.ts` (~122, `resources`): прибрати `limits`, додати `pools` і `tempHp`
- Modify: `systems/wfrp/index.ts:101-110`
- Create: `lib/utils/characters/resources/pools.ts`
- Test: `lib/utils/characters/resources/__tests__/pools.test.ts`

**Interfaces (Produces):**

```ts
// lib/utils/rules/systems/types.ts
export type ResourcePoolSpec = {
  key: string;
  label: TextRef;
  bound: number;                                     // static upper bound of the edit body: above → 400 (today's Zod max)
  max: (row: ResourcePoolRow) => number | undefined; // row = { characteristics, resources }; clamp target
  editableBy: 'dm' | 'owner';
  onReset: 'max' | 'keep' | 'drop';
  keepOnRest: boolean;
};
resources?: {
  seed?: (c: SystemData) => Partial<ResourcesStored>;
  pools?: readonly ResourcePoolSpec[];
  tempHp?: false;            // false = system has no temp HP on the sheet
};

// lib/utils/characters/resources/pools.ts
export type PoolValues = Record<string, number>;
export function poolsOf(rules: RulesConfig): readonly ResourcePoolSpec[];
export function poolValues(stored: ResourcesStored, specs: readonly ResourcePoolSpec[]): PoolValues;
export function clampPool(spec: ResourcePoolSpec, row: ResourcePoolRow, value: number): number; // [0, max ?? ∞], int
export function resetPools(stored: ResourcesStored, specs, row): PoolValues;   // onReset
export function restPools(stored: ResourcesStored, specs): PoolValues;          // keepOnRest
```

wfrp: `fortune` (`bound: 9`, `max: r => fortuneMax(r.characteristics)`, `editableBy:'owner'`, `onReset:'max'`, `keepOnRest:true`), `fate` (`bound: 9`, `max: r => r.characteristics.fate`, `'owner'`, `'drop'`, `true`), `sin` (`bound: 10`, `max: () => 10`, `'dm'`, `'keep'`, `true`), `tempHp:false`. Межі `bound` — з поточного `resourcesEditSchema` (`out-of-combat.ts:103-105`); звірити. Звірити `editableBy` з поточною перевіркою прав у `resources-handler.ts` / `owner-edit.ts` — значення беруться звідти, не вигадуються.

- [x] **Step 1: Failing tests** (`pools.test.ts`), на фікстурі `WFRP_RULES`:
  - `clampPool(fortune, row{fortuneMax 3}, 7)` → 3; `-1` → 0;
  - `clampPool(sin, row, 11)` → 10;
  - `resetPools({fortune:0,fate:2,sin:4}, specs, row{fortuneMax 3})` → `{fortune:3, sin:4}` (fate зникає — дзеркало `edit.ts:22`);
  - `restPools(...)` зберігає всі три;
  - `poolsOf(D20_RULES)` → `[]`.
- [x] **Step 2:** Реалізація; `pnpm test:related lib/utils/characters/resources/pools.ts`. Коміт.

### Task 2.2: `editResources` і `PUT resources` на пулах (04d8fbf56)

**Files:**
- Modify: `lib/utils/characters/resources/edit.ts:16-37`, `schema.ts:26-28`, `rest.ts:62-64`, `owner-edit.ts`
- Modify: `types/characters.ts:412-416` (прибрати `fortune/fate/sin` з `CharacterResources`; `ResourcesStored = CharacterResources & PoolValues`), `:503-514` (`ResourcesEditBody`: замість трьох полів `pools?: PoolValues`)
- Modify: `lib/schemas/out-of-combat.ts:103-105` (`pools: z.record(z.string().max(40), z.number().int().min(0).max(99)).optional()`)
- Modify: `lib/server/characters/core/resources-handler.ts:81-98`
- Modify: `lib/api/characters.ts`, `lib/hooks/characters/useOutOfCombat.ts`, wfrp-компонент редагування пулів (grep `fortune` у `systems/wfrp/ui` + `ResourcesEditBody`)
- Modify: `lib/constants/api-errors.ts` (+`RESOURCE_POOL_UNKNOWN: 'errors.resourcePoolUnknown'`), `messages/{uk,en}/errors.json`
- Test: перевести `lib/utils/characters/resources/__tests__/{edit,edit-fate,edit-fortune,sin,edit-charges}.test.ts` на `pools` **без зміни очікуваних значень**; `app/api/__tests__/` тест маршруту resources (grep наявний)

**Interfaces:**
- Consumes: `ResourcePoolSpec`, `clampPool`, `resetPools` (Task 2.1).
- Produces: `editResources(prev: ResourcesStored, body: ResourcesEditBody, opts: { pools: readonly ResourcePoolSpec[]; row: ResourcePoolRow; tempHp: boolean; slotMax?: … }): ResourcesStored`.

**Рішення:**
- `tempHp` пишеться, якщо `opts.tempHp` (= `resources.tempHp !== false`).
- Значення > `spec.bound` → 400 з тим самим тілом Zod-помилки, що зараз (issue на шляху `pools.<key>`; якщо шлях issue показується в UI — лишити `path: [key]`).
- Невідомий ключ у `body.pools` → `422 RESOURCE_POOL_UNKNOWN` (новий код, тексти uk/en: «Невідомий ресурс» / «Unknown resource»).
- Пул з `editableBy:'dm'` від не-DM → той самий код/статус, що зараз для `sin` (звірити в `owner-edit.ts`).

- [x] **Step 1:** Перевести наявні тести на нову сигнатуру (очікування ті самі) — червоні.
- [x] **Step 2:** Додати тести: `fortune: 10` → 400, `sin: 11` → 400 (як зараз); невідомий ключ → 422; власник пише `sin` → як зараз; d20-персонаж шле `pools` → 422; d20 `tempHp` пишеться, wfrp — ні.
- [x] **Step 3:** Реалізація; клієнт шле `{ pools: { fortune, fate, sin } }`. `pnpm test:related` на змінені файли. Коміт.

### Task 2.3: Тест листа — `extra` слотом, результат `{ kind:'system' }` (656ac944b)

**Files:**
- Modify: `lib/schemas/out-of-combat.ts:30-34, 57-77` (гілки `kind:'test'`: `extra: z.unknown().optional()` замість `fortune/rerolls/critical`)
- Modify: `types/characters.ts:440-472` (`SheetRollExtra` → видалити з ядра; `SheetPercentileRollResult` → `systems/wfrp/rules/sheet-test/types.ts`; `SheetRollResult` у ядрі: варіант `{ kind:'system'; data: SystemData }` замість `'percentile'`)
- Modify: `lib/utils/rules/systems/types.ts` (`sheetTest`): `parseExtra(raw: unknown): SystemData | undefined`; `roll(...)` повертає додатково `spends: readonly string[]` і `logData: Record<string, unknown>`
- Modify: `lib/server/characters/core/roll-handler.ts:26-59, 90, 145-147, 207-210`
- Modify: `systems/wfrp/rules/sheet-test.ts:205`, `systems/wfrp/ui/RollDialogBody.tsx:45`, `systems/wfrp/hooks/useSheetFortune.ts` (шле `extra: { fortune, … }`)
- Test: `lib/server/characters/core/__tests__/roll-handler*.test.ts` (наявні), `systems/wfrp/__tests__/…/sheet-test*.test.ts`

**Рішення:**
- Збережена форма `character_logs.data` — ті самі ключі; `logData` переноситься з `roll-handler.ts:26-59` байт-у-байт у wfrp.
- `stale`: ядро порівнює `before[k] !== now[k]` для `k ∈ spends`; помилка/статус — як зараз для `staleFortune` (якщо ключі різні для fortune/fate — система повертає `staleKey` у результаті, ядро його кидає; поведінку не зводити).
- `assertNotInActiveBattle` — коли `spends.length > 0`.
- `NO_FORTUNE`/`NO_FATE` кидає `sheetTest.roll` wfrp (поки з `API_ERRORS`; у Ч3 — з `WFRP_ERRORS`).

- [x] **Step 1: Failing pin test** — `logData` для фікстури percentile-кидка = поточний об'єкт (зняти з `main` викликом старого `logData`); `result.kind === 'system'`, `result.data` = поточний percentile-результат.
- [x] **Step 2:** Тести Review Focus 3: Fortune витрачено між читанням і записом → та сама помилка/статус; Fortune у бою → `assertNotInActiveBattle` як зараз.
- [x] **Step 3:** Реалізація; `grep -rn "'percentile'" lib types components app` поза `fx/dice` (кубик — інше поняття) → 0. Коміт.

**Кінець Ч2:** `tsc`, `cycles`; STATUS; промпт на Ч3.

---

## Частина 3. Коди помилок, журнал, сканер словника (spec §3.3)

### Task 3.1: Перевірка транслятора й `WFRP_ERRORS` (fb2e7c262)

**Files:**
- Create: `systems/wfrp/constants/errors.ts` (`WFRP_ERRORS`, `WFRP_ERROR_PARAMS`)
- Modify: `lib/constants/api-errors.ts` (вирізати коди wfrp: кар'єри 55-66, просування/простій/корупція 289-305, Fortune/Fate/Momentum/бій 549-583 — точний перелік: усі коди, що вживаються лише в `systems/wfrp/**` після Ч1/Ч2; `grep -rn "API_ERRORS\.<CODE>"` поза `systems/wfrp` = 0)
- Modify: `lib/server/systems/types.ts` (`SystemServer.errorParams?: Record<string, ErrorParams>`), `lib/utils/api/translate-error.ts` (параметри з `API_ERROR_PARAMS` ∪ `errorParamsOf(registry)` — через корінь `lib/server/systems/registry.ts`, не імпорт системи)
- Modify: 27 файлів `systems/wfrp/**` (`API_ERRORS.X` → `WFRP_ERRORS.X`)
- Modify: `systems/wfrp/meta.ts` (`i18n`: +ns `wfrpErrors`), `messages/{uk,en}/wfrpErrors.json` (ключі з `errors.json`), `messages/{uk,en}/errors.json` (видалити перенесені)
- Test: `lib/constants/__tests__/api-errors-coverage.test.ts` (розширити на `WFRP_ERRORS`), новий `systems/wfrp/__tests__/errors-translate.test.ts`

- [x] **Step 1 (воротa):** тест `errors-translate.test.ts`: `translateErrorBody(await getTranslator('uk'), { error: 'wfrpErrors.noFortune' })` дає текст, а не ключ. Якщо `getTranslator` не вантажить ns систем — **стоп-гілка**: коди переносяться у `WFRP_ERRORS`, але значення лишаються `errors.*`, тексти не рухаються; записати в хвости, перейти до Step 3.
- [x] **Step 2:** Перенос ключів у `wfrpErrors`; `WFRP_ERRORS.NO_FORTUNE = 'wfrpErrors.noFortune'` тощо. Тест: для кожного коду `WFRP_ERRORS` є ключ у обох локалях; повідомлення для 3 вибраних кодів (uk/en) = поточному тексту.
- [x] **Step 3:** Перевести 27 файлів; `grep -rn "CAREER_\|MOMENTUM_\|NO_FORTUNE\|NO_FATE\|CORRUPTION_\|ADVANCE_OUT_OF_CAREER" lib app components types` → 0. `pnpm test:related lib/constants/api-errors.ts`. Коміт.

### Task 3.2: Log-типи wfrp у `meta.vocab` (e91ed164c)

**Files:**
- Modify: `lib/constants/character-log.ts:3-21` (прибрати `CAREER_SET`, `CAREER_ADVANCE`, `DOWNTIME`, `CORRUPTION`)
- Modify: `systems/wfrp/meta.ts` (`vocab.characterLogTypes: [{id:'career_set'},{id:'career_advance'},{id:'downtime'},{id:'corruption'}]` — `toggle` не ставити: це не перемикачі)
- Modify: місця запису цих типів у `systems/wfrp/server/**` (тип `CharacterLogKindValue` уже приймає `ModuleVocabId<'characterLogTypes'>`)

- [x] **Step 1:** Правка; `tsc` ловить усі записи; тест `vocab.test` (наявний) + перевірка `vocabIds('characterLogTypes')` містить 4 id. Коміт (можна разом із 3.3).

### Task 3.3: `characterLog.describe` хук (e91ed164c)

**Files:**
- Modify: `lib/utils/rules/systems/types.ts` (+`characterLog?: { describe: (kind: string, data: unknown) => LogLine | null }`, список — конкатенується; перший не-null виграє)
- Modify: `lib/utils/characters/resources/describe-log.ts` (гілки 61-74 percentile-частина `test`, 96-128 `advance`-undo wfrp / `career_set` / `career_advance` / `downtime` / `corruption`, 155-200 `describeCorruptionGrant` → `systems/wfrp/rules/log/describe.ts`); сигнатура `describeCharacterLog(entry, rules)`
- Modify: `components/character-profile/rest/CharacterLogTab.tsx:12-37` (передати правила кампанії — наявний хук правил, grep `useCampaignRules|useRules`)
- Test: `lib/utils/characters/resources/__tests__/describe-log*.test.ts` — пін на фікстурах

- [x] **Step 1: Failing pin** — для фікстур `[test(percentile), advance(undo), career_set, career_advance, downtime, corruption, short_rest, inspiration]` зняти `describeCharacterLog(e)` з `main` → очікування; після правки `describeCharacterLog(e, WFRP_RULES)` дає те саме; для d20-фікстур — `D20_RULES`.
- [x] **Step 2:** Перенос; тест зелений. Коміт.

### Task 3.4: `vocabTokens` і `system-vocab-exempt.json` (2bcd720aa)

**Files:**
- Modify: `lib/utils/rules/systems/meta.ts` (`SystemMeta.vocabTokens?: readonly string[]`), `systems/wfrp/meta.ts` (`['fortune','fate','corruption','career','momentum','miscast','channel','overcast','percentile']`)
- Modify: `scripts/shared/system-ratchet.ts` (новий скан `vocab`; `--write` пише `ratchets/system-vocab-exempt.json` через `ratchet-growth`)
- Create: `lib/__tests__/system-vocab.test.ts`, `ratchets/system-vocab-exempt.json`

**Рішення (матчинг, неочевидно — код):**

```ts
// Split camelCase before matching so 'fateMax' yields 'fate max'; the word bounds then reject 'fatal'.
const words = (code: string) => code.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();

export function countVocab(src: string, tokens: readonly string[]): number {
  const text = words(stripComments(src)); // reuse the literal scan's comment stripper; add one if missing
  return tokens.reduce(
    (n, t) => n + (text.match(new RegExp(`(?<![a-z])${t}s?(?![a-z])`, 'g'))?.length ?? 0),
    0
  );
}
```

`_` і цифри — не літери, тож `fortune_kind` матчиться без окремої обробки. Скан іде в тих самих `SCAN_DIRS`/`isLiteralAllowed`, що й літерали; `messages/**` не сканується (тексти рахує surface).

- [x] **Step 1:** Юніт-тести матчера: `fateMax`→1, `fortune_kind`→1, `fatal`→0, `careers`→1, `// fortune` (коментар)→0, `'channel'` у рядку→1.
- [x] **Step 2:** Скан + `--write` (новий файл, ріст із нуля — `ratchet-growth` для нового файла: перевірити, що він дозволяє створення; якщо ні — `--allow-growth "Q7: новий baseline system-vocab"`).
- [x] **Step 3:** Записати в нотатки число влучань (очікування: залишки в `components/battle`, `lib/utils/battle/spell/cast`, які прибирає Ч4). Коміт.

**Кінець Ч3:** `tsc`, `cycles`; STATUS; промпт на Ч4.

---

## Частина 4. Бойові шви (spec §3.4) — лише після мерджу Q4 у `main`

**Стан (2026-12-02):** 4a зроблено (`b8668d253`); 4b (4.4 `hpLabel`) зроблено на `refactor/q4-battle-ui` (після Q4.1–Q4.4, без мерджу в `main`).

Перед стартом: `git log main --oneline | grep -i "q4"` — якщо Q4 не змерджена, виконати лише задачі 4.1–4.3 і 4.5–4.7 (4a), а 4.4 (`hpTerm`, `components/battle/**`) — після Q4 (4b).

### Task 4.1: `moraleCap` → `ext.morale.cap` (bd863a8eb)

**Files:**
- Modify: `types/battle.ts:257-258` (прибрати `moraleCap`)
- Create: `systems/morale/rules/participant-ext.ts` (`registerD20Ext({ key:'morale', read, write })`, `declare module` → `D20ParticipantState.morale?: { cap: number }`)
- Modify: `systems/morale/rules/cap.ts` (`moraleCapPart` пише ext), `effects.ts:88,95`, `ability-module-effect-rows.ts:23-27`, `effective-morale.ts:32,39`
- Move: `moraleCapOf` з `lib/utils/abilities/build/morale-stat.ts:3` → `systems/morale/rules/cap.ts`; ядровий споживач `morale-stat.ts` бере межу з хука моралі (grep, хто викликає `moraleCapOf` у ядрі; якщо хук-носій не очевидний — `combat.morale?.cap(p)` у `types-combat.ts`, d20-модуль `morale` реалізує)
- Modify: `lib/server/battles/participant/from-character/stats.ts:188`, `lib/utils/battle/participant/from-unit.ts:282` (не писати `moraleCap`)
- Modify: `systems/d20/rules/state.ts:96` `upgradeD20State` — legacy-читання з `combatStats.moraleCap` / `abilities.moraleCap` у `ext.morale` (якщо `ext.morale` відсутній)
- Modify: `lib/utils/battle/store/split-participant.ts:161-167` (видалити fallback ядра — він тепер у `upgradeD20State`; переконатись, що `upgradeD20State` викликається на шляху читання учасника, а не лише в скрипті: якщо ні — викликати його через хук `participant.upgradeState` у `joinParticipant`/load-шляху там, де зараз стоїть fallback)
- Test: `systems/morale/__tests__/cap-ext.test.ts`

**Рішення:** значення без змін: модуль увімкнено → `rules.morale.cap`; вимкнено → 0 (як писав ядровий писар); учасник без ext і без легасі → `3` (як `?? 3` зараз).

- [x] **Step 1: Failing tests:** `moraleCapOf` для (a) модуль увімкнено, cap 2 → 2; (b) модуль вимкнено → 0; (c) легасі-знімок `combatStats.moraleCap: 1`, без ext → 1; (d) легасі `abilities.moraleCap: 1` → 1; (e) нічого → 3. Плюс Review Focus 5: учасник із `battle_snapshots`-форми (c) після `splitParticipant`/`joinParticipant` round-trip дає 1 і пише `ext.morale.cap`.
- [x] **Step 2:** Реалізація. `grep -rn "moraleCap" lib types components app` → лише `scripts/db` (звіт/бекфіл). Коміт.

### Task 4.2: Лігво: `upgradeLairState`, `resistSpentOf`, лічильник (6e0a68ef1)

**Files:**
- Modify: `systems/lair/rules/state.ts:44-62, 81` (зареєструвати `upgradeLairState` у ланцюгу `upgradeState`; `resistSpentOf` = `legendary.resistSpent ?? ext.lair.resistSpent ?? legacyLair.resistSpent ?? 0`, якщо в `ext.lair` поле є — перевірити кодек)
- Modify: `scripts/db/lib/battle-state-plan.ts:158-205` (+лічильник `legacyResistSpent`: `battleData.lair.resistSpent` числовий і `legendary.resistSpent` відсутній; `legacyMoraleCap` рахує ще `battle_snapshots` незавершених боїв і `state`)
- Modify: `docs/architecture/battle.md:441`
- Test: `systems/lair/__tests__/state-legacy.test.ts`, `scripts/db/__tests__/battle-state-plan*.test.ts`

- [x] **Step 1:** Тести: легасі `battleData.lair` без ext → `lairStateOf` = той самий стан; `resistSpentOf` для 4 комбінацій; лічильник `legacyResistSpent` на фікстурі.
- [x] **Step 2:** grep читачів `lairStateOf`/`resistSpentOf` поза активним боєм (результат бою, журнал) — записати в нотатки; якщо є — fallback не видаляти навіть при нулях. Коміт.

### Task 4.3: Бекфіл `moraleCap` (a58b01654)

**Files:**
- Create: `scripts/archive/db/backfill-morale-cap-ext.ts`, `scripts/db/lib/backfill-morale-cap-ext-plan.ts` (зразок — `backfill-d20-ext-state.ts` + `-plan.ts`: dry-run типово, `--apply`, друк лічильників до/після, лише `state`)
- Test: `scripts/db/__tests__/backfill-morale-cap-ext-plan.test.ts` (план: легасі → ext; вже ext → без змін; ідемпотентність — другий прогін 0 змін; `snapshot`/`snapshotHash` не в наборі оновлень)

- [x] Тести → реалізація → коміт. Запуск на проді — **не в цій задачі** (крок деплою, окреме «так»).

### Task 4.4: `hpTerm` → `hpLabel` (4b, після Q4)

**Files:**
- Modify: `lib/utils/rules/systems/types.ts:82` (`hpLabel: { short: TextRef; long: TextRef }` замість `hpTerm`), `systems/d20/index.ts:40`, `systems/wfrp/index.ts:62`, `lib/__tests__/fixtures/d6pool/definition.ts`
- Modify: `lib/hooks/battle/useBattleRules.ts:29` і 11 споживачів: `ParticipantDetails.tsx:121,169`, `ParticipantList.tsx:38,82`, `MyHeroPanel.tsx:56,116,142`, `DockHp.tsx:14,28`, `DmBattleLog.tsx:20,83`, `DmRevivePrompt.tsx:12,29`, `ParticipantActions.tsx:104,113`, `BattleLog.tsx:19,45`, `BattleBlock.tsx:48,73`, `DmCharacterCard.tsx:63`
- Test: `components/battle/__tests__/hp-label.test.tsx` (`// @vitest-environment happy-dom`)

**Рішення:** `TextRef` = ті самі ключі, які зараз будує кожен споживач з `hpTerm` (виписати з коду кожного споживача: наприклад, `` t(`${hpTerm}Short`) `` → `hpLabel.short = { key: '…hpShort' }`). Якщо споживачі будують різні ключі — `hpLabel` отримує стільки полів, скільки різних ролей (short/long/log), не більше 3.

- [x] (b064fde61) Тест рендеру `DockHp` і `ParticipantDetails` на d20/wfrp — текст = поточний → правка → `grep -rn hpTerm` → 0 → коміт. Відхилення від Рішення: споживачі не будували ключі з `hpTerm`, а вибирали між 6 парами незв'язаних ключів у 4 ns (uk-граматика не дозволяє злити в один `{term}`), тож `hpLabel` має 7 ролей-`TextRef` (`prefix`, `chip`, `scale`, `logChange`, `buffHint`, `debuffHint`, `revive`), а не ≤3; булеві пропси `wounds` у `HpFigure`/`ParticipantRow`/лог-ланцюжку замінено на `prefix`/`hpLabel`/`hpChange`. Тексти без змін (існуючі тести «Рани 20 / 20» + `hp-label.test`).

### Task 4.5: Шов магії (0b387b1ab)

**Files:**
- Modify: `lib/utils/rules/systems/types-magic.ts:268` (`RuleSystemMagicResource` + `slotKeyFor(caster: BattleParticipant, level: number): string | undefined`, `hasAvailable(caster: BattleParticipant): boolean`)
- Move: `lib/utils/battle/spell/slot.ts:57-68` `slotKeyFor` → `systems/d20/rules/magic/slot-key.ts`; підключити в `resource` d20
- Modify: `lib/server/battles/mutations/counter-window/deps.ts:12,66-71` (`ruleSystemOf(rules).magic.resource?.slotKeyFor(...)`; `undefined` → той самий `SLOT_MISSING`)
- Modify: `components/battle/turn/MyTurnControls.tsx:148-152` (`hasMagic = magic.resource?.hasAvailable(hero) ?? false || knownSpells.length > 0`, зберегти гейт `!tested` — звірити семантику з поточним виразом)
- Move: `lib/utils/battle/flows/percentile-input.ts` → `parsePercentileField` у `systems/wfrp/rules/percentile/`; `castPreviewOf` повертає `SystemData` (тип прев'ю — у wfrp); прибрати реекспорт із `flows/index.ts:5`; споживачі — у `systems/wfrp/ui` (grep `castPreviewOf`)
- Modify: `lib/utils/battle/spell/cast/{prepare-cast-test,cast-test,index,build-state,state,projectiles}.ts` — TS-ідентифікатори: `percentile`→`testRoll`, `avertMiscast`→`avert`, `overcast`→`extension`, `slBonus`→`degreeBonus`; **збережені ключі стану касту не перейменовувати** (`overcastDamage` у `state.ts:65` / сцені): ідентифікатор `extensionDamage` мапиться на збережений ключ `overcastDamage` у кодеку з коментарем `// persisted key, kept for stored scenes`
- Test: `lib/server/battles/mutations/counter-window/__tests__/*` (наявні, без зміни очікувань), `systems/d20/__tests__/magic/slot-key.test.ts` (перенесені кейси `slotKeyFor`), тест «база без `resource` → counter-window `SLOT_MISSING`»

- [x] Тести → перенос → `grep -rn "spellSlots" components/battle lib/server/battles/mutations/counter-window` → 0 → `grep -rnw "percentile\|avertMiscast\|slBonus" lib/utils/battle/spell` → 0 → коміт.

### Task 4.6: `isMonster5e`/`cr`, `HeroProgress`, M3 (c0f508727)

**Files:**
- Modify: `lib/utils/rules/systems/types-participant.ts` (+`participant.unitStatblock?: (unit: UnitRow) => boolean`); d20 реалізує `unit => unit.cr != null`
- Modify: `lib/utils/battle/participant/from-unit.ts:34,53,264,332` (`isMonster5e(unit)` → `ruleSystemOf(rules).participant.unitStatblock?.(unit) ?? false`; копіювання `cr` (:264) → `fromUnit`-частина d20)
- Modify: `lib/utils/battle/balance/stats.ts:34,227` (прапорець параметром; d20-баланс передає)
- Modify: `lib/utils/units/monster.ts:21` — `isMonster5e` видаляється з ядра, якщо після правок у ядрі споживачів 0 (`systems/d20/rules/participant/unit-spell-dc.ts`, `systems/lair/rules/unit-part.ts` переходять на d20-хелпер у `systems/d20/rules/public.ts`)
- Modify: `lib/server/systems/types.ts:100-108` (`export interface HeroProgress {}`), `systems/d20/rules/public.ts` (`declare module '@/lib/server/systems/types' { interface HeroProgress { levels?: …; magicMainSkillIds?: … } }`), `systems/skilltrees/server/participant/hero-progress.ts`, `systems/d20/server/balance.ts:12-20`
- Modify: `systems/wfrp/rules/rules-preset.ts:33-42` (прибрати `morale`, `deathSaves`, `outOfCombat.inspiration`)
- Test: пін `parseRules(WFRP_RULES)` (ефективна форма = до правки, знімок з `main`); `from-unit` d20-юніт із `cr` → `abilities.creatureType` і `cr` як зараз; той самий юніт у кампанії wfrp → без `cr` (як зараз: тег не ставиться — хвіст Q5); наявні тести балансу без зміни очікувань

- [x] Тести → правка → коміт.

### Task 4.7: unitstacks (1f54b01fc)

- [x] **Step 1:** grep `scale-units`, `participant.count`, `stack` у `lib/utils/battle`, `lib/server/battles`; виписати місця гейта стеків (file:line).
- [x] **Step 2:** З'ясувати, чи гейт зараз діє в усіх кампаніях, чи лише там, де є модуль `unitstacks` (пресет `homm`). Якщо в усіх — перенесення в модуль змінило б поведінку кампаній без модуля → **не переносити**, записати в «Хвости Q7».
- [x] **Step 3:** Якщо гейт діє лише з модулем і це ≤3 місця — винести хуком `participant.fromUnit` або `turn.actGates` у `systems/unitstacks`; тест: кампанія з модулем і без — поведінка та сама, що до правки. Якщо місць >3 — TODO-контракт у `systems/unitstacks/index.ts` з переліком file:line, хвіст. Коміт.

**Кінець Ч4:** `tsc`, `cycles`, `system-ratchet.ts` (vocab має знизитись) `--write`; STATUS; промпт на Ч5.

---

## Частина 5. Кіт ядра й ratchet імпортів (spec §3.5)

### Task 5.1: Перелік і барелі (823be673c)

**Files:**
- Create: `lib/utils/battle/kit/index.ts`, `lib/server/systems/kit/index.ts`
- Create: `scripts/shared/system-core-imports.ts` (лічильник: імпорти з `systems/**/{rules,server}/**` не-тестів у ядро поза дозволеними коренями)

**Дозволені корені:** `@/lib/utils/battle/kit`, `@/lib/server/systems/kit`, `@/lib/utils/common/*`, `@/lib/utils/rules/systems/*`, `@/lib/server/systems/types`, `@/types/*`, `@/lib/constants/*`.

- [x] **Step 1:** Лічильник + знімок до: друк топ-шляхів за кількістю систем-імпортерів.
- [x] **Step 2:** Кіт = іменні реекспорти (`export { a, b } from '…'`, не `export *`) для шляхів, які імпортують ≥3 системи (очікувано: `pipeline/run-battle-mutation`, `store`, `log/lines`, `common/control`, `modes/engine`, …). Серверний кіт — `lib/server/battles/*` / `lib/server/content/*`, які імпортують ≥3 системи.
- [x] **Step 3:** `pnpm cycles` — 0 нових. Коміт.

### Task 5.2: Перевести системи на кіт; baseline

**Files:** `systems/**/{rules,server}/**` (не тести) — імпорти шляхів, що є в кіті, → кіт.
- Create: `lib/__tests__/system-core-imports.test.ts`, `ratchets/system-core-imports-exempt.json` (`{ file: count }`, `ratchet-growth`)

- [x] **Step 1:** Механічна заміна (codemod-скрипт у scratchpad, не в репо; або `sed` по списку); `pnpm exec eslint --fix systems/` по теках (`pnpm lint:dirs systems`), `tsc`, `pnpm cycles` після кожної системи.
- [x] **Step 2:** Baseline `--write` (новий файл); у коміт — число шляхів до/після (ціль ≤ ~200 з ~401).
- [x] **Step 3:** Тест: новий файл системи з імпортом недозволеного шляху ядра → лічильник росте → тест червоний (фікстура в тесті, не в `systems/`). Коміт. (acdd3caa2, d2993d7ee)

### Task 5.3: Тести wfrp → d20 (e45bae69c)

**Files:**
- Move: `systems/wfrp/__tests__/lib/server/battles/mutations/wfrp-momentum-mutations.test.ts` і `systems/wfrp/__tests__/lib/utils/battle/actions/wfrp-momentum-server.test.ts` → `lib/__tests__/cross-system/`
- [x] Перенос, імпорти через `@/` без змін; `pnpm test:run <обидва>`; `grep -rn "@/systems/d20" systems/wfrp` → 0. Коміт.

---

## Кінець смуги (після Ч5)

- [x] `pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`, один повний `pnpm test:run` (3372 файли / 24764 тести); `system-contract`, `d6pool-battle` зелені; ratchet-и: `system-surface` ≤ знімок після Ч1, `system-vocab` і `system-core-imports` — baseline-и записані.
- [x] Фінальне ревʼю Opus-субагентом (`superpowers:requesting-code-review`) на весь diff; виправити Critical/Important. `/simplify` одним агентом (`a00df1bc6`).
- [x] Live-run (Sonnet, `next build && next start`, prodcopy) за spec §5 — 2026-12-02: 11 ок / 1 проблема (не Q7) / 4 не досягнуто (каст wfrp у бою, опір лігва, вибір слота контр-закляття, імпорт шаблону); мораль перевірено лише на сторінці правил.
- [x] Документи: `docs/architecture/rule-systems.md` (Таблиця хуків: `resources.pools`, `sheetTest.parseExtra/spends/logData`, `characterLog.describe`, `magic.resource.slotKeyFor/hasAvailable`, `participant.unitStatblock`, `progression.hpLabel`, `SystemServer.errorParams`; Ratchet: `system-vocab`, `system-core-imports`; Prisma: нові файли схеми), `docs/architecture/battle.md` (мораль/лігво), `.claude/rules/db-deploy.md` (файли `systems/{d20,wfrp}.prisma`), `docs/STATUS.md`; у `2026-11-28-audit-fixes.md` Q7 — `[x]` + хвости Q5 з позначкою Q7.
- [x] Мердж у `main` — «так» власника 2026-12-02, без push (push окремо за «так»).

**Деплой (після push, кожен крок за «так»):**
1. Деплой (без DDL).
2. `pnpm exec tsx scripts/archive/db/backfill-morale-cap-ext.ts` на проді — dry-run, потім `--apply`.
3. `pnpm exec tsx scripts/db/active-battles-report.ts` на проді.
4. Якщо `legacyBattleData.lair = 0`, `legacyMoraleCap = 0`, `legacyResistSpent = 0` і Task 4.2 не знайшла читачів поза активним боєм — коміт «видалити legacy-читання lair/moraleCap» (`systems/lair/rules/state.ts` legacyLair, легасі-гілка `moraleCapOf` у `systems/morale/rules/cap.ts` і крок `upgrade` у `legacyShapes`), окремий push. Інакше — умова в STATUS.

**Відкат:** з Ч4 — лише без активних боїв (`active-battles-report --expect-idle`).

---

## Промпт для сесії частини N

```
Виконай частину N плану docs/superpowers/plans/2026-12-01-q7-system-vocab.md
(spec docs/superpowers/specs/2026-12-01-q7-system-vocab.md), worktree ../dnd-tracker-q7,
гілка refactor/q7-system-vocab.

Модель сесії: Sonnet (оркеструє); розмова з власником українською.
1. Частина 0 плану (worktree/rebase, читання spec §3.<N> і архітектурних документів).
2. superpowers:subagent-driven-development, виконавці Sonnet, 2–3 сусідні задачі на виконавця;
   без ревʼю по задачах. Виконавці не запускають повний набір тестів
   (лише test:related / eslint --fix / tsc / cycles).
3. Поведінку не змінювати; знайдене — у «Хвости Q7» в кінці плану, не лагодити мовчки.
   Кожна задача — коміт з [x] і хешем у плані.
4. Кінець частини: tsc, cycles; рядок у docs/STATUS.md; промпт на наступну частину.
   Після частини 5 — розділ «Кінець смуги».
5. Прод-операції, мердж і push — лише за «так» власника.
6. Якщо контекст >150k — зупинись, онови статуси в плані й дай промпт для продовження.
```

## Хвости Q7

(заповнюють виконавці)
- Задачі 2.1–2.2: `fortune`/`fate` мали `editableBy: 'dm'` (`ownerMayEdit` дозволяв власнику лише `hp/tempHp/slotsSpent`). Рішення власника 2026-12-02: власник може редагувати Fortune і Fate (`editableBy: 'owner'`), `sin` лишається DM-only; зроблено `379260aa3`. UI редагування пулів досі лише в DM-діалозі `ResourcesDialog` (`DmRestActions`) — окремого власницького редактора нема.
- Задачі 2.1–2.2: `CharacterResources` отримала `[pool: string]: unknown`, а `ResourcesStored` лишається аліасом (формула `CharacterResources & Record<string, number>` дає `never` для `dead`/`charges`). Читання пулів — через `poolValue`.
- Задачі 2.1–2.2: `readResources` без правил не знає ключів пулів, тому пропускає будь-який цілий ключ 0..99 (раніше невідомі ключі відкидались; `sin: 11` у збереженому JSON тепер читається). Межі пулів діють лише на запис. Валідація читання через `poolsSchema(specs)` потребує правил у `lockCharacters`/`readResources`.
- Задачі 2.1–2.2: d20-персонаж, що шле `fortune/fate/sin` у `PUT resources`, раніше отримував 200 без змін, тепер `pools` з невідомим ключем → 422. `useSheetRoll` і `roll-handler` усе ще мають `fortune`/`fate` — це задача 2.3.
- Задача 2.3: `spends` винесено з результату `roll` у хук `sheetTest.spends(extra)` (разом з `staleError(pool)`): `assertNotInActiveBattle` іде ДО побудови учасника, тож ключі потрібні до кидка; інакше змінився б порядок помилок (бій проти NO_FORTUNE). Для wfrp `spends` = `['fortune','fate']`, коли є `extra.fortune`, — як і раніше порівнюються обидва пули (fortune першим).
- Задача 2.3: некоректний `extra` (невідомий ключ, `fortune: 'gold'`, `rerolls` поза 1..9, не-boolean `critical`) тепер дає 400 `ROLL_KIND_MISMATCH`, а не Zod-помилку валідації (статус той самий, тіло відповіді інше). Схема приймає `extra` як `record<string, unknown>`.
- Задача 2.3: `critical` для d20-damage досі йде через `extra.critical` у діалозі (клієнтська зав'язка `rollBody` перетворює на `crit`), у запит не потрапляє.
- Задача 3.1: гейт Step 1 пройшов — серверний `getTranslator` вантажить усі `NAMESPACES` (core + `systemNamespaces()` з `meta.i18n`), стоп-гілка не потрібна. Для серверних ns додано `SystemI18n.server` (тексти лише для сервера, жоден маршрут не шле їх у браузер); `wfrpErrors` оголошено там. `errorParams`/`WFRP_ERROR_PARAMS` не створювались: жоден із 69 кодів не мав у `API_ERROR_PARAMS` записів (параметри йдуть із `params` на місці кидка).
- Задача 3.1: у `WFRP_ERRORS` 69 кодів (65 лише wfrp + `NO_FORTUNE`, `NO_FATE`, `FOREIGN_CAREER` за рішенням власника + мертвий `DISPEL_USED`, якого ніхто не вживав). Реально в `systems/wfrp` ~62 файли вживали `API_ERRORS`, не 27.
- Задача 3.1: `FOREIGN_CAREER` вживало ядро (`REF_KINDS.career` у `lib/server/campaigns/campaign-refs.ts`), але єдиний виклик з `career` — `systems/wfrp/server/race-profile.ts`. Тепер `assertCampaignRefs(campaignId, refs, extraKinds?)` приймає типи посилань від викликача; `career` і лічильник `prisma.career.count` живуть у wfrp, ядро слова `career` більше не вимовляє. Поведінка й порядок перевірок (career перед feat) ті самі.
- Задача 3.1: `CONDITION_UNSUPPORTED` тепер `wfrpErrors.conditionUnsupported`: dnd5e-кампанія, що шле `condition-test`/`system-condition`, отримує той самий текст, але з іншим `errorKey` у відповіді (`wfrpErrors.*` замість `errors.*`).
- Задача 3.1: `route-scope-allow.ts` отримав виняток `constants/errors.ts` (як для `api-errors.ts`): RollDialogBody тягне `WFRP_ERRORS` у клієнтський граф, тексти лишаються серверними. Тест `client-api-errors` сканує лише `API_ERRORS.*`, `WFRP_ERRORS.*` не перевіряє.
- Задача 3.1: `ratchets/system-surface-exempt.json` — `campaign-refs.ts` 7 → 6 (`--write`, лише спад).
- Задачі 3.2+3.3: `describeCharacterLog(entry, rules)` тепер вимагає правила; невідомий ядру вид (напр. wfrp-рядок у d20-кампанії) дає `rest.log.system`. Увесь `test` (не лише percentile-частина) іде в хук, бо в ядрі в нього не було d20-гілки. `advance` з `undo` — теж wfrp-хук (для d20 `undo` більше не має окремого тексту).
- Задачі 3.2+3.3: `CharacterLogTab` не рендерить рядок, доки не завантажились правила кампанії (`useCampaignRules`); зазвичай вони вже в кеші.
- Задачі 3.2+3.3: у `describe-log-pin.test.ts.snap` зник ключ `"textParams": undefined` для corruption без мутації (семантика та сама).
- Задача 3.4: baseline `ratchets/system-vocab-exempt.json` — 434 влучання у 104 файлах (створено з `--allow-growth`). Топ: `lib/hooks/battle/usePusherBattleSync.ts` 40, `app/api/pusher/auth/channel-access.ts` 28, `lib/utils/battle/spell/cast/prepare-cast-test.ts` 25, `lib/constants/import-aliases/common.ts` 14, `components/battle/turn/MyTurnControls.tsx` 13, `lib/hooks/battle-maps/mapLibrarySync.ts` 13, `lib/pusher/channels.ts` 13. Значна частина — хибні для d20: `channel` у Pusher-коді (канали синхронізації), не слово wfrp; Ч4 це не прибере — токен варто звузити (напр. прибрати `channel`) або внести ці файли свідомо.
- Задача 3.4: токен `channel` збігався з каналами Pusher. Рішення власника 2026-12-02: замінити на `channelled`/`channelling`; зроблено `379260aa3`. Baseline 392/97 → 110/43 (лише спад); сканер більше не ловить ідентифікатори на кшталт `channelTarget`.
- Задача 4.1: легасі-читання `moraleCap` лишилось у `moraleCapOf` (читає `ext.morale.cap ?? snapshot.combatStats.moraleCap ?? snapshot.abilities.moraleCap ?? 3`), а не в `upgradeD20State`/`joinParticipant`: `upgradeState` ніде, крім бекфіл-скриптів, не викликається на шляху читання, а `joinParticipant` не має правил/композиції. Через це читання не пише `ext.morale.cap` на льоту (snapshot і `snapshotHash` не змінюються, відкат коду на бої до деплою безпечний). Міграція в ext — крок `upgrade(battleData, snapshot)` запису `legacyShapes` модуля (`upgradeLegacyCap` у `systems/morale`, не в d20: d20 не називає morale); його запускає бекфіл 4.3.
- Задача 4.1: `joinParticipant` більше не прибирає `abilities.moraleCap` з `abilities` і не копіює його в `combatStats` — snapshot round-trip тепер ідентичний (хеш не змінюється на першому записі).
- Задача 4.1: бої, розпочаті ПІСЛЯ цього деплою, не мають `moraleCap` у snapshot; відкат коду до попередньої версії дасть їм фолбек 3 (у `battle.md` додано).
- Задача 4.1: `scripts/sim/battle-sweep.ts` читає стелю через `cappedStatCap` (будь-який `ext.<модуль>.cap`) замість імпорту `systems/morale` (ratchet `system-imports`/literals).
- Задача 4.1 (не наше): `spell-mutation-wfrp.test.ts > Fortune needs a point` падає (`wfrpErrors.noFortune` ≠ `errors.noFortune`) — не пов'язано з moraleCap.
- Задача 4.2: `ext.lair` не містить `resistSpent` (кодек `LairState`: active/usedRound/lastKey/baseResistances), тож `resistSpentOf` = `legendary.resistSpent ?? battleData.lair.resistSpent ?? 0` без змін; `lairStateOf` і `resistSpentOf` читають легасі `battleData.lair` зі snapshot (там воно й лежить; `state` його не містить, тому `upgradeLairState` у бекфілі `state` — no-op, але зареєстрований у `participant.upgradeState` за брифом).
- Задача 4.2: читачі `lairStateOf`/`resistSpentOf` — лише `systems/lair/rules/{lair,round-start}.ts` (через `lairOf`: хід, касти, `patch-participant`, `resolve-source`, `view/hero`, HUD). Завершені бої, результат і журнал лігво не читають; fallback лишається в `systems/lair` (snapshot не переписується).
- Задача 4.2: ratchet `system-surface-exempt` не дозволяє зростання, а нові лічильники називали б `moraleCap`/`lair` у `scripts/db/lib/battle-state-plan.ts`. Тому лічильники легасі-форм винесено в модулі: новий хук `participant.legacyShapes` (`{ id, present({ snapshot, slot }) }`), морально `moraleCap` (`systems/morale/rules/cap.ts`) і `resistSpent` (`systems/lair/rules/state.ts`); звіт друкує їх за `id` (`легасі форми moraleCap N, resistSpent N`, нулі показані). Поле `SceneReport.legacyMoraleCap` замінено на `legacyShapes: Record<string, number>` (ratchet surface: `battle-state-plan.ts` 14→4, `active-battles-report.ts` 2→0). `legacyMoraleCap` рахує `snapshot.combatStats|abilities.moraleCap` без `ext.morale` у `state` і важкі знімки (`changedSnapshots`/`removed`) у `battle_snapshots` вибраних боїв; бекфіл `state` їх не обнулить (history не переписується), тож для видалення fallback потрібні завершені/очищені бої.
- Задача 4.3: lib-файл плану названо `scripts/archive/db/lib/backfill-cap-ext-plan.ts` (не `backfill-morale-cap-ext-plan.ts`), бо шлях імпорту з `morale` додає surface-хіт, а ratchet не дозволяє зростання; сам скрипт `scripts/archive/db/backfill-morale-cap-ext.ts` і тест `backfill-morale-cap-ext-plan.test.ts` — за брифом. План бере перший запис `legacyShapes` з кроком `upgrade` (без імен модулів). Список хуків — `scripts/db/lib/legacy-shapes.ts` (fallback-пресет + усі прийнятні аддони).
- Задача 4.3: `upgradeLegacyCap` не чіпає чужий слот (`system.key !== d20`): у знімках wfrp лежить `combatStats.moraleCap: 0` від ядрового писаря, і без цієї перевірки бекфіл перезаписав би слот wfrp слотом d20. `D20_STATE` додано до `systems/d20/rules/public.ts`.
- Задача 4.3: бекфіл читає лише `battle_participants` боїв зі статусом `active` (як `loadScenes({status:'active'})`; призупинені — теж `active` з відкладеним рішенням). Прод-запуск не виконувався.
- Задача 4.5: `slBonus` / `overcast` лишаються збереженими ключами схеми заклинання (`SpellMagicSchema`); у `lib/utils/battle/spell` `slBonus` читається через `degreeBonusOf` у schema.ts. `CastTestResult.overcastSteps/overcastDamage` і вхід `computeSpellPower.overcastDamage` не перейменовано (типи ядра, поза списком файлів). `CastState.extensionDamage` не серіалізується, тож кодек не потрібен.
- Задача 4.5: `ingredients: 'avertMiscast'` → `'avert'` (конфіг правил, не зберігається); `percentile` → `testRoll` за брифом, хоча значення — об'єкт `RuleSystemTestedMagic` (можна перейменувати на `tested`).
- Задача 4.6: `parseRules(WFRP_RULES)` після прибирання `morale` з пресету відрізняється лише `morale.enabled` (`false` → дефолт `true`); `deathSaves.enabled` і `outOfCombat.inspiration` уже дефолтно `false`. Модуля `morale` у wfrp нема, читачі `rules.morale.enabled` — лише в `systems/morale`, тож ефективної різниці немає; пін-тест порівнює решту секцій, а нове значення `morale.enabled` зафіксовано окремо. Прибрано старе очікування `WFRP_RULES.morale.enabled === false` у `schema-system.test.ts`.
- Задача 4.6: `from-unit` для юніта з `cr` у кампанії без `unitStatblock` (wfrp) тепер `monster = false` скрізь (раніше `isMonster5e` не залежав від правил): це спелкастинг-конфіг, `legendary`, `saveProficiencies`, мультиатака, `damageModel`. Для d20-композиції без змін; wfrp-юніти колонки `cr` не мають.
- Задача 4.6: `lib/utils/units/monster.ts` лишився парсером statblock із приватним `hasChallenge` (`cr`/`xp`/`proficiency` — 5e-терміни, перейменування не робилось). `getUnitStats` отримав `statblock?: boolean` (`unitRowStats` — п'ятий параметр); без прапорця CR більше не множить DPR і не змінює СК.
- Задача 4.7: гейта стеків у ядрі нема: grep `stack`/`count`/`scale-units` у `lib/utils/battle`, `lib/server/battles`, `types`, `prisma` не знаходить поняття «стек» юнітів і `participant.count`. Єдиний кандидат `scale-units` — це жива зміна HP/шкоди ворожих юнітів ДМом (`isLiveScalable`), яка працює в усіх композиціях (кнопка в `BattleBlock` без перевірки модуля), тож перенос у модуль змінив би поведінку кампаній без `unitstacks`; не переносилось. Місця (>3): `lib/utils/battle/balance/live-scale.ts:14,19`, `lib/server/battles/mutations/scale-units/scale-units-mutation.ts:17`, `lib/server/battles/operations.ts:526`, `components/battle/dm/tools/BattleBlock.tsx:71,118,129`, `lib/api/battle-ops.ts:226`, `lib/server/assistant/actions/battle-actions.ts:35`. TODO-контракт у `systems/unitstacks/index.ts` переписано (старий коментар стверджував, що гейт є); `docs/architecture/rule-systems.md:64` («гейт стеків поки в ядрі») лишилось — виправити при оновленні docs у кінці Ч4.
- Задача 5.1: лічильник `scripts/shared/system-core-imports.ts` рахує лише `@/...`-імпорти (відносні — внутрішні в системі). Знімок до: 964 імпорти, 224 різних шляхів; 44 шляхи мають ≥3 системи-імпортерів і потрапили в кіт. Кіт ділиться за шаром: `lib/utils/battle/kit` (усе з `lib/utils`, `lib/i18n`), `lib/server/systems/kit` (`lib/server`, `lib/db`, `lib/cache`, `lib/utils/api/api-response`). Дублі імен прибрано: `conditions/{query,set}` згорнуто в барель `conditions`, `Ruleset` береться з `rules/schema` (не з `@/lib/utils/rules`). Усі 23 імпорти `@/lib/utils/rules` — лише тип `Ruleset`; у 5.2 їх переводити на `Ruleset` з кіта.
- Задача 5.2: `systems/*/rules/sections.ts` і `ability-flags.ts` (ланцюг schema → sections) лишаються на прямих шляхах: імпорт кіта з них замикає цикл через `lib/utils/abilities/schema`. `systems/d20/server/balance.ts` лишає `getCharacterStats` прямо: тест мокає `@/lib/utils/battle/balance`, а через кіт мок не діє (цикл ініціалізації). `getCachedCareers` прибрано з серверного кіта (vocab-ratchet: `career`); wfrp імпортує його напряму.
- Фінальне ревʼю: виправлено I1, M2, M4, M9, M14, M16 (c52713bb8, a2c6160d8); решта M — хвости, див. final-review.md
- Лишились дрібні зауваження фінального ревʼю: M1 (readResources зберігає довільні числові ключі зі старих даних); M3 (backfill пише ext.morale.cap: 0 і в бої без модуля morale); M5 (шлях помилки pools › fortune без локалізованої мітки); M6 (vocabTokens `channel` дає хибні спрацювання на Pusher — рішення власника); M7 (WFRP_ERRORS/SERVER_NAMESPACES захардкоджені, не з meta.i18n.server); M8 (рядки журналу порожні, поки не завантажились правила); M10 (немає тесту на рівні handler для editResourcesFor); M11 (400 на невідомий extra.fortune раніше за 409 battle lock); M12 (`[pool: string]: unknown` у CharacterResources втрачає захист від друкарських помилок); M13 (виняток constants/errors.ts у route-scope-allow за суфіксом у будь-якій теці); M15 (часткове перейменування магії: overcastSteps/overcastDamage/slBonus/overcast, percentile → testRoll).
- Simplify-прохід: з кіта прибрано експорти без жодного споживача (`getCharacterStats`, `flagBase`, `itemsFromShape`, `RulesMergeError`, `RulesSection`). Не робилось: `numberAt`/`hasMoraleExt` у `systems/morale/rules/cap.ts` повторюють вузькі перевірки `isRecord`-ланцюжків, які можна звести до спільного `readPath`-хелпера, якщо таких місць стане більше.
- Live-run 2026-12-02: у діалозі кидка листа wfrp `FortunePicker` показує сирі ключі `battleWfrp.ui.fortune.{left,off,reroll,sl}` — ns `battleWfrp` нема в пакеті `characterSheet` (`systems/wfrp/meta.ts`). Було й у main до Q7 (Q7 цей пакет не чіпала); виправлення — додати `battleWfrp` у `characterSheet` (бюджет `scope-size`). Виправлено 05adad8af.
- Live-run 2026-12-02: на prodcopy створено wfrp-героя «Q7 Тест» у кампанії «Grim d100» (лишився); тестовий бій HOMM5 видалено.
- Рішення власника 2026-12-02 (Fortune/Fate для власника): сервер дозволяє, але власницького UI редагування пулів нема (`ResourcesDialog` лише в `DmRestActions`) — окрема задача.
- Повторне ревʼю фіксів: `systemLegacyInput` бере першого постачальника (`find`), а `planCapExt` виконує `upgrade` усіх легасі-форм (зараз лише `moraleCap`) — при другому постачальнику/upgrade переглянути.
