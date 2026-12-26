# Шари магії (частина 3б) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ДМ обирає оплату заклять (слоти, мана, копії, заряди, здоров'я, шкала, без оплати), кидок і відновлення; наявні кампанії грають без змін.

**Architecture:** розділ правил ядра `magicLayers`. Під час збірки герой отримує мітку `spellcasting.layer`; `castResourceOf(rules, caster)` за нею бере реалізацію ядра, а без неї `magic.resource` системи. Мана, копії й заряди є наявними пулами (`battleData.pools` + `abilityUsage` ↔ `resources.charges`).

**Spec:** [2026-12-26-magic-layers-stage3b-design.md](../specs/2026-12-26-magic-layers-stage3b-design.md). Код звірено на `41fe5a237b`: перед задачею звір файл.

## Global Constraints

- Типовий розділ (`payment: 'system'`, `shortfall: 'refuse'`, `roll: null`) = жодної зміни поведінки: мітки немає, `castResourceOf` повертає **той самий об'єкт** `magic.resource`.
- Ядро не називає систем і модулів. База з власною пробою розпізнається за `magic.tested`; `pact` лишається в d20.
- Істоти (`sourceType: UNIT`), предмети, сувої, вільні й легендарні закляття мітки, цін і кидка не мають.
- Нічого не затирати на аркуші: `slotsSpent` живе, поки діє інша оплата.
- Компоненти не імпортують `@/lib/api/*`. Тексти в `messages/{uk,en}` одним комітом. Коментарі мінімальні, англійською.
- Виконавець запускає лише свої 1–3 тестові файли. `tsc`, ratchets, повний прогін і браузер робить координатор, по одному. Без push.

## Порядок зі шкалами (етап 4)

| Спільні файли | Хто перший | Що робить 3б |
|---|---|---|
| `lib/utils/abilities/schema/effects/*`, `kinds.ts`, `lib/utils/rules/{section-shapes,core-sections,defaults}.ts`, `messages/*` | задача 1 етапу 4 | задача 1 після її коміту |
| `lib/utils/abilities/build/bake.ts` | задача 3 етапу 4 | задача 4 змінює лише гілку `spellSlots` |
| `lib/utils/characters/resources/{schema,battle}.ts`, `lib/server/characters/core/{rest-handler,resources-handler}.ts`, `store/persist-resources.ts` | задача 5 етапу 4 | задача 5 після неї |
| `ResourcesDialog.tsx`, блок `hero` у HUD | задача 6 етапу 4 | задача 8 після неї |

Якщо етап 4 затримується, задачі 2, 3 і 6 йдуть без нього; задача 10 (оплата шкалою) чекає завжди. Якщо 3б усе ж дійшла до `rest.ts` першою, вона створює `KEPT_ON_REST = ['copies']`, а етап 4 додає `tracks`.

## Review Focus

