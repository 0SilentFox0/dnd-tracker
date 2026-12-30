# ORC 2e, хвиля 1 (ядро і спільний шар) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ядро отримує шви, яких бракує базі `pf2e`, і спільний шар `systems/_shared`; для d20, HOMM і Warhammer нічого не змінюється.

**Architecture:** кожен шов — необов'язковий хук `RuleSystemDefinition` або запис `vocab` у `SystemMeta`; без нього працює нинішній код. Нові хуки покриває окремий варіант фікстури `d6pool`, бо базовий записаний у `economy-parity`. Спільний шар стоїть між системами і кітом ядра, межі тримають ESLint і ratchet.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Zod, TanStack Query, next-intl, Vitest.

**Spec:** [2026-12-24-orc-2e-wave1-core-shared.md](../specs/2026-12-24-orc-2e-wave1-core-shared.md), епік [2026-12-24-orc-2e-design.md](../../../superpowers/specs/2026-12-24-orc-2e-design.md). Код звірено на main `4bd31f6724`.

Скорочення: `B/` = `lib/utils/battle/`, `R/` = `lib/utils/rules/systems/`, `L/` = `lib/utils/rules/magic-layers/`.

## Уточнення до специфікації

Знайдено під час звірки з кодом. Погодження плану = погодження цих рішень.

