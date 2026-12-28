# Дії за хід (етап 2: 2а і 2б) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 2а: стан дій читають і міняють лише через `economyOf(rules)`, гра побайтно та сама. 2б: ДМ задає бюджети, ціни й ліміти, баланс рахує темп.

**Architecture:** `economyOf` вибирає `coreEconomy` (нинішні прапорці) або `budgetEconomy` (розділ кампанії `actionBudgets` чи дані бази `combat.actionRules`). Стан бюджету: `battleData.actionBudget` у колонці `state`; прапорці при ньому похідні.

**Spec:** [2026-12-27-action-budgets-stage2-design.md](../specs/2026-12-27-action-budgets-stage2-design.md). Код звірено на `d03f761042`: перед задачею звір файл.

## Global Constraints

- 2а не міняє жодного очікування тестів, форми збереження, дельт, текстів і порядку `rng`. Дивацтва зі специфікації переносяться, а не виправляються.
- Типовий розділ (`mode: 'system'`) повертає **той самий об'єкт** `coreEconomy`; `actionBudget` в учасників не з'являється.
- Ядро не називає систем і модулів. ORC 2e бере цей шов і дає дані `combat.actionRules`; другого шва немає.
- Реакція: одна, прапорцем, в обох економіках.
- Компоненти не імпортують `@/lib/api/*`. Тексти в `messages/{uk,en}` одним комітом. Коментарі мінімальні, англійською.
- Виконавець запускає лише свої 1–3 тестові файли. `tsc`, ratchets, повний прогін, симулятори й браузер робить координатор, по одному. Без push.

## Review Focus