1. **Читач повз шов:** місце, що далі дивиться в `spellSlots`, показує героєві з маною «немає слотів» або дозволяє безкоштовний каст (задача 3).
2. **Подвійна або пропущена оплата:** контрзакляття, вікно реакції, довге закляття, придушення, повтор через `seed` (задачі 2, 3).
3. **`slotsSpent` стерто** після бою на мані: `d20PersistSettlement` пише порожні слоти (задача 5).
4. **Пул заряду зник** після «Оновити з бібліотеки»: `refreshFromSource` замінює `pools` цілком (задача 4).
5. **Довгий відпочинок стер `copies`** (задача 5).
6. **Оплата HP** потрапила в «завдано/вилікувано», опустила до 0 або запустила тригер шкоди (задача 2).
7. **Мана двічі за раунд** після зміни ініціативи або додаткового ходу (задача 4).
8. **Аура з бонусом слотів** накладається після збірки героя, і максимум мани її не врахував (задача 4).

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/rules/magic-layers/{schema,defaults,cards,conflicts}.ts` | схема, типові числа, картки, попередження |
| `lib/utils/battle/spell/pay/{resource,mana,copies,charges,health,track,keys}.ts` | `castResourceOf` і реалізації |
| `lib/utils/battle/spell/pay/build.ts` | мітка, максимум, пули героя |
| `lib/utils/battle/spell/cast/steps/layer-roll.ts` | кидок і наслідки |
| `lib/utils/abilities/registry/effects/state/magic-pool.ts` | `changeMana`, переклад «слотових» ефектів |
| `lib/utils/characters/resources/magic.ts` | копії, відпочинок, запис касту поза боєм |
| `components/rules/sections/MagicLayersSection.tsx`, `components/rules/magic/*` | екран правил |
| `components/battle/magic/MagicPoolBar.tsx`, `components/character-profile/magic/*` | HUD, аркуш, підготовка |

---

### Task 1: Контракти (один виконавець, до розгалуження)

**Files:** Create `rules/magic-layers/{schema,defaults}.ts`, `battle/spell/pay/keys.ts`; Modify `rules/{section-shapes,core-sections,defaults,registry}.ts`, `abilities/schema/effects/{spell-slot,effects}.ts`, `types/battle.ts`, `types/characters/{state,operations}.ts`, `lib/schemas/battle/battles.ts`, `lib/server/assistant/actions/content/operations.ts`, `messages/{uk,en}`

```ts
export const MagicLayersShape;  export type MagicLayersRules;          // поля зі специфікації, «Дані»
export const DEFAULT_PRICES = [2, 3, 5, 6, 7, 9, 10, 11, 13];

interface CastLayer { pay: MagicLayersRules['payment']; prices: number[]; healthPrices: number[]; shortfall: 'refuse' | 'health';
    top: number; raise: boolean }                                     // spellcasting.layer?
interface AbilityPool { /* … */ volatile?: true; perRound?: number }
// battleData.regenRound?: number;  CharacterResources.copies?: Record<`${1..9}:${spellId}`, 1..20>
export const MANA_KEY = 'pool:magic:mana';
export const useKey = (spellId) => string;  export const copyKey = (level, spellId) => string;
export const isMagicPool = (key: string): boolean;
// slotKey: /^([1-9]|pact|(pay|hp):[1-9])$/ ; ефект: changeMana { op: 'add' | 'subtract', amount, target? }
```

- Слоти зі здоров'ям при нестачі теж потребують мітки, але `spellSlots` тоді лишаються, а основну оплату робить ресурс системи. `pay: 'system'` у мітці буває лише в цьому випадку.
- `regenRound` = `hidden` у `player-fields.ts` і входить у список `participant-patch.ts`. `spellcasting` і `pools` чужих уже приховані.
- `magicLayers` виключити з `AI_RULE_SECTIONS`; рядок реєстру `changeMana` поки що з порожнім `apply`.

- [ ] Тести: кожен пункт рятується окремо; 8 або 10 цін, ціна 100, `healthPrices` з нулем → відхилено; порожній розділ = типовий; золоті знімки правил отримують лише новий розділ; старий `slotKey` проходить.
- [ ] Commit `feat(rules): contracts of the magic layers`

### Task 2: Оплата — смуга А

**Files:** Create `battle/spell/pay/{resource,mana,copies,charges,health}.ts`; Modify `rules/systems/types/magic.ts`, `systems/d20/rules/magic/{resource,slot-key}.ts`

```ts
interface CastResourceChoice { level: number; slotKey?: string; spellId?: string }
interface CastOption { key: string; castLevel: number; left: number; cost: number; label: TextRef }
interface RuleSystemMagicResource { /* наявне + */
    options(caster, choice): CastOption[];                 // що можна обрати, від найдешевшого
    remaining(caster): number;                             // для придушення й частки в 3в
    paidLevel(before, after): { level: number; key?: string } | null;
    shortRestPools?: readonly string[]; }                  // d20: ['pact']