| № | Що в коді | Рішення |
|---|---|---|
| 1 | `roll-mods.ts` імпортує тип `RollModifier` із `d20/rules/ability-effects`, тож «лише `git mv`» неможливий: `_shared` ↛ система | `RollModifier` стає інтерфейсом у спільному `roll-mods.ts`, а схема d20 перевіряється проти нього (`satisfies z.ZodType<RollModifier>`). Третього файлу немає, ratchet стартує з двох |
| 2 | `roll-mods.ts` пише тексти `battleD20.rollMods.*` | Ключі лишаються. Куди їх винести, вирішує хвиля 2, коли з'явиться другий споживач |
| 3 | З main прийшла ціна заклять: `priceTagOf`, `spellPriceTag`, `campaignPriceTag`, `levelPriceRow` читають шар напряму, повз `castResourceOf` | Шов 7 охоплює і їх: закляття з `ownPay` не має цінника кампанії (задача 8) |
| 4 | Після «мани ×10» ціни кампанії можуть бути вдесятеро більші за типові; 10-та ціна «з типових» вийшла б дешевшою за 9-ту | 10-та ціна = типова (15), помножена на відношення 9-ї ціни кампанії до типової 9-ї; заряди: 10-те число = 9-те |
| 5 | `movementUsed` читають умови й формули («пройшов N клітинок») | `moveRest: 'lose'` зменшує `extraMovement` (може стати від'ємним) і тримає позначку в `closedMoves`, а `movementUsed` лишається чесним |
| 6 | Розширення Zod до рангу 10 пропустило б ранг 10 у здібностях d20 | Перевірку робить наявний прохід ефектів `lib/server/content/effects-guard.ts`; уже збережені значення дозволені |
| 7 | `previewOdds` не рахує гілок перевірки взагалі | Додається `check` із частками чотирьох гілок |
| 8 | `countPace` піднімає темп до 1 | Для своїх дій, слабших за базові, темп стає меншим за 1 (2 проти 3 → 0,67); d20 це не зачіпає |
| 9 | Слабкість збільшує шкоду | `combat.mitigate` не викликається, коли відсотки дали 0: імунітет не «оживає» |

## Global Constraints

- **Міграцій немає.** Знадобилася → зупинись і спитай власника.
- **Очікування наявних тестів не змінюються.** Дифф тестів: шляхи двох переїжджих файлів і нові випадки. Впав наявний тест → помилка в коді.
- Хук відсутній = поведінка до хвилі. Жоден id не зникає й не перейменовується.
- Ядро не називає ні нової, ні наявної системи: лише `ruleSystemOf(rules)` і `vocab`. Слів «Pathfinder» і «Paizo» немає ніде.
- Ratchet-файли не ростуть; єдиний новий — `ratchets/shared-single-consumer.json` з двома записами.
- Компоненти не імпортують `@/lib/api/*`. Тексти в `messages/{uk,en}` одним комітом. Коментарі англійською, мінімум.
- `messages/*`, `ratchets/*`, `eslint.config.mjs` міняє лише виконавець поточної задачі; задачі йдуть послідовно.
- **Тести пишемо в кожній задачі, запускаємо раз у задачі 9** (правило власника). Перевірка виконавця: `pnpm exec eslint --fix <свої файли>`.
- Перед tsc, тестами чи збіркою: `ps -Ao pid,pcpu,command -r | grep -E "vitest|next build|tsc|eslint"`. Іде чужий процес → чекати, не зупиняти.
- Робота лише в `/Users/silentfox/Work/dnd-tracker-orc-2e`, гілка `feat/orc-2e-wave1`. Без push; у main лише за «так» власника.

## Review Focus

1. **Кампанія на мані ×10 і ранг 10**: закляття 10-го рангу коштує більше за 9-й, а не нуль і не 15 проти 130 (задача 5).
2. **Імунна ціль зі слабкістю системи**: шкода лишається 0 (задача 7).
3. **Герой купив рух, пройшов половину, вдарив, купив рух знову** за `moveRest: 'lose'`: отримує повну нову швидкість, а «пройдено» не завищене (задача 2).
4. **Закляття з `ownPay` у кампанії на копіях чи зарядах**: йому не виділяють копій і зарядів, у книзі немає чужої ціни (задача 8).
5. **Стара механіка з критичними гілками в базі без ступенів** (імпорт файлу обміну): читається, грає двома гілками, збереження не губить даних (задача 4).

## Карта файлів

| Файл | Роль |
|---|---|
| `systems/_shared/rules/d20roll/{roll-d20,roll-mods}.ts` (переїзд) | кидок d20 і його модифікатори |
| `scripts/shared/shared-layer.ts`, `ratchets/shared-single-consumer.json`, `lib/__tests__/shared-layer.test.ts` (нові) | облік споживачів спільного шару |
| `lib/__tests__/fixtures/d6pool/extended.ts` (новий) | варіант фікстури з новими хуками |
| `lib/utils/rules/action-budgets/own-from-base.ts` (новий) | «свої» дії з дій бази |
| `B/common/degree.ts`, `B/saves/verdict.ts` (нові) | ступінь і вердикт рятунку |
| `R/limits.ts`, `lib/server/content/system-limits.ts`, `lib/hooks/systems/useSystemLimits.ts` (нові) | межі системи |
| `L/ranks.ts` (новий) | ціни за рангами системи |
| `R/damage-types.ts` (новий) | словник типів шкоди |
| `B/damage/system-mitigate.ts` (новий) | пом'якшення шкоди системою |
| `B/spell/pay/own-pay.ts` (новий) | закляття поза оплатою кампанії |

---

### Task 1: Спільний шар і переїзд d20roll

**Files:**
- Create: `scripts/shared/shared-layer.ts`, `ratchets/shared-single-consumer.json`, `lib/__tests__/shared-layer.test.ts`
- Move: `systems/d20/rules/dice/{roll-d20,roll-mods}.ts` → `systems/_shared/rules/d20roll/`
- Modify: `scripts/shared/{systems-index.ts,system-requires.mjs}`, `eslint.config.mjs`, `vitest.projects.ts` (`RATCHET_TESTS`), `systems/d20/rules/ability-effects.ts`, імпорти в `systems/d20/rules/{saves/roll-save,attack/cunning-strike,attack/resolve,dice/damage-roll-mods,magic/spell-roll,checks/roll-check,actions/break-free,sheet/roll}.ts`
- Test: `R/__tests__/eslint-isolation.test.ts`, `lib/__tests__/{systems-index,system-contract}.test.ts`; шляхи в `systems/d20/__tests__/rules/dice/{roll-d20,roll-mods}.test.ts` і `scripts/templates/systems/d20/srd/__tests__/feats-roll-mods.test.ts`

**Produces:**

```ts
// scripts/shared/system-requires.mjs
export const SHARED_DIR = '_shared';
export const isSystemDir = (name) => name !== SHARED_DIR;
// scripts/shared/shared-layer.ts
sharedModules(root: string): { file: string; consumers: string[] }[];   // consumers = id систем, тести не рахуються
// systems/_shared/rules/d20roll/roll-mods.ts
export interface RollModifier { kind: 'rollModifier'; roll: …; mode: …; below?; min?; maxMiss?; dice?; checkAbility?; rangeFeet? … }
```

`RollModifier` повторює всі поля нинішнього `z.infer<typeof RollModifierSchema>`; d20 реекспортує його типом.

- [ ] **Step 1:** до будь-яких змін коду: `pnpm install --frozen-lockfile`, скопіювати `.env.local` з основної теки, зняти еталон `pnpm battle-sweep` на профілях `d20`, `homm`, `wfrp` (аргументи в `scripts/sim/battle-sweep/args.ts`, лише локальна копія бази) у `.superpowers/sdd/orc-2e-wave1/sweep-before/`.
- [ ] **Step 2:** тести. `shared-layer.test.ts`: кожен імпорт `_shared` з ядра дозволяє `isAllowedCorePath`; `_shared` не імпортує `@/systems/<id>`; модуль без споживача = помилка; модулі з одним споживачем точно збігаються з ratchet-файлом; немає `meta.ts` і оголошень i18n. `eslint-isolation`: `_shared` → d20 заборонено; ядро → `_shared` заборонено, зокрема з файлу `SYSTEM_ROOTS`; d20 і wfrp → `_shared` дозволено; d20 → wfrp і далі заборонено. `systems-index`, `system-contract`: `_shared` не потрапляє в id.
- [ ] **Step 3:** `systemIdsIn`, `SYSTEM_IDS` в ESLint і список тек у `system-contract` фільтрують через `isSystemDir`. Для `_shared` додати блоки шарів `SYSTEM_LAYERS('_shared')`: `foreignSystemGroup` повертає для неї всі системи, для систем її не повертає. Новий плагін-зона `shared/zone` на `app|components|lib|types|scripts` (без тестів) **без** винятку `SYSTEM_ROOTS`, лише з `scripts/templates/systems/**` у винятках.
- [ ] **Step 4:** переглянути решту читачів теки `systems/`: `scripts/shared/system-ratchet/{surface,system-core-imports}.ts`, `lib/__tests__/helpers/{install-entries.ts,route-guards/module-routes.ts}`, `lib/__tests__/system-owned-namespaces.test.ts`. `_shared` або пропускається, або рахується окремо; ratchet-и не ростуть. Якщо `system-owned-namespaces` не пускає `battleD20` у `_shared` → зупинись і доповідай, винятків не додавай.
- [ ] **Step 5:** `git mv`, імпорти, `RollModifier`. Старих шляхів-реекспортів не лишати. `pnpm systems:index` не дає змін.
- [ ] **Step 6:** eslint на своїх файлах, `pnpm cycles`, коміт `feat(systems): the shared layer between systems and the core kit`.

### Task 2: Економіка дій і варіант фікстури

**Files:**
- Create: `lib/__tests__/fixtures/d6pool/extended.ts`, `lib/utils/rules/action-budgets/own-from-base.ts`
- Modify: `B/economy/{types,rules,budget,core,access}.ts`, `B/turn/start/turn-flags.ts`, `R/types/{turn,combat}.ts`, `B/balance/pace.ts`, `lib/hooks/mechanics/useActionBudgets.ts`, `components/rules/sections/ActionBudgetsSection.tsx`, `lib/utils/rules/presets/offered.ts`
- Test: `B/economy/__tests__/base-rules.test.ts`, `lib/utils/rules/action-budgets/__tests__/own-from-base.test.ts`; нові випадки в `B/balance/__tests__/pace.test.ts` і тестах `presets/__tests__`

**Produces:**

```ts
interface EconomyReset { …; take?: number }
RuleSystemTurn.actionsLost?(p: BattleParticipant, rules: Ruleset): number;
RuleSystemCombat.actionRules?: Pick<ActionBudgetsRules, 'budgets'|'costs'|'limits'> & { moveRest?: 'keep' | 'lose' };
type ActionRules = Pick<ActionBudgetsRules, …> & { moveRest?: 'keep' | 'lose' };
ownFromBase(rules: Pick<Ruleset, 'system' | 'actionBudgets'>): ActionBudgetsRules;   // завжди mode: 'own'
// extended.ts
export const D6POOL_EXTENDED: ResolvedRuleSystem;           // D6POOL_RESOLVED + усі нові хуки, росте з задачами
export const d6poolWith(patch: { combat?: Partial<RuleSystemCombat>; magic?: Partial<RuleSystemMagic>; limits?: SystemLimits }): ResolvedRuleSystem;
```

**Рішення:**
- Порядок у `reset`: `extra` → `lost` → `take`. Бюджети: `spent.main += min(take, залишок)`. `coreEconomy`: застосувати `spendMain` `min(take, mainLeft)` разів, тож додаткова дія з пулу гаситься першою. `take` передає лише другий, остаточний виклик у `turn-flags.ts`.
- `moveRest: 'lose'` діє у `spendOwnAction` (`access.ts`), коли `kind !== 'reaction'`, `use !== 'move'` і ціна > 0. Втрата = `min(remainingMovement, max(0, baseMovement × (uses.move − closedMoves.uses) − (movementUsed − closedMoves.walkedAt)))`, віднімається від `extraMovement`; після цього всі рухи закриті. Покупка руху, коли відкритих клітинок не лишилося, ставить `walkedAt` там, де їх почнуть проходити (подароване, пройдене раніше, не рахується); `closedMoves` скидається разом з `extraMovement`. Подарований рух лишається. Перевірити читачів `extraMovement`: від'ємне не показується гравцеві; `turn-state.ts` скидає його щоходу.
- «Свої» дії кампанії не успадковують `moveRest`: це канон бази, а не поле розділу.
- Незайманий розділ = рівний `ACTION_BUDGETS_DEFAULTS` без `mode`. Змінений розділ при поверненні на «свої» лишається, як був. Скопійований розділ отримує `recorded: 'keep'`, `extraAttacks: 'each'`.
- Екран у режимі системи показує `actionRulesOf(data) ?? section`, темп — за тими самими даними.
- `threeActions`, `manaThreeActions` і будь-який інший пресет, чий патч має `actionBudgets`, не пропонується базі з `combat.actionRules`. Кнопки `ACTION_BUDGET_PRESETS` на екрані ховаються так само.
- Темп своїх дій = `attacksOf(свої) / max(1, attacksOf(база))`, без `actionRules` дільник 1. Підняття до 1 лише коли своїх атак 0. `once` отримує те саме відношення.

**Фікстура:** `actionRules` { `main` 2, рух `main` 1, `moveRest: 'lose'` }, `actionUses` (attack, move, spell), `turn.actionsLost` читає число зі слота `d6pool`.

- [ ] **Step 1:** тести:

| Випадок | Очікування |
|---|---|
| база з `actionRules`, розділу кампанії немає | `budgets` = 2; дія за 2 після дії за 1 → `{ code: 'short', need: 2, left: 1 }` |
| `take` 1 / 5 | залишок 1 / 0; реакція ціла |
| `extra` 1 + `take` 1 | залишок 2 |
| `coreEconomy`, `take` 1; `take` 1 з пулом 1 | дію втрачено; лишилася одна дія |
| `lose`: купив 6, пройшов 3, удар | `remainingMovement` 0, `movementUsed` 3; новий рух дає 6 |
| `lose`: те саме з подарованими 2 | лишається 2 |
| `lose`: реакція посеред руху; `keep`: удар | залишок цілий |
| `ownFromBase` d6pool / d20 / змінений розділ | дії бази / нинішні типові / без змін |
| пресети | трьох дій немає для бази з діями, є для d20 |
| темп | свої = бази → 1; удвічі більше → 2; d20 із трьома → 3; 1 проти 2 → 0,5 |

- [ ] **Step 2:** реалізація за рішеннями; `lib/__tests__/economy-parity` і `core.test.ts` не чіпати.
- [ ] **Step 3:** eslint, коміт `feat(economy): the base's own turn can lose single actions and the rest of a move`.

### Task 3: Ступені й вердикт рятунку

**Files:**
- Create: `B/common/degree.ts`, `B/saves/verdict.ts`
- Modify: `R/types/combat.ts`, `B/saves/types.ts`, `B/spell/cast/outcome/save.ts`, `B/spell/cast/hit/effects.ts`, `B/spell/zones/{checks,fire}.ts`, `B/maneuvers/fire-burst.ts`, `lib/utils/abilities/engine/core/run/event-builders.ts` і його виклики (`turn-ending.ts`, `end-effects.ts`, `initial-save.ts`), `lib/utils/abilities/schema/conditions.ts`, `lib/utils/abilities/registry/{conditions,condition-fields,condition-describe}.ts`, `components/abilities/editor/ConditionEditor.tsx`, `types/battle/actions.ts` (записи рятунків), `components/systems/types.ts` і місце рендеру `ActionResult`, `messages/{uk,en}`
- Test: `B/saves/__tests__/verdict.test.ts`

**Produces:**

```ts
// degree.ts
export type Degree = 0 | 1 | 2 | 3;                         // крит. провал, провал, успіх, крит. успіх
export const isPass = (d: Degree) => d >= 2;
combat.degree?(input: { total: number; target: number; natural: number | null; rules: Ruleset }): Degree;
// saves/types.ts
export interface SaveVerdict { success: boolean; damageFactor: number; degree?: Degree; line?: LogLine }
export interface SaveVerdictInput {
    result: SaveRollResult; dc?: number; onSuccess: 'none' | 'half' | 'full';
    evasive: boolean;
    /** The target turned a failed save into a success after the roll */
    turned: boolean;
    target: BattleParticipant; rules: Ruleset;
}
RuleSystemSaves.verdict?(input: SaveVerdictInput): SaveVerdict;
// verdict.ts
saveVerdict(input: SaveVerdictInput): SaveVerdict;           // хук або нинішня таблиця
// event, condition, запис рятунку, Outcome.save, ZoneSave: degree?: Degree
// ActionResultProps: saves?: { targetId: string; success: boolean; degree?: Degree }[]
```

**Рішення:**
- Типова таблиця: `none` 0/1, `half` ½/1, `full` 1/1; `evasive` → `saves.evasion.factor(success, true)`. `evasive` рахує місце виклику, як тепер. Вогняний вибух передає `onSuccess: 'half'`, зона — `'half'`.
- Легендарний опір: `saves.resolve` іде перед вердиктом; `turned = !rolled.success && resolved.success`.
- `success`, `margin`, події, `markSaveImmunity` і умови беруть `verdict.success`. `saveCrit` d20 лишається перед `resolve`, як є.
- `damageFactor > 1`: у `effects.ts` множник для ефектів, що не є шкодою, — `min(1, factor)`. У зоні `halved` стає `scaled(factor)`; за `factor < 1` округлення `floor`, як тепер; умова `conditionReadsSave` далі вимикає масштабування.
- Умова `saveResult` отримує необов'язкове `degree` (0–3); воно звужує, а не замінює `result`. Поле в редакторі видно лише коли база має `combat.degree`.
- `verdict.line` замінює рядок `battleActions.spell.save` і `battleLog.spellFx.zoneSave`; автопровал теж віддає рядок системі.
- Рятунки на кінець ходу й початкові рятунки ефектів лише передають `degree` у подію, якщо вердикт його дав.

**Фікстура:** `degree`: ≥ ціль+3 → 3, ≥ ціль → 2, ≤ ціль−3 → 0, інакше 1; натуральні 6/1 зсувають на крок. `saves.verdict`: множник 0 / ½ / 1 / ×2 від кращого до гіршого, власний `line`.

- [ ] **Step 1:** тести: без хука 3 × 2 випадки таблиці + `evasive`; закляття, зона й вибух дають ті самі числа, що до зміни; `turned` перераховує множник (провал ×2 → успіх ½); множник 2 подвоює шкоду, а накладений стан, його тривалість і лікування ні; `degree` видно в події, умові й записі; база без хука ніде не пише `degree`; рядок журналу від системи замінює типовий в обох місцях.
- [ ] **Step 2:** реалізація. Нових UI-слотів немає.
- [ ] **Step 3:** eslint, коміт `feat(battle): a base may judge a save by degrees`.

### Task 4: Чотири гілки блоку «Перевірка»

**Files:**
- Modify: `lib/utils/abilities/schema/effects/{effects,nested-effects}.ts`, `lib/utils/abilities/registry/effects/{check,index}.ts`, `lib/utils/abilities/{class-columns,editor}.ts`, `lib/utils/abilities/engine/core/types.ts`, `lib/server/battles/mutations/check-roll/roll-entry.ts`, `components/abilities/flow/CheckEditor.tsx`, вікно кидка (`lib/hooks/battle/turn/useCheckRoll.ts` і його компонент), `lib/utils/rules/mechanics/mechanic-preview.ts` і місце показу шансів, `lib/utils/rules/share/check.ts`, книга правил (`lib/server/campaigns/rule-book/`), `lib/server/assistant/{reads/mechanic-guide,actions/mechanic-draft-view}.ts`, `messages/{uk,en}`
- Test: `lib/utils/abilities/registry/effects/__tests__/check-degrees.test.ts`; випадки в тестах `mechanic-preview`, `share`, `rule-book`

**Consumes:** `Degree`, `isPass`, `combat.degree` (задача 3), `D6POOL_EXTENDED`.

**Produces:**

```ts
CheckSchema: criticalSuccess?, criticalFailure?: NonRandomEffect[] (max 4)
checkBranches(e: CheckEffect): { key: 'criticalSuccess'|'success'|'failure'|'criticalFailure'; effects }[]   // єдиний обхід гілок
AbilityRunContext.onCheck?(degree: Degree): void;
MechanicOdds.check?: Record<'criticalSuccess'|'success'|'failure'|'criticalFailure', number>;
```

**Рішення:**
- Ступінь рахує `settleCheck`. `natural` передається лише коли кинуто один кубик із `combat.dice` гранями, інакше `null`: 6 на d6 не є «натуральною 20».
- З хуком успіх = `isPass(degree)`; без хука — `total >= atLeast`. Порожня критична гілка запускає звичайну того самого боку.
- «Провал, на якому нічого не висить» (`pushSettled`) враховує й `criticalFailure`. Правило «гілок хоч одна» рахує всі чотири.
- Усі обходи (`nested-effects`, `class-columns`, `roll-entry`, `share`) ідуть через `checkBranches`, щоб посилання на стани й шкали в критичних гілках знаходилися, перейменовувалися й перевірялися.
- Редактор показує критичні гілки, коли база має `combat.degree` **або** гілка вже заповнена (тоді з приміткою, що в цій системі вона не спрацює). Картка книги й опис — за тим самим правилом. Імпорт файлу обміну додає попередження, а не відмову.
- Журнал: параметр `degree` у наявних ключах `abilityText.log.check*`; без нього текст той самий.
- `check` у шансах є лише для механік із блоком `check`; частки рахуються від кинутих перевірок. Без хука критичні частки 0.

- [ ] **Step 1:** тести: чотири гілки за хуком; порожня критична = звичайна; без хука критичні не запускаються; 1d6 і 2d6 → `natural` за правилом; частки в сумі 1; перейменування шкали заходить у критичну гілку; `roll-entry` бачить додатковий хід у критичній гілці; круговий експорт-імпорт зберігає обидві; JSON механіки без нових полів після читання й запису не змінюється.
- [ ] **Step 2:** реалізація.
- [ ] **Step 3:** eslint, коміт `feat(mechanics): a check may have critical branches where the base has degrees`.

### Task 5: Межі системи й ранг 10

**Files:**
- Create: `R/limits.ts`, `lib/server/content/system-limits.ts`, `lib/hooks/systems/useSystemLimits.ts`, `L/ranks.ts`
- Modify: `R/types.ts` (`limits?`), `lib/constants/api-errors.ts`, усі місця рангу, DC і рівня зі специфікації (шов 3), а також знайдені понад неї: `lib/utils/abilities/schema/{ability,effects/leave-map,effects/state}.ts` (DC), `components/artifacts/casting/ItemSpellFields.tsx`, `lib/utils/spells/flow-model.ts`, `lib/utils/rules/player-hidden.ts` (`Array(9)`), `L/{schema,payment,conflicts,switch-payment}.ts`, `lib/utils/{battle/view/magic,spells/campaign-price}.ts` (прямі читання `charges.uses`), `components/rules/magic/{PriceTable,ChargesFields,RollFields}.tsx`; записи: `lib/server/content/resources/{spells,units}.ts`, `effects-guard.ts` і його виклики, каст у бою й поза боєм, мапа бою
- Test: `R/__tests__/limits.test.ts`, `L/__tests__/ranks.test.ts`

**Produces:**

```ts
interface SystemLimits { spellRank?: Range; dc?: Range; unitLevel?: Range; actionAmount?: { max: number } }
type LimitKind = keyof SystemLimits;
DEFAULT_LIMITS = { spellRank: 0–9, dc: 5–30, unitLevel: 1–30, actionAmount: 1–9 };
systemLimitsOf(rules: Pick<Ruleset, 'system'>): Required<…>;            // з типовими
limitOf(rules, kind, place?: Range): Range;                             // межа системи, інакше межа місця, інакше типова
assertWithinSystemLimits(rules, kind, value, place?): void;             // ContentError 422 LIMIT_EXCEEDED { kind, min, max }
assertEffectLimits(system, abilities, existing): void;                  // той самий прохід, що effects-guard
useSystemLimits(campaignId: string): Required<SystemLimits>;
// L/ranks.ts
byRank(rules, layers: MagicLayersRules): MagicLayersRules;              // довжина цін = найвищий ранг системи
```

**Рішення:**
- Конверт Zod: ранг 0–10, DC 1–60, рівень істоти −1…30. Нижня межа 1 там, де ранг 0 не мав сенсу, лишається 1. `d20/rules/choices/definitions/schema.ts` та інші схеми в `systems/d20` лишаються на 9: це правила d20. Константа `MAX_SPELL_LEVEL` лишається типовою, конверт — нова `SPELL_RANK_CAP = 10`.
- Місця з власною нинішньою межею передають її як `place`: DC небезпеки мапи 1–40, DC здібностей 1–30 і 1–40.
- Перевіряється лише змінене: наявне значення поза межею можна зберегти назад.
- `byLevel` приймає 9 або 10 чисел. `byRank` викликає `layersInForce`; два прямі читання `charges.uses` переходять на нього. Система з рангом 9 бачить масив як є, без копії (той самий об'єкт).
- 10-те число: `DEFAULT_TENTH = 15`; ціна = `round(15 × v[8] / 13)`, не менше `v[8]`, у межах поля (999 і 99); заряди = `uses[8]`. Константи типових масивів не подовжуються: їх порівнює `switch-payment.ts` (`same` звіряє перші 9).
- Перехід ресурсу бере силу слота через той самий `byRank`.
- `LIMIT_EXCEEDED` має текст у `messages/{uk,en}` з `{min}` і `{max}`; `kind` перекладається.

**Фікстура:** `limits { spellRank 0–3, dc 1–12, unitLevel 0–10, actionAmount 2 }`.

- [ ] **Step 1:** тести: типові дорівнюють нинішнім літералам; d6pool: ранг 4, DC 13, рівень 11, ціна 3 → 422 із параметрами; ранг 10 у d20 (закляття, каст, `maxSlotLevel` здібності) → 422; збережене поза межею читається і зберігається без змін; 9 цін d20 → той самий об'єкт; ранг 10: типові → 15, ціни ×10 → 150, `healthPrices` 99 → 99, заряди = 9-те; перехід слоти → мана → слоти з рангом 10 повертає ті самі позначки; `player-hidden` ховає всі ціни; патч правил із 8 чи 11 числами → 400.
- [ ] **Step 2:** реалізація: спершу схеми й `limits.ts`, потім записи, потім форми.
- [ ] **Step 3:** `grep -rnE "\.max\(9\)|\|\| 9|Array\(9\)" lib components`: кожен залишок або не ранг, або пояснений у звіті. Eslint, коміт `feat(rules): limits of ranks, DCs and levels come from the base`.

### Task 6: Словники навичок і типів шкоди

**Files:**
- Create: `R/damage-types.ts`
- Modify: `R/{meta,vocab,skill-keys}.ts`, `systems/{d20,wfrp}/meta.ts`, `lib/constants/battle/damage.ts`, `lib/constants/characters/skill-levels.ts`, `lib/utils/characters/skills/cards.ts`, `components/characters/skills/CharacterSkillsSection.tsx`, `lib/utils/abilities/registry/{labels,effects/static,effects/flags/kit,effects/hp/push-dot-fields}.ts`, `lib/utils/abilities/schema/{flags/flag,effects/state,effects/modifier}.ts`, `lib/schemas/characters/out-of-combat.ts`, `B/resistance/match.ts`, `B/balance/resist.ts`, `B/damage/breakdown-helpers.ts`, `lib/utils/abilities/templates/kit.ts`, `lib/schemas/battle/battles.ts:111`, пікери `UnitAttackProfileFields`, `BrushSettingsCard`, `MapCellToolsSection`, `TerrainSegmentEditor`, `useActiveToolChip`; споживачі в `systems/{d20,wfrpcorruption}`
- Test: `R/__tests__/vocab-dictionaries.test.ts`

**Produces:**

```ts
VocabShapes.damageTypes: { id: string; family?: 'physical'; fx?: FxElement; label: AppMessageKey };
VocabShapes.skillPatterns: { id: string };       // id = джерело regex без ^$, напр. 'lore:[a-z0-9-]{1,40}'
damageTypesOf(system: SystemSelection): readonly DamageType[];      // лише склад кампанії; порожньо → об'єднання всіх
isPhysicalType(system: SystemSelection | undefined, id: string): boolean;
skillAbilityOf(system: SystemSelection, id: string): AbilityKey | undefined;
isSkillKey(id: string): boolean;                 // список або шаблон
```

**Рішення:**
- `skillPattern` зі специфікації стає `vocab.skillPatterns`: усі поля `vocab` — списки, так працюють `moduleVocab` і `vocabOwner`.
- d20 оголошує нинішні 14 типів у тому самому порядку. wfrp оголошує ті самі 14, тож його пікери не міняються. Константа `DAMAGE_ELEMENT_OPTIONS` зникає. `physical`, `all`, `spell`, `magic` — слова ядра у флагах опору; `isPhysicalType(…, 'physical')` завжди `true`.
- UI й форми беруть `sheet.skills` системи кампанії. Схеми збережених даних приймають об'єднання всіх систем плюс шаблони. `readSkillLevels` не губить ключів за шаблоном.
- `skillAbility(skill)` лишається для файлів у `systems/d20` (своя система); у ядрі — `skillAbilityOf`.
- Небезпека мапи: `type` — рядок до 40 символів; запис перевіряє `damageTypesOf`, збережене раніше лишається.

- [ ] **Step 1:** тести: `damageTypesOf(d20)` за id і порядком дорівнює списку з 14, записаному в тесті літералом; те саме для wfrp; кожен `label` перекладено в uk і en; фізична родина = `bludgeoning`, `piercing`, `slashing`; навички d6pool не бачать d20; той самий id у двох системах дає різний атрибут; `lore:smithing` проходить схему з шаблоном, `lore:` ні; невідомий тип небезпеки → 422; опір `physical` ріже `slashing` і не ріже `fire`.
- [ ] **Step 2:** реалізація. `SKILL_KEYS` у ядрі лишається тільки в схемах збережених даних.
- [ ] **Step 3:** eslint, коміт `feat(rules): skill and damage type lists come from the system of the campaign`.

### Task 7: `combat.mitigate`

**Files:**
- Create: `B/damage/system-mitigate.ts`
- Modify: `R/types/{combat,hit}.ts`, `lib/utils/abilities/engine/core/types.ts`, `lib/utils/abilities/registry/effects/hp/hp.ts`, `B/spell/zones/fire.ts`, `B/turn/effects.ts`, `B/grid/obstacles/hazard.ts`, `B/spell/pending-hits.ts`, `B/attack/process/hit/{damage,rider,thorns}.ts`, `B/attack/process/miss.ts`, `B/damage/resisted-ability-damage.ts`
- Test: `B/damage/__tests__/system-mitigate.test.ts`

**Produces:**

```ts
type DamageSource = 'ability' | 'zone' | 'dot' | 'hazard' | 'pending' | 'rider' | 'thorns' | 'extra';
combat.mitigate?(input: MitigateDamageInput): { amount: number; steps: MitigateStep[] } | undefined;
mitigateBySystem(input: MitigateDamageInput): { amount: number; steps: DamageStep[] };
AbilityRunContext.damageSource?: 'zone';
```

**Рішення:**
- Повертається вузький результат, а не `MitigateResult`: `afterHit`, `redirectTo` і `attackerUpdate` ці місця виконати не можуть.
- Виклик після `applyResistance`, лише за `amount > 0`; результат цілий і не нижчий за 0.
- `hp.ts`: викликається й тоді, коли `applyResistance` пропущено (немає `damageType` або база не ріже шкоду здібностей). Летальна шкода не пом'якшується. `source` = `ctx.damageSource ?? 'ability'`; зона ставить `'zone'`.
- `miss.ts` (гарантована шкода) і `hit/damage.ts` (додаткова) — `'extra'`. Базова шкода зброї лишається за `combat.damage`, закляття — за `soakSpellDamage`; подвійного виклику немає.
- `pending-hits.ts` і `thorns.ts` отримують `rng` з контексту.
- Журнал періодичної шкоди: зменшення → `dotReduced`, збільшення → звичайний `dot` з підсумком.

**Фікстура:** `mitigate` −1 від усього; ціль із позначкою в слоті отримує +2.

- [ ] **Step 1:** тести: для кожного з 8 джерел без хука сума й журнал ті самі, з d6pool −1; +2 збільшує; шкода 1 → 0, не від'ємна; імунна ціль з +2 → 0; летальна не зменшується; зона викликає хук один раз із `source: 'zone'`; кроки видно в `damageSteps` там, де місце їх пише.
- [ ] **Step 2:** реалізація; eslint; коміт `feat(battle): a base may soften damage from every source`.

### Task 8: `magic.ownPay`

**Files:**
- Create: `B/spell/pay/own-pay.ts`
- Modify: `R/types/magic.ts`, `B/spell/pay/{resource,reader,share,build,units}.ts`, усі виклики `castResourceOf` (`grep -rn "castResourceOf(" lib`: 17 файлів), `B/view/magic.ts`, `lib/utils/spells/campaign-price.ts`, `lib/hooks/spells/text/useCampaignPricing.ts`, `components/spells/page/{SpellUpcastTable,SpellFlowSteps}.tsx`, `lib/utils/characters/sheet/magic-layer.ts`
- Test: `B/spell/pay/__tests__/own-pay.test.ts`; випадки в `lib/utils/spells/__tests__/campaign-price.test.ts` і `magic-layer.test.ts`

**Produces:**

```ts
magic.ownPay?(spell: { id: string; level: number; casting?: object | null }): RuleSystemMagicResource | undefined;
ownPayOf(rules: Pick<Ruleset, 'system'>, spell: PricedSpell | null): RuleSystemMagicResource | undefined;
castResourceOf(rules, caster, spell: PricedSpell | null): RuleSystemMagicResource | undefined;
spendShare(rules, caster, spell: PricedSpell, choice, share?): BattleParticipant;
halvable(share, caster, slotKey, spell): CastShare;
priceRow(levels, spell?); paysWithoutSlots(rules, spell?);
```

**Рішення:**
- Третій параметр `castResourceOf` обов'язковий: tsc показує кожне місце. `null` = питають про запас героя загалом (`hasAvailable` у `useMyTurn`, `poolLabel`, `cards.ts`, `convert/reserve.ts`).
- `ownPay` перевіряється першим: до шару кампанії й `withHealth`, для героїв та істот.
- `payOptions` і `canAfford` для такого закляття йдуть гілкою «без шару»; `isFree` шару не питають.
- `spellPriceTag`, `spellCounter`, `payBlockReason`, `testFailLine`, `campaignPriceTag` → `undefined`; рядка цін за рангами немає. Свій підпис ціни база дасть у хвилі 2.
- `build.ts` і `units.ts` не створюють для нього копій, зарядів і місць; тому й перехід ресурсу його не бачить.
- Кидок кампанії діє. Половина ціни за провал неможлива → повна, як для слотів; `none` нічого не бере.

**Фікстура:** закляття `edge-bolt` платить з пулу `edge`.

- [ ] **Step 1:** тести: 7 оплат × `shortfall` refuse/health: `edge` −1, запас кампанії й HP цілі; порожній `edge` → відмова, здоров'я не пропонується; сусіднє закляття платить як раніше; кидок кампанії кидається, провал із `half` бере 1; копії й заряди для нього не створено; перехід мана → копії його не згадує; цінників немає в бібліотеці, на сторінці й аркуші; без хука `campaign-price.test.ts` без змін.
- [ ] **Step 2:** реалізація; eslint; коміт `feat(magic): a base may pay for some spells outside the campaign's payment`.

### Task 9: Документація, прогін і рев'ю

**Files:** `docs/architecture/{rule-systems,battle,balance}.md`, `docs/STATUS.md`

- [ ] **Step 1:** `rule-systems.md`: рядок на кожен хук (`actionRules.moveRest`, `turn.actionsLost`, `combat.degree`, `saves.verdict`, `limits`, `vocab.skillPatterns`, `vocab.damageTypes`, `combat.mitigate`, `magic.ownPay`), розділ «Спільний шар» (розташування, напрямок імпортів, ratchet). `battle.md`: вердикт і порядок пом'якшення. `balance.md`: темп відносно бази. Запис `whats-new` не потрібен: гравець змін не бачить.
- [ ] **Step 2:** єдиний прогін, послідовно: `pnpm typecheck`, `pnpm cycles`, `pnpm lint:dirs --changed main`, `pnpm test:ratchets`, `pnpm test:run`. Виправлення перевіряти `pnpm test:related`.
- [ ] **Step 3:** `git diff main -- '**/__tests__/**'`: наявні очікування не змінені, крім шляхів двох файлів. `git diff main -- ratchets`: лише новий файл.
- [ ] **Step 4:** `pnpm battle-sweep` на тих самих профілях і зернах; порівняти з еталоном задачі 1: відмінностей немає.
- [ ] **Step 5:** `/simplify` одним агентом, потім фінальне рев'ю Opus усієї гілки за Review Focus і межами шарів.
- [ ] **Step 6:** жива перевірка (Sonnet, `next start`, свіжа кампанія, після неї видалити): d20 зі своїми трьома діями й маною — каст, рятунок від зони, періодична шкода, механіка з «Перевіркою»; HOMM і Warhammer — по одному бою; редактори закляття, істоти й правил відкриваються з нинішніми межами. Preview-збірка коштує грошей: чи потрібна вона, спитати власника; без неї у звіті прямо написати, що стейдж не перевірено.
- [ ] **Step 7:** коміт документації, звіт власникові. Злиття в main — лише за «так».

## Порядок і виконавці

Задачі послідовні: 4 спирається на 3, 5–8 дописують ту саму фікстуру. Пакети для Sonnet: **1–2**, **3–4**, **5**, **6**, **7–8**; задача 9 — Sonnet, рев'ю — Opus. Рев'ю після кожної задачі немає (правило власника), одне фінальне. Разом близько 8 запусків агентів.