1. **Читач повз шов** показує «дії немає», коли лишилося 2 з 3, або дозволяє зайву (задачі 3–6, ratchet).
2. **Втрату зроблено витратою:** критичний ефект чи паніка зняли стан «до власної дії» (задача 3).
3. **Подвійна або пропущена плата:** перший удар «Додаткової атаки», друга рука, довге закляття, контрзакляття, `actionSpent` (задачі 9, 10).
4. **Рух:** плата за непройдене після удару нагоди; тягнути схопленого коштує вдвічі; примусовий рух став платним (задача 11).
5. **`actionBudget` потрапив у `snapshot`**: змінюється `snapshotHash`, кожна дія пише весь знімок (задача 8).
6. **Фантом або призваний** успадкував витрачений бюджет господаря (задача 9).
7. **Екран підготовки й старт бою** порахували різний темп; темп узято з `withoutMechanics` (задача 12).
8. **Похідний прапорець** пишуть у двох місцях (задача 9).

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/battle/economy/{types,access,core}.ts` | контракт, `economyOf`, нинішня логіка |
| `lib/utils/battle/economy/{budget,price,state}.ts` | бюджети, ціна, єдиний запис похідних прапорців |
| `lib/utils/battle/economy/move.ts` | рух за дію |
| `lib/utils/battle/economy/flags.ts` | `freshActionFlags()` замість семи літералів |
| `lib/utils/rules/action-budgets/{schema,presets,conflicts}.ts` | розділ, набори, попередження |
| `lib/utils/battle/balance/pace.ts` | атаки за хід, темп |
| `components/rules/sections/ActionBudgetsSection.tsx`, `components/rules/action-budgets/*` | екран правил |
| `components/battle/turn/dock/BudgetPips.tsx` | позначки дій |
| `lib/__tests__/economy-parity/*` | записані бої |

---

# Частина 2а

### Task 1: Записати нинішні відповіді (до будь-якої зміни коду)

**Files:** Create `lib/__tests__/economy-parity/{harness,random,quirks,client-view}.ts`, `recorded.json`, `parity.test.ts`

- Каркас узяти з `courage-parity/harness.ts` і `opportunity/{kit,random}.ts`; спільне винести, не копіювати.
- 200 зерен на `dnd5e`, `homm`, `wfrp`, 50 на `d6pool`. Кроки: атака, друга рука, закляття (дія, бонусна, реакція, довге), уміння, базова дія, рух, зона, спорядження, легендарна, хід; для Warhammer його мутації. Кожен третій крок свідомо зайвий: дії вже немає.
- На крок один хеш: учасники, події, код і текст відмови, лічильник `rng`, `client-view` (`turnExhausted`, `canStartAttack`, `costBlocked`, `actionTiles`, `coreActionAvailability`) для кожного учасника.
- `quirks.ts`: шість дивацтв зі специфікації, кожне окремим іменованим випадком із повним станом, а не хешем.
- [x] Два записи поспіль однакові. Commit `test(battle): record how actions are spent today`

### Task 2: Контракт і `coreEconomy` (один виконавець, до розгалуження)

**Files:** Create `lib/utils/battle/economy/{types,access,core,flags}.ts`, `economy/__tests__/core.test.ts`; Modify `lib/utils/battle/participant/helpers.ts`, `lib/utils/battle/kit/index.ts`

```ts
type SpendKind = 'main' | 'minor' | 'reaction';
interface RuleSystemEconomy {
    blocker(p, cost: ActionCost, rules): EconomyBlock | null;
    spend(p, cost: ActionCost, rules): BattleParticipant;                  // лише стан дій
    lose(p, kinds: readonly SpendKind[], opts?: { all?: true }): BattleParticipant;  // all: ще й запас додаткових дій
    restore(p, kinds: readonly SpendKind[]): BattleParticipant;            // refresh*, повернена реакція
    grant(p, n: number): BattleParticipant;                                // «+n дій»
    reset(p, ctx: { rules: Ruleset; lost: readonly SpendKind[]; extra: number }): BattleParticipant;
    left(p, rules): { kind: SpendKind; left: number; max: number }[];
    untouched(p): boolean;                                                 // без rules: питає умова `freeTurn`
}
export const economyOf = (rules: Pick<Ruleset, 'system'>): RuleSystemEconomy;   // у 2а завжди coreEconomy
export const canPay = (p, cost, rules) => economyOf(rules).blocker(p, cost, rules) === null;
export function spendOwnAction(p, cost: ActionCost, rules): BattleParticipant;  // spend + endOwnActionStates
```

- `helpers.ts`: `applyMainActionUsed(p, rules, use?)` і `applyBonusActionUsed(p, rules, use?)` стають обгортками `spendOwnAction`; правило «дія або бонусна» переходить у `coreEconomy.spend`.
- `coreEconomy.blocker` для `main` дивиться лише на прапорець, не на `pendingExtraActions` (дивацтво 1). `canStartAttack` питає ще й `left`.
- Поки смуги не перейшли, старі виклики без `rules` компілюються через тимчасову перевантажену форму; її прибирає задача 7.
- [x] Тести: кожен метод проти нинішньої функції на таблиці «прапорець × запас 0/1/2 × Сповільнення»; `lose` не знімає стану «до власної дії», `spendOwnAction` знімає; `lose all` пише `pendingExtraActions: 0` там, де це робить `forced`.
- [x] Commit `refactor(battle): one contract for spending actions`

### Task 3: Рушій — смуга А

**Files:** Modify у `lib/utils/battle/`: `attack/{attacks-left,crit/critical,process/attack-run}.ts`, `attack-phase/{request,strike-back}.ts`, `checks/strike-refund.ts`, `interaction/can-start-attack.ts`, `maneuvers/dive.ts`, `participant/{ability-block,restricted-actions}.ts`, `pipeline/ability-use.ts`, `turn/{advance-turn,berserk,start/turn-flags}.ts`, `store/upgrade-ready-scales.ts`, `grid/placement/return-to-start.ts`, `view/dock/turn-exhausted.ts`; `lib/utils/abilities/registry/{conditions,effects/{forced,summon,state/index,state/conditions}}.ts`; сім літералів → `freshActionFlags()`

- `availableActions` і `withRestrictedLeft` беруть число з `left`. `attackCounter` і `restrictedOnly` отримують `rules`.
- `strike-back`: `spend` реакції лише на останній дозволений удар; `strike-refund`: `restore`.
- [x] Паритет задачі 1 без відмінностей; наявні тести лише з новим аргументом.
- [x] Commit `refactor(battle): attacks, abilities and turns ask the economy`

### Task 4: Закляття, зони, маршрути — смуга Б

**Files:** Modify `lib/utils/battle/{spell/cast/steps/finish,spell/source/long-cast,spell/zones/move,fog/sensor-move,flows/spell/grants,view/dock/hero,reaction/execute}.ts`, `lib/server/battles/mutations/{spell/{cast-preflight,cast-counter},swap-gear/swap-gear-mutation}.ts`

- `spendCastEconomy(p, spell, src, rules)`: `long` = `main`; закляття-реакція через `spendOwnAction`, `reaction/execute` через `spend` (дивацтво 4).
- Тексти відмов лишаються на місцях виклику.
- [x] Паритет; тести закляття й контрзакляття без нових очікувань.
- [x] Commit `refactor(battle): spells and zones ask the economy`

### Task 5: Системи — смуга В

**Files:** Modify `systems/d20/rules/{actions/{availability,run/index},conditions/apply,initiative/swap,reactions/{reaction,readied}}.ts`, `systems/offhand/rules/off-hand.ts`, `systems/wfrp/**` (6 мутацій, `momentum/hold.ts`), `systems/wfrpmagic/**` (3 мутації, `war-wizard.ts`), `systems/wfrppsychology/server/intimidate-mutation.ts`

- `systems/opportunity` не чіпати: його видаляє 1в. Якщо «так» на видалення ще немає, один рядок запису реакції переводить ця задача.
- `talent-action` пише прапорець напряму: `lose(['main'])`, не `spend`.
- [x] Паритет `wfrp` і `dnd5e`; золоті тести Warhammer без змін.
- [x] Commit `refactor(systems): actions are spent through the economy`

### Task 6: Екрани — смуга Г, після 3 і 4

**Files:** Modify `lib/hooks/battle/{attack/{useGearSwap,useAbilityPicker},turn/usePlayerTurn}.ts`, `HeroCluster.tsx`, чотири панелі `systems/wfrp*/hooks`

- Лише `canPay` і `left` замість прапорців; вигляд той самий.
- [x] Наявні тести екранів без правок. Commit `refactor(battle): the turn panel asks the economy`

### Task 7: Доказ 2а — інтегратор

- Прибрати перевантажену форму. Ratchet `lib/__tests__/action-flag-readers.test.ts` (у `RATCHET_TESTS`): `hasUsed*` і `pendingExtraActions` поза `economy/`, сховищем, приховуванням, типами, превью-учасниками й `scripts/sim` = 0.
- Виправити розділ 1 специфікації ORC хвилі 1: посилання на цей шов замість власного.
- [x] Паритет, `tsc`, повний прогін один раз, `battle-sweep` на тих самих зернах до й після: нуль відмінностей. Одне рев'ю Opus.
- [x] Commit `test(battle): the action seam changes nothing`

**2а готова:** можна зливати окремо; ORC 2e може стартувати від цього коміту.

# Частина 2б

## Що показала 2а (прочитати перед задачею 8)

Відхилення від плану 2а: у контракті є ще `expire` (запас гине наприкінці ходу), а `reset` має `writePool` для додаткового ходу. Без цих пунктів бюджети зламаються мовчки:

1. `lose`, `restore`, `grant`, `expire`, `untouched` не отримують `rules`, а бюджету потрібен `perTurn`. Дати `rules` або повертати з `economyOf` об'єкт, прив'язаний до правил (кеш на об'єкт правил; `mode: 'system'` = той самий `coreEconomy`). `economyOf` приймає `Pick<Ruleset, 'system'>`: розширити на `actionBudgets`.
2. `turnUntouched(p)` не йде через `economyOf` (умова `freeTurn`, `initiative/swap`, `open-upgrade-check`): має дивитися на `actionBudget.spent`, інакше хід із 1 витраченою дією з 3 здається неторканим.
3. `registry/effects/summon.ts` (підняти мертвого) і `phantom-summon.ts` копіюють `battleData`: `actionBudget` треба прибрати в обох. У задачі 9 був лише фантом.
4. `lose(['main'])` без `all` означає і пропуск дії (весь бюджет), і ціну піке та in-fighting. Піке вже заплатило як уміння: рішення потрібне до задачі 9, інакше воно забере весь хід.
5. «Уже діяв» досі питають як `!canPay(main)`: `grid/placement/return-to-start`, `attackCounter`, `turnExhausted`, `turn/berserk`, а якщо Warhammer колись отримає бюджети, то й `momentum/hold`, `war-wizard`.
6. `canStartAttack` питає «чи щось лишилося», а не «чи вистачає на атаку»; `restrictedOnly` порівнює кількість дій з одиницями бюджету.
7. Виклики без `use` (`turnExhausted`, `usePlayerTurn` тричі, `return-to-start`, `berserk`) не мають ціни.
8. Ціну закляття складають у шести місцях: `cast-preflight`, `spendCastEconomy`, `costBlocked`, `canCastBonusSpell`, `HeroCluster` (завжди `main`), `long-cast`. `costOfSpell` замінює всі одним комітом.
9. `use` завжди `ability`, також для вмінь предметів: рядку `item` потрібне походження вміння в `abilityBlock`, `ability-use`, `useAbilityPicker`.
10. Друга рука: перевірка `minor/secondAttack`, а в базі без бонусної дії оплата `main/attack` (`attack-run.ts`). Ривок Warhammer перевіряють як `action:charge`, платить потім атака.
11. `canPay` губить `EconomyBlock`: відмови з `need` і `left` кличуть `blocker` (першими `spentBlock`, `assertMainHandAvailable`).
12. `economy-parity/client-view.ts` сам читає прапорці для плиток: у 2б перевести на `canPay`.

**Рішення перед 2б (27.12.2026, пункт 4 затвердив власник, решту координатор):**

- **Пункт 4.** Піке бере лише свою ціну: зліт не забирає нічого понад те, що вже заплатило вміння, а посадка наступного ходу коштує одне вміння (не більше, ніж лишилося). Те саме для in-fighting. Пропуск дії, паніка й примус забирають увесь бюджет.
- **Пункт 1.** Контракт без `rules` лишається: `economyOf(rules)` повертає економіку, прив'язану до розділу (кеш `WeakMap` на об'єкт даних), `mode: 'system'` = той самий `coreEconomy`.
- **Пункт 2.** `turnUntouched` отримує `rules` і йде через `economyOf`. **Пункт 5.** Для «уже діяв» окремий метод `acted`.
- «Записана» бонусна = `kind: 'minor'` для всього, крім `gear` і `secondAttack` (там бонусна є ціною бази, тож рядок правила діє завжди). Явна `actionAmount` рахується в записаному бюджеті (дія → `main`, бонусна → `minor`).
- База без `actionUses` свій розділ кампанії не слухає: Warhammer грає за `coreEconomy`, навіть якщо розділ імпортовано.

### Task 8: Контракти 2б (один виконавець, до розгалуження)

**Files:** Create `lib/utils/rules/action-budgets/{schema,presets}.ts`; Modify `rules/{section-shapes,core-sections,defaults}.ts`, `rules/systems/types/combat.ts`, `types/battle.ts`, `store/{types,split-participant,participant-patch}.ts`, `view/redaction/player-fields.ts`, `lib/utils/spells/model/schema.ts`, `lib/utils/abilities/schema/ability.ts`, `assistant/actions/content/operations.ts`, `messages/{uk,en}`

```ts
export const ActionBudgetsShape;  export type ActionBudgetsRules;        // поля зі специфікації, «2б: правила»
interface ActionBudgetState { spent?: Record<string, number>; extra?: Record<string, number>; uses?: Record<string, number> }
// battleData.actionBudget?: ActionBudgetState  → ParticipantState, patchable, CLEARABLE, 'public'
combat.actionRules?: Pick<ActionBudgetsRules, 'budgets' | 'costs' | 'limits'>;   // три дії бази (ORC 2e)
combat.actionUses?: readonly { use: ActionUse; label: AppMessageKey; move?: true }[];   // що показує форма; немає = лише читання
// spell.definition.actionAmount?, ability.actionAmount?: 1..9
```

- Порятунок поелементно; без `main` розділ читається як `system`. Ціна на невідомий бюджет → рядок відкидається.
- `actionBudgets` виключити з `AI_RULE_SECTIONS`.
- [ ] Тести: порожній розділ = типовий; зіпсована ціна не губить бюджетів; п'ятий бюджет, `perTurn` 10, ціна атаки 0 → відхилено; золоті знімки правил отримують лише новий розділ; збереження й читання учасника з полем і без; `snapshotHash` від поля не залежить.
- [ ] Commit `feat(rules): contracts of the action budgets`

### Task 9: `budgetEconomy` — смуга А

**Files:** Create `economy/{budget,price,state}.ts`; Modify `economy/access.ts`, `attack/attacks-left.ts`, `summon/phantom-summon.ts`

```ts
export function actionRulesOf(rules: Ruleset): ActionRules | null;                 // кампанія → база → null
export function priceOf(cost: ActionCost, rules: ActionRules): { budget: string; amount: number };
export function withBudget(p, next: ActionBudgetState | undefined, rules: ActionRules): BattleParticipant;  // єдиний запис похідних прапорців
```

- `left = perTurn + extra − spent`. `reset`: поле прибрати, `extra.main` = `actionsPerTurn`, `lost` = витрачено все. `untouched` = немає `spent`.
- `blocker`: спершу ліміт, потім ціна. `amount` обрізається до `perTurn`. `minor` без такого бюджету в базі з бонусною → запас 0.
- `spendFromPool`: за `extraAttacks: 'once'` друга покупка атаки дає 0 додаткових ударів (`uses.attack`).
- [ ] Тести: 3 дії × ціна 1/2/3; ліміт; `extraActions`, `refreshAction`, `actionsPerTurn`, пропуск дії, паніка, Сповільнення, Прискорення «лише атака»; додатковий хід; фантом і призваний; база з `actionRules` (окремий варіант фікстури `d6pool` із 3 діями, сама `d6pool` не міняється) дає ті самі відповіді, що й розділ кампанії.
- [ ] **1/1 без цін** на записаних боях задачі 1: ті самі події й `rng`; відмінності лише дивацтва 1 і 2, списком.
- [ ] Commit `feat(battle): a turn may have several actions`

### Task 10: Ціна кожної дії — смуга Б, після 9

**Files:** Modify місця задач 3–5, де будується `ActionCost`: `use` і `amount`; `systems/d20/rules/actions/**`, `lib/utils/battle/{spell/**,pipeline/ability-use,flows/spell/costs}.ts`, `cast-preflight.ts`

- Єдиний будівник: `costOfSpell(spell, rules)`, `costOfAbility(ability, rules)`, `costOfCoreAction(key, actor, ps)`. Порядок ціни зі специфікації; `recorded` діє лише на записане `bonusAction`.
- Хитрість («Ривок бонусною») = записана бонусна. Влучення «Легкою зброєю» без бонусної (`free`) лишається безкоштовним.
- Нова відмова `errors.notEnoughActions { need, left }` і `errors.actionLimit`; у `coreEconomy` старі тексти.
- [ ] Тести: приклад власника (3 дії, магія бонусна): 3 атаки + закляття, четверта й друге закляття відмовлені; явна ціна сильніша за правило; `keep` і `replace`; довге закляття 2 дії × 3 ходи; збите контрзакляттям; `noAction`, вільний і легендарний каст не платять і не рахуються; відмова нічого не міняє; провал кидка 3б платить дії повністю, ману за `onFail.cost`.
- [ ] Commit `feat(battle): every action has a price`

### Task 11: Рух за дію — смуга В, після 9

**Files:** Create `economy/move.ts`; Modify `grid/movement/movement-budget.ts`, `lib/server/battles/mutations/move/walk-move.ts`, `systems/d20/rules/actions/{movement,availability,run/handlers}.ts`, `spell/source/grant-move.ts`, `spell/zones/triggers.ts`

```ts
export const movePriced = (rules): boolean;
export function reachableMovement(p, rules): number;          // залишок + швидкість × скільки ще можна купити
export function payMove(p, rules): BattleParticipant;         // докуповує, доки movementUsed > allowance
export const movesFor = (p, cells: number, rules): number;    // для підпису «2 дії»
```

- `movementBudget` = `base × uses.move + extraMovement`, коли рух платний; за `forcedAction` і в лабіринті як нині.
- `payMove` один раз після руху, за справді витраченими клітинками. Маршрути без ціни не змінюються ні на байт.
- [ ] Тести: 6 клітинок = 1 дія, 7 = 2; решта руху після атаки; зупинив удар нагоди; тягне схопленого; встати без купленого руху; ривок; швидкість 0; ДМ, «Удар і повернення», втеча безкоштовні; не вистачає дій → недосяжно.
- [ ] Commit `feat(battle): moving may cost an action`

### Task 12: Баланс — смуга Г

**Files:** Create `balance/pace.ts`; Modify `balance/{party-power,enemy-scale,hit-chance,fair,setup,pick}.ts`, `balance/character-stats.ts`, `balance/balance-post.ts`, `start/start-fair-scaling.ts` (останні три в `lib/server/battles`), `types/battle/setup.ts`

```ts
export function attacksPerTurn(rules: Ruleset): number;       // min(ліміт, floor(запас / ціна)); 'system' → 1
export function paceOf(rules: Ruleset): { heroes: number; units: number };   // × власні механіки, без `ready`
// PartyPower.pace?: { heroes: number; units: number }        // немає = 1
```

- Темп рахувати з повних правил, а не з `withoutMechanics`. `previewOdds` лише для механік із `extraTurn`, `strikeBack`, пропуском; пам'ять за об'єктом правил.
- Рахувати, як зараз, «за одну дію», а наприкінці `hpMult × heroes`, `dmgMult ÷ units`: це те саме, що помножити шкоду й зсунути всі межі, але без правок у `cappedScale`. Союзні істоти й ворожі герої з іншим темпом отримують поправку до своєї шкоди наперед.
- `unitSpellDpr`: замість 3,5 раунду `3,5 × units` дій; кастів і далі щонайбільше 3.
- `target`, `base`, `reached` у відповіді показують уже помножені числа.
- [ ] Тести: таблиця запас/ціна/ліміт; приклад 3 дії: HP ×3, удар ÷3, `verdict` той самий, що без розділу; механіка «додатковий хід 50%» → 1,5; `appliesTo: 'heroes'` міняє одну сторону; готові механіки не рахуються; **типові правила: усі наявні тести балансу без правок, числа побайтно ті самі**; підготовка = старт.
- [ ] Commit `feat(balance): the difficulty counts the actions of a turn`

### Task 13: Панель ходу — смуга Д, після 10 і 11

**Files:** Create `dock/BudgetPips.tsx`; Modify `dock/{DockPlate,ActionDock}.tsx`, `action-tiles.ts`, `MyTurn{Dock,ActionGrid}.tsx`, `CoreActionList.tsx`, `usePlayerTurn.ts`, `useMyTurn.ts`, `spell-book-labels.ts`, `spellBookView.ts`, `preview-content.tsx`, підпис клітинки руху на мапі

- `DockStatus.budgets?: { id, name, color, left, max }[]`; немає → нинішні комірки без змін. Плитка: `price?`, `reason?`.
- [ ] Тести: 3/3 → 2/3; ціна 2 за залишку 1 гасить плитку з причиною; понад 5 числом; автозавершення; питання «лишилося 2 дії»; «2 дії · 5 мани» разом із 3б; типова кампанія: наявні тести без правок; 390 і 1024 px; найменший розмір блоку `dock`.
- [ ] Commit `feat(battle): the turn panel counts actions`

### Task 14: Екран правил — смуга Д, паралельно з 13 іншим виконавцем

**Files:** Create `ActionBudgetsSection.tsx`, `components/rules/action-budgets/{BudgetList,CostTable,LimitList,ActionBudgetPreview}.tsx`, `rules/action-budgets/conflicts.ts`, `lib/hooks/campaigns/rules/useActionBudgets.ts`; Modify `components/rules/editors.ts`, поле `actionAmount` у формах закляття й уміння, `lib/ai/context/prompt.ts`

```ts
export function actionBudgetConflicts(rules, facts: { multiattack: boolean; bonusContent: boolean; extraActions: boolean }): BudgetConflict[];
// overBudget | limitUnreachable | grantTooSmall | manySwings | xpNotScaled | bonusOff | dashDearer
```

- Превью: справжній `DockPlate` і `ActionGrid` на вигаданому герої, `budgetEconomy` на чернетці правил. База без `actionUses` (Warhammer) → картка для читання.
- `actionAmount` видно лише там, де головний бюджет більший за 1 або поле вже заповнене.
- [ ] Тести: готові набори; кожне попередження; збереження з попередженням; превью після двох атак 1/3; Warhammer для читання; герої в кампанії не блокують.
- [ ] Commit `feat(rules): the DM sets how many actions a turn has`

### Task 15: Доказ і завершення — інтегратор

- [ ] Записані бої 2а на типових правилах: нуль відмінностей. Розпочатий бій зі старою копією правил: без `actionBudget`, відкат і додавання учасника працюють.
- [ ] Випадкові розділи (100 зерен) × `d20`, `dnd5e`, `homm`, `d6pool`: бій стартує й завершується; запас не менший за 0; прапорець = «запас 0» після кожного кроку; відкат кожного п'ятого кроку повертає той самий стан.
- [ ] Разом із 3б: 3 дії + мана, 50 боїв.
- [ ] `balance-library` на типових правилах (ті самі відсотки) і на трьох діях: перемоги в межах 85–92%. Симулятор має навчитися діяти кілька разів за хід; якщо поза межами, стоп і показати власникові.
- [ ] `docs/architecture/{battle,balance,rule-systems}.md`, «що нового», довідка ДМ, `/simplify`, `tsc`, lint по теках, `pnpm cycles`, повний прогін один раз, одне рев'ю Opus.
- [ ] Наживо, **нова** кампанія, ДМ і гравець: «Три дії, магія бонусна», рух за дію, атака ×2, ліміт закляття, удар нагоди посеред руху, відкат, додатковий хід, автозавершення; типова кампанія поруч без змін.

## Порядок і смуги

| Черга | Паралельно | Модель |
|---|---|---|
| 1 | 1, потім 2 | Sonnet |
| 2 | 3 (А) · 4 (Б) · 5 (В) | Sonnet ×3 |
| 3 | 6 (Г), потім 7 | Sonnet, рев'ю Opus |
| **2а готова** | | |
| 4 | 8, потім 9 (А) · 12 (Г) | Sonnet ×2 |
| 5 | 10 (Б) · 11 (В) | Sonnet ×2 |
| 6 | 13 · 14 (Д) | Sonnet ×2 |
| 7 | 15 | Sonnet, рев'ю Opus |

`actions/{availability,run/handlers}.ts` ділять 10 і 11: спершу 10 комітить, 11 додає рух. `messages/*`, ratchets, золоті знімки: лише контракти або координатор. Нова сесія після 2а і перед задачею 13.

## Спільні файли з 3б і 1в

| Файли | З ким | Хто перший |
|---|---|---|
| `spell/cast/steps/finish.ts`, `cast-preflight.ts`, `flows/spell/{grants,costs}.ts`, `view/dock/hero.ts`, `reaction/execute.ts` | 3б, задачі 3 і 6 | 3б; потім задача 4 |
| `useMyTurn.ts`, `spellBookView.ts`, `spell-book-labels.ts`, `HeroCluster.tsx` | 3б, задачі 3 і 8 | 3б; потім задачі 6 і 13 |
| `store/participant-patch.ts`, `player-fields.ts`, `types/battle.ts`, `rules/{section-shapes,core-sections,defaults}.ts`, `operations.ts`, `messages/*` | 3б, задачі 1 і 4 | 3б; задача 8 додає поруч |
| `cast-counter.ts`, `long-cast.ts` | 3б лише спирається на них | задача 4, після 3 у 3б |
| `abilities/schema`, `abilities/registry/effects` | 1в, задача 2; 3б, задачі 1 і 7 | 1в і 3б; потім задача 3 |
| `attack-phase/{after-strike,strike-back}.ts` | 1в, задача 2 | 1в; потім задача 3 |
| `systems/d20/rules/actions/movement.ts`, `mutations/move` | 1в, задача 2 | 1в; потім задача 11 |
| `systems/opportunity` | 1в, задача 4 | 1в видаляє |
| `systems/wfrpmagic` | 3б, зріз W | файли різні, крім `rules/index.ts`; задачу 5 не чекає |

**Що з 2а можна почати вже зараз,** поки 1в і 3б не закінчені:
- Задача 1: лише нові тестові файли. Перед чергою 2 запис перезняти на коміті, де 1в і 3б уже влито, і пояснити кожну зміну.
- З задачі 2: `economy/*` і тести, без правки `helpers.ts` та `kit`.
- З задачі 5: Warhammer і `offhand`, щойно задача 2 влита повністю.

Задачі 3, 4, 6 чекають 1в (до «так» на видалення модуля досить його задач 1–3) і задачі 3, 6, 8 із 3б. З 2б наперед не починаємо нічого: контракти (8) стоять у тих самих файлах, що й задача 1 із 3б. Задача 12 спільних файлів із 3б і 1в не має, тож після задачі 8 іде без черги.