export function castResourceOf(rules: Pick<Ruleset, 'system'>, caster: BattleParticipant): RuleSystemMagicResource | undefined;
export const manaLeft = (p): { current: number; max: number } | null;
```

- `withHealth(resource)` обгортає будь-яку основну оплату: ключ `hp:N` платить здоров'ям, решту передає далі. Без явного `hp:N` здоров'я не береться ніколи.
- `raise = false` → єдиний варіант на рівні закляття; `raise = true` → рівні до `top`. Копія платить лише за своє закляття (`spellId`).
- HP: `canCast`, якщо `currentHp > ціна`; `spend` = `max(1, hp − ціна)` напряму, без `applyDamageConsequences`: це не шкода. Повернути окремо суму, щоб `hpTotals` її відняв.
- Рівень 0 нічого не коштує в усіх реалізаціях.
- d20: `options`, `remaining`, `paidLevel` поверх наявного `resolveChosenSlot`; решта файлу без змін.

- [ ] Тести (таблиця «оплата × рівень 0/1/3/9 × вистачає/рівно/бракує»): відмова нічого не міняє; підсилення й стеля; копія іншого закляття не платить; `hp:N` при 6 HP і ціні 6 → відмова; 7 → 1 HP; без мітки `castResourceOf(...) === magic.resource`; учасник-істота завжди ресурс системи.
- [ ] Commit `feat(battle): one place decides what pays for a spell`

### Task 3: Усі читачі через шов — смуга А, після 2

**Files:** Modify у `lib/utils/battle/`: `flows/spell/{costs,source,grants}.ts`, `counter/eligibility.ts`, `spell/cast/steps/{pay-cost,finish}.ts`, `spell/cast/hit/suppression-roll.ts`, `spell/source/picks-slot.ts`, `reaction/execute.ts`, `view/dock/hero.ts`; `lib/server/battles/mutations/spell/cast-preflight.ts`, `counter-window/deps.ts`, `lib/hooks/battle/turn/useMyTurn.ts`

- Список звірити пошуком `magic.resource|spellSlots|slotRestoreOrder|spellSlotLeft|spellSlotKey` без тестів: кожен рядок або переведено, або записано в коміті, чому ні (таблиці класів, форма героя, `SlotGrid`).
- `spendCastCost` бере рівень події `spellCast` із `paidLevel`, а не з різниці слотів. `spellId` передавати скрізь, де будується вибір.
- Причина відмови: `errors.castNotEnough { need, have, unit }`; наявний текст про слот лишається для слотів.
- Вікна контрзакляття й реакцій: `options` без `hp:*`, крім основної оплати здоров'ям.

- [ ] Тести на кожну оплату: контрзакляття спрацювало → заклиначеві нічого, контрзаклиначеві ціна; не спрацювало → обидва; довге закляття: перервано = 0, завершено = 1 раз, запас зник посередині = відмова; придушення бере другу ціну або слабшає; `canCastAnySpell` без мани хибне; самолікування з оплатою HP показує «вилікувано» без плати.
- [ ] Наявні тести закляття, контрзакляття й придушення проходять **без правок**.
- [ ] Commit `refactor(battle): every reader of slots asks the cast resource`

### Task 4: Герой у бою — смуга Б

**Files:** Create `battle/spell/pay/build.ts`; Modify `lib/server/battles/participant/from-character/index.ts`, `abilities/build/bake.ts`, `participant/sources/refresh-from-source.ts`, `turn/start/turn-start.ts`, `store/participant-patch.ts`, `view/redaction/player-fields.ts`, `lib/server/battles/mutations/{start,add-participant}`

```ts
export function withMagicLayer(p: BattleParticipant, input: { rules: Ruleset; stored: unknown }): BattleParticipant;
export function addSlots(p, levels: readonly number[], flat: number): BattleParticipant;   // для bake: слоти або максимум мани
export function regenMagic(p, round: number): BattleParticipant;                           // раз за раунд, regenRound
export const drainedAtStart = (p): BattleParticipant;                                      // recovery.start 'empty'
```

- Порядок у `finalizeCharacter`: `bakePassives` → `resolveLimitFormulas` → **`withMagicLayer`** → `applyCharacterResources`. `stored` = сирі `character.resources`: копії читаються й за вимкненого `persistResources`.
- Мана «з таблиці» = сума цін × `max` по всіх пулах, іменований пул за його `level`. `regain` = правило короткого відпочинку + частка іменованих пулів, які повертає короткий відпочинок. Яких саме, каже `shortRestPools` ресурсу системи (задача 2).
- Копії понад місця відкидаються від найвищого рівня; невідоме закляття пропускається.
- Пул заряду створюється для ключів, що вже є в `charges`, і під час першої витрати; `refreshFromSource` зберігає живі `isMagicPool`, а `layer` і максимум бере нові.
- `drainedAtStart` лише на старті й при додаванні учасника, не під час збірки аркуша. Такий пул `volatile`.
- `regenMagic` стоїть біля `rechargePools`, лише для активного, рядок журналу «+3 мани (12/27)».

- [ ] Тести: чарівник 5 = 27; чаклун 5: 10 і `regain` 10; мультиклас; воїн без мани; формула; аура +1 слот 2 рівня = +3; оновлення з бібліотеки зберігає витрату й заряди; регенерація з 2-го раунду, раз після зміни ініціативи, не в додатковому ході, не вище максимуму; істота, призваний і типова кампанія побайтно ті самі (`creature-battle` знімки).
- [ ] Commit `feat(battle): heroes carry mana, copies and charges`

### Task 5: Між боями — смуга Б, після 4 і задачі 5 етапу 4

**Files:** Create `characters/resources/magic.ts`; Modify `characters/resources/{schema,battle,rest,edit,owner-edit,cast-spend}.ts`, `lib/server/characters/core/{rest-handler,resources-handler}.ts`, `core/utility-cast/{plan,commit}.ts`, `lib/schemas/characters/out-of-combat.ts`

```ts
export function restMagic(r: CharacterResources, p: BattleParticipant, kind: 'short' | 'long'): CharacterResources;
export function resourcesAfterCast(before: BattleParticipant, after: BattleParticipant, r: CharacterResources): CharacterResources;
export function editCopies(r, copies, ctx: { capacity: Record<string, number>; known: readonly string[] }): CharacterResources;
```

- Відпочинок спершу перештамповує `rest`/`regain` магічних витрат із нинішніх правил (`restMagic`), потім працює наявний `applyRest`.
- `KEPT_ON_REST` у `applyRest` і в `editResources({ reset })`: `copies` лишаються.
- `battleResultOutcome`: якщо в учасника є `layer` без слотів, `slotsSpent` береться з попереднього аркуша. `volatile` пули не зберігаються.
- `CastPayment` каста поза боєм тримає учасника до й після, а не лише слоти; під замком перевірка повторюється з поточними ресурсами. `persistResources: false` → нічого не пишемо, як зараз.
- `PATCH resources`: `copies` дозволено власникові й ДМ навіть за вимкненого `persistResources`; `charges` власникові лише для `isMagicPool`. Менше за витрачене зробити не можна (422). Герой в активному бою → наявна заборона.

- [ ] Тести: бій → аркуш → бій; `slotsSpent` пережили бій на мані; короткий, довгий відпочинок для кожного правила й пакту; правило змінили після витрати; каст поза боєм: ціна, HP, 409 при двох одночасних; ритуал безкоштовний; копії: понад місце, чуже закляття, гравець іншого героя 403; відкат завершення бою.
- [ ] Commit `feat(characters): magic pools and prepared copies live on the sheet`

### Task 6: Кидок — смуга А, після 3

**Files:** Create `spell/cast/steps/layer-roll.ts`; Modify `spell/cast/steps/{complete-cast,fizzle}.ts`, `flows/spell/{flow,flow-guards,payload}.ts`, `utility-cast/plan.ts`

```ts
export function layerRoll(state, params): { passed: boolean; lines: LogLine[]; onFail?: LayerFail } | null;   // null = кидка немає
```

- Місце: перед `spellGesturesFail`, до `beginSustain`. Лише герой, без `grant`, `isDMCast`, `isLegendaryCast` і без `magic.tested`.
- Наслідки виконує той самий код, що й гілку `check` (`runBranch`, `registry/effects/branch.ts`); ціль типово той, хто кинув. Падіння заклинача обробляє `finishRun`.
- `cost: 'half'` ділить лише ману, HP і шкалу; інші платять повністю.
- `rolls: 'player'`: без `castRoll` і `serverRoll` відмова з проханням кинути; `auto`: сервер кидає сам, введене ігнорує.

- [ ] Тести: поріг рівно; `fromLevel`; три варіанти ціни; наслідок, що валить заклинача; концентрація не почалася; `spellCast` не спрацював; контрзакляття до кидка; той самий `seed` = той самий результат; предмет без кидка; поза боєм провал без наслідків.
- [ ] Commit `feat(battle): a campaign may ask a roll for a spell`

### Task 7: Ефекти — смуга А, після 3

**Files:** Create `registry/effects/state/magic-pool.ts`; Modify `registry/effects/state/{slots,slot-rows}.ts`, `resources/rest-abilities.ts`, `systems/d20/rules/rest/arcane-recovery.ts`, `systems/d20/ui/rest/ArcaneRecoveryPanel.tsx`

- `restoreSpellSlot`, `drainSpellSlot`: гілка за `layer` цілі, не за правилами: у бою можуть бути герой на мані й істота на слотах. Відповідники зі специфікації, «Пов'язані структури».
- `changeMana` без мани мовчить із рядком «немає мани». `hasSpellSlots(rules)` не змінювати.
- «Відновлення чарів»: для мани одна кнопка «+N мани», для копій вибір із витрачених.

- [ ] Тести: кожна клітинка таблиці; мана не вище максимуму й не нижче 0; «кинутий рівень» повертає його ціну; 4 + 2 ефекти `heroes-homm` і 2 + 1 `srd-5.2` проходять на кожній оплаті без винятків.
- [ ] Commit `feat(abilities): slot effects speak the resource of the hero`

### Task 8: Вікно, HUD, аркуш — смуга В (на контрактах; живі дані після 5)

**Files:** Create `components/battle/magic/MagicPoolBar.tsx`, `components/character-profile/magic/{MagicPool,PrepareCopies}.tsx`, `lib/hooks/characters/play/useMagicResources.ts`; Modify `wizards/spellbook/{SlotSelect,SpellSummary}.tsx`, `wizards/SpellBook.tsx`, `lib/hooks/battle/spells/{spellBookView,spell-book-labels,spellBookActions}.ts`, `HeroCluster.tsx`, `tabs/MagicTab.tsx`, `summary/HeroResources.tsx`, `rest/{ChargesList,ResourcesDialog}.tsx`, `types/characters/sheet.ts`, `lib/utils/characters/sheet/*`

- `CharacterSheet.magicLayer?` = `{ pay, pool?, copies?, uses?, capacity? }`; магічні ключі прибрати з `ChargesList`.
- `view: 'pips'` понад 20 показує смугу. Варіант HP завжди останній і з підтвердженням кольором, не окремим вікном.
- Поле кидка: наявний крок `castRoll` вікна, підпис «потрібно 13+».

- [ ] Тести: підпис ціни й причина відмови для кожної оплати; без мітки вікно й аркуш не змінилися (наявні тести без правок); підготовка: місце, повтор, витрачена копія; гравець не бачить ману ворога; 390 і 1024 px без горизонтального прокручування.
- [ ] Commit `feat(magic): the price of a spell on the book, the HUD and the sheet`

### Task 9: Екран правил — смуга В, після 2

**Files:** Create `components/rules/sections/MagicLayersSection.tsx`, `components/rules/magic/{PayCards,PriceTable,RecoveryFields,RollFields,LayerPreview,LayerConflicts}.tsx`, `rules/magic-layers/{cards,conflicts}.ts`, `lib/hooks/campaigns/rules/useMagicLayers.ts`; Modify `components/rules/editors.ts`, `lib/ai/context/prompt.ts`

```ts
interface LayerConflict { code: 'noCounterpart' | 'noPoolForMana' | 'healthTooHigh' | 'noSlotTable' | 'trackOff' | 'noRaise' | 'rollTrivial'; names?: string[] }
export function magicLayerConflicts(rules: Ruleset, facts: { abilityNames: string[]; lowestMaxHp?: number; hasTable: boolean }): LayerConflict[];
```

- Факти про кампанію (назви вмінь зі слотами, найменше HP, приклад героя) дає один запит при відкритті розділу; `NEED` = читання правил ДМ.
- База з `magic.tested`: картки лише для читання, з описом її шарів; тексти дає система через `rules.mechanics`, ядро її не називає.
- Герої є, оплата змінилася → текст із питання 3 біля кнопки збереження. Не блокує.
- Кожен новий текст має `uk` і `en`; картка шкали з'являється лише із задачею 10.

- [ ] Тести: картка ховає чужі поля, але не стирає їх; приклад «27 мани, п'ять заклять»; кожне попередження; збереження з попередженням; читання для бази з пробою; рядок контексту ШІ.
- [ ] Commit `feat(rules): the DM chooses what pays for spells`

### Task 10: Оплата шкалою — після задач 2 і 5 етапу 4

**Files:** Create `spell/pay/track.ts`; Modify `pay/resource.ts`, `resources/magic.ts`, `PayCards.tsx`

- Читає через `trackStateOf`, пише через `withTrack`; прапорці «не нижче» й «ігнорувати» на оплату не діють. Поза боєм змінюється лише шкала з `keep: 'always'`, інша там безкоштовна.
- [ ] Тести: `spend` до межі й за межу; `gain` до максимуму; немає шкали → відмова й попередження; приховане число не видно гравцеві в причині відмови.
- [ ] Commit `feat(magic): a scale can pay for spells`

### Task 11: Доказ і завершення — інтегратор

- [ ] **Без змін для наявних:** ті самі зерна, 100 боїв на `heroes-homm`, `srd-5.2`, `grim-d100` і `d6pool` на коміті до 3б і після: однакові учасники, журнал, порядок `rng`, аркуші після бою. Нуль відмінностей.
- [ ] Випадкові набори `magicLayers` (фіксовані зерна, 100) × `d20`, `dnd5e`, `homm`: старт, касти, відпочинок, відкат без винятків; запас ніколи не нижче 0 і не вище максимуму.
- [ ] Слоти → мана → слоти на тому самому герої: `slotsSpent` ті самі.
- [ ] `docs/architecture/{battle,abilities,rule-systems}.md`, «що нового», довідка ДМ. `/simplify`, `tsc`, lint по теках, `pnpm cycles`, повний прогін один раз, одне рев'ю Opus.
- [ ] Наживо, **нова** кампанія, ДМ і гравець: мана 3 за раунд, каст здоров'ям, контрзакляття, відкат, відпочинок; копії: підготувати, кинути, відпочити; провал кидка з наслідком; Warhammer без змін.

## Порядок і смуги

| Черга | Паралельно | Модель |
|---|---|---|
| 1 | 1 (контракти й тексти) | Sonnet |
| 2 | 2 (А) · 4 (Б) | Sonnet ×2 |
| 3 | 3 (А) · 5 (Б) · 9 (В) | Sonnet ×3 |
| 4 | 6, потім 7 (А) · 8 (В) | Sonnet ×2 |
| 5 | 10 | Sonnet |
| 6 | 11 | Sonnet, рев'ю Opus |

| Смуга | Файли лише цієї смуги |
|---|---|
| **А** | `battle/spell`, `battle/{flows,counter,reaction}`, `abilities/registry`, `systems/d20/rules/magic`, `mutations/{spell,counter-window}`; виняток: `rest-abilities.ts` і `utility-cast/plan.ts` лише після коміту задачі 5 |
| **Б** | `spell/pay/build.ts`, `abilities/build`, `battle/{participant,turn,store,view/redaction}`, `characters/resources`, `lib/server/characters` |
| **В** | `components`, `lib/hooks`, `rules/magic-layers/{cards,conflicts}.ts`, `characters/sheet` |

- `useMyTurn.ts` у задачі 3 міняє смуга А, до старту задачі 8. `messages/*`, ratchets, золоті знімки: лише контракти або координатор.
- Нова сесія після черги 3 і перед задачею 11.
