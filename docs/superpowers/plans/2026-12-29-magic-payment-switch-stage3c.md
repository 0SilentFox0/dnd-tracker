# Перехід ресурсу (частина 3в) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ДМ змінює оплату заклять у кампанії з героями: бачить «було → стане», витрачене переходить тією самою часткою, відкат повертає точний запас.

**Architecture:** чиста частина (`lib/utils/rules/magic-layers/convert/`) перетворює позначки витраченого між видами запасу. Сервер збирає героїв двічі поза транзакцією, а в транзакції під замками перераховує, звіряє хеш і пише правила, версію, ресурси й журнал разом. Множник ×10 живе лише у виборі картки «Мана».

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Prisma 6, Zod, TanStack Query, next-intl, Vitest.

**Spec:** [2026-12-29-magic-payment-switch-stage3c-design.md](../specs/2026-12-29-magic-payment-switch-stage3c-design.md). Код звірено на `94a0712cb8`.

## Global Constraints

- **Міграцій немає.** Знадобилася → зупинись і спитай власника.
- `MAGIC_LAYERS_DEFAULTS` і `DEFAULT_PRICES` не міняються: 3б на проді, старі кампанії на мані мають лишитися при своїх числах.
- Перетворення торкається лише `slotsSpent`, `charges['pool:magic:*']` і (для копій) `copies`. HP, шкали й решта зарядів недоторкані.
- Сума витраченого після перетворення ніколи не перевищує суми до нього.
- Ядро не називає систем: лише `ruleSystemOf`, `spellWeight`, `resource`.
- Компоненти не імпортують `@/lib/api/*`. Тексти в `messages/{uk,en}` одним комітом. Нові коментарі англійською, мінімум.
- `messages/*`, `ratchets/*`, знімок OpenAPI міняє лише виконавець поточної задачі; задачі йдуть послідовно.
- **Тести пишемо в кожній задачі, запускаємо один раз у задачі 6.** Виконавець перевіряє себе лише `pnpm exec eslint --fix <свої файли>`.
- Перед тестами, збіркою й tsc: `ps -Ao pid,pcpu,command -r | grep -E "vitest|next build|tsc|eslint"`. Іде чужий процес → чекати, не зупиняти. Свій сервер на порту 3200.
- Коміт лише своїх шляхів, у `feat/rules-resource-switch`. Без push; у main лише за «так» власника.

## Review Focus

1. **Гравець відпочив, доки ДМ читав діалог** → 409 і нова таблиця, а не запис поверх відпочинку (задача 3).
2. **Старий бій відкотили й завершили після переходу** → HP записано, стара валюта ні (задача 4).
3. **Каст, правка чи відпочинок, спланований за старою оплатою** і записаний після переходу → 409 (задача 4).
4. **Кампанія, що вже на мані ×1**: відкрили правила, змінили назву запасу, зберегли → ціни не стрибнули (задача 1).
5. **Прихована шкала ДМ** у записі журналу `scale:<id>` → гравець бачить лише «шкала» (задача 5).

## Карта файлів

| Файл | Роль |
|---|---|
| `lib/utils/rules/magic-layers/switch-payment.ts` (новий) | патч чернетки під час вибору картки, ×10 |
| `lib/utils/rules/magic-layers/convert/{types,reserve,convert,copies,marks}.ts` (нові) | чисте перетворення |
| `lib/server/campaigns/rules-history/convert/{prepare,plan,apply}.ts` (нові) | збірка героїв, рядки й хеш, запис |
| `lib/server/characters/payment-guard.ts` (новий) | «оплата ще та сама?» для інших записів |
| `app/api/campaigns/[id]/rules/magic-conversion/route.ts` (новий) | перегляд |
| `components/rules/magic/{ConversionDialog,ConversionTable}.tsx` (нові) | діалог і таблиця |
| `types/magic-conversion.ts` (новий) | типи відповіді |

---

### Task 1: Мана ×10 під час вибору картки

**Files:**
- Create: `lib/utils/rules/magic-layers/switch-payment.ts`, `lib/utils/rules/magic-layers/__tests__/switch-payment.test.ts`
- Modify: `lib/utils/rules/magic-layers/{defaults,schema}.ts`, `lib/utils/characters/resources/schema.ts`, `lib/schemas/characters/out-of-combat.ts` (`charges`), `components/rules/sections/MagicLayersSection.tsx`, `components/rules/magic/{RecoveryFields,WeightFields}.tsx` (межі), `MagicLayersSection` → `PriceTable range`, `components/character-profile/magic/MagicPool.tsx`, `messages/{uk,en}/characterProfile.json` (`manaSpend`, `manaRestore` отримують `{step}`)

**Interfaces — Produces:**

```ts
// defaults.ts
export const MAX_MANA = 9999;
export const MANA_SCALE = 10;
export const MANA_PRICES: readonly number[] = DEFAULT_PRICES.map((p) => p * MANA_SCALE);

// switch-payment.ts
export function switchPayment(
    layers: MagicLayersRules,
    payment: MagicPayment,
    opts: { scaleId?: string; weighing?: { defaultMax: { formula: string } } }
): Partial<MagicLayersRules>;
```

Тіло, бо правило неочевидне:

```ts
const same = (a: readonly number[], b: readonly number[]) =>
    a.every((n, i) => n === b[i]);

export function switchPayment(layers, payment, { scaleId, weighing }) {
    const patch: Partial<MagicLayersRules> = { payment };

    if (payment === 'mana' && layers.payment !== 'mana') {
        // prices the DM has edited are theirs
        if (weighing) {
            if (layers.weight.perUnit === 1 && layers.mana.max === 'slots') {
                patch.weight = { ...layers.weight, perUnit: MANA_SCALE };
                patch.mana = {
                    ...layers.mana,
                    max: { formula: `(${weighing.defaultMax.formula}) * ${MANA_SCALE}` },
                };
            }
        } else if (same(layers.prices, DEFAULT_PRICES))
            patch.prices = [...MANA_PRICES];
    }

    if (payment === 'scale') {
        if (same(layers.prices, MANA_PRICES)) patch.prices = [...DEFAULT_PRICES];
        if (!layers.scale && scaleId) patch.scale = { id: scaleId, change: 'spend' };
    }

    return patch;
}
```

- [ ] Тест `switch-payment.test.ts`:
  - `system → mana`: ціни `[20,30,50,60,70,90,100,110,130]`, `healthPrices` не в патчі;
  - `mana → mana` з цінами ×1: патч лише `{ payment }` (кампанія з прода);
  - ціни, змінені ДМ (`[1,1,1,1,1,1,1,1,1]`): без змін;
  - `system → mana → scale`: ціни знову `DEFAULT_PRICES`, шкала підставлена; `→ mana`: знову ×10;
  - `weighing`: `perUnit 10`, формула `((intb + wpb) * 3) * 10` проходить `FormulaSchema`; другий вибір формулу не множить.
- [ ] Реалізація. Межі: `prices` до 999, `healthPrices` лишаються до 99, `perRound` до 999, `weight.perUnit` до 100 (`healthPerUnit` до 10, у `WeightFields` два різні діапазони), `resources.charges.*.used` до 9999 (окрема константа від `count`), `resourcesEditSchema.charges` до 9999.
- [ ] `MagicLayersSection`: `onChange={(payment) => set(switchPayment(layers, payment, { scaleId: scales[0]?.id, weighing: magic.weighing }))}`.
- [ ] `ManaRow`: `const step = max >= 100 ? 10 : 1`, залишок обрізається до `0..max`; поле `w-20`.
- [ ] Тест у `components/rules/__tests__/magic-layers-section.test.tsx`: вибір «Мана» кладе в чернетку ціни ×10; зміна назви мани в кампанії з цінами ×1 ціни не чіпає. Тест схеми: 9999 проходить, 10000 ні.
- [ ] Commit `feat(magic): mana is counted in tens when a campaign switches to it`.

### Task 2: Чисте перетворення запасу

**Files:** Create `lib/utils/rules/magic-layers/convert/{types,reserve,convert,copies,marks}.ts` і `__tests__/{convert,reserve,copies}.test.ts`; Modify `lib/utils/rules/magic-layers/payment-lock.ts` (експорт `paymentOf`).

**Interfaces — Produces:**

```ts
type Charge = NonNullable<CharacterResources['charges']>[string];
type Refill = Pick<Charge, 'rest' | 'regain'>;

export interface ReserveUnit {
    /** Slot key or pool key; null: a place for a copy nobody prepared */
    key: string | null;
    level: number;
    value: number;
    max: number;
    refill?: Refill;
}
export type Reserve =
    | { kind: 'none' }
    | { kind: 'mana'; max: number; refill: Refill }
    | { kind: 'slots' | 'copies' | 'charges'; units: ReserveUnit[] };

/** Only what a spell payment leaves on the sheet */
export interface MagicMarks {
    slotsSpent?: Record<string, number>;
    charges?: Record<string, Charge>;
}

export function reserveOf(p: BattleParticipant, rules: Ruleset, prices: readonly number[]): Reserve;
export const unitPrices: (before: Ruleset, after: Ruleset) => readonly number[];
export function convertMarks(from: Reserve, to: Reserve, marks: MagicMarks): MagicMarks;
export function spentOf(r: Reserve, marks: MagicMarks): { spent: number; total: number };
export function autoCopies(places: Record<string, number>, known: readonly { id: string; level: number }[], raise: boolean): Record<string, number>;
export function marksOf(r: CharacterResources): MagicMarks;
export function withMarks(r: CharacterResources, marks: MagicMarks): CharacterResources; // compactResources
export const sameMarks: (a: MagicMarks, b: MagicMarks) => boolean; // jsonEqual, порожнє = відсутнє
```

**Рішення:**
- `reserveOf` дивиться на `layersInForce(rules)`: `system` → `slotRows(spellSlots)` (порожньо = `none`); `mana` → пул `MANA_KEY`; `copies` → копії з пулів плюс `key: null` на вільні місця `layer.places`; `charges` → `spellUnits`; `health`, `scale`, `none` → `none`. Пул із `volatile` теж `none`.
- `unitPrices`: ціни сторони з маною (нова має перевагу), інакше `DEFAULT_PRICES`; нульова ціна рівня → типова для цього рівня.
- `to.kind === 'none'` → `marks` без змін. `from.kind === 'none'` → лише ті позначки, ключі яких належать `to` (слоти або його пули), обрізані до максимуму. Решта пар → нові позначки, старі зникають.

Розклад на одиниці:

```ts
/** The same share of every unit, then the rest from the strongest down; never more than `budget` */
export function spread(units: readonly ReserveUnit[], budget: number): number[] {
    const total = units.reduce((n, u) => n + u.value * u.max, 0);

    const share = total > 0 ? Math.min(1, budget / total) : 0;

    const spent = units.map((u) => Math.floor(u.max * share));

    let left = budget - units.reduce((n, u, i) => n + u.value * spent[i], 0);

    const strongest = units
        .map((u, i) => ({ ...u, i }))
        .sort((a, b) => b.value - a.value || (a.key ?? '').localeCompare(b.key ?? ''));

    for (const { i, value, max } of strongest) {
        const more = Math.min(max - spent[i], Math.floor(left / value));

        spent[i] += more;
        left -= more * value;
    }

    return spent;
}
```

`budget = (spentFrom * totalTo) / totalFrom` (спершу множення: 130×270/270 дає рівно 130). У ману: `Math.floor((spentFrom * max) / totalFrom)`.

`autoCopies`: для кожного рівня місць кандидати = відомі закляття цього рівня; немає і `raise` → відомі найближчого нижчого рівня (≥ 1); немає → пропуск. Місця по колу в порядку `known`. Ключ `<level>:<id>`.

- [ ] Тести `convert.test.ts` (ціни `MANA_PRICES`):
  - слоти 4/3/2, витрачено `{2:1, 3:2}` → мана `used 130` з 270;
  - мана 130 з 270 → слоти `{1:1, 2:2, 3:1}`;
  - слоти → заряди й копії: сума сили ≤ початкової, жоден не понад `max`;
  - пакт (`pact`, рівень 3, 2 місця) рахується й отримує витрачене за ключем `pact`;
  - усе витрачено → усе витрачено; нічого → `{}`; `max` 0 і порожні одиниці → без `NaN`;
  - витрачено більше за максимум (рівень знизили) → обрізається;
  - `→ none` зберігає позначки; `none → слоти` з давнім `slotsSpent` діє, давня мана зникає;
  - чужі заряди (`feature:…`) проходять через `withMarks` незмінними;
  - 300 випадкових наборів із фіксованим зерном: сила «після» ≤ «до», цілі невід'ємні.
- [ ] Тести `reserve.test.ts`: по одному на оплату, `volatile` мана й заряди «на бій» → `none`, вільні місця копій входять у `total`. Учасників бери з `pay/__tests__/build.test.ts`.
- [ ] Тести `copies.test.ts`: коло `3 місця, 2 закляття → 2 + 1`; `raise` без заклять рівня; без `raise` місця порожні.
- [ ] Реалізація. Commit `feat(magic): convert a spent reserve between spell payments`.

### Task 3: Сервер — перегляд і запис

**Files:**
- Create: `types/magic-conversion.ts`, `lib/server/campaigns/rules-history/convert/{prepare,plan,apply}.ts`, `app/api/campaigns/[id]/rules/magic-conversion/route.ts`, `lib/server/campaigns/__tests__/magic-conversion.integration.test.ts`
- Modify: `lib/server/campaigns/rules-history/write.ts`, `lib/server/campaigns/rules/rules.ts`, `lib/utils/rules/schema.ts` (`conversion` поруч із `confirm`), `lib/utils/rules-history/merge-window.ts`, `lib/server/characters/core/rest-party.ts`, `lib/server/battles/mutations/start/start-build-context.ts`, `lib/constants/{api-errors,characters/log}.ts`, `messages/{uk,en}/errors.json`, `lib/server/campaigns/__tests__/rules-payment-lock.test.ts`, `lib/api/rules.ts`

**Interfaces — Produces:**

```ts
// types/magic-conversion.ts
export type ReserveView =
    | { kind: 'none' }
    | { kind: 'mana'; name: string; color: string; left: number; max: number }
    | { kind: 'slots' | 'copies'; rows: { key: string; level: number; left: number; max: number }[] }
    | { kind: 'charges'; left: number; max: number };
export interface ConvertedHeroRow {
    characterId: string; name: string; level: number;
    before: ReserveView; after: ReserveView;
    exact: boolean;                                   // запас повернуто з журналу
    prepared?: { spell: string; level: number; count: number }[];
}
export interface MagicConversion {
    from: MagicPayment; to: MagicPayment;
    persists: boolean;                                // false: щобою повний запас
    heroes: ConvertedHeroRow[];
    idle: number;                                     // герої без запасу з обох боків
    inBattle: boolean;
    expected: string;
}

// convert/prepare.ts — поза транзакцією
export function prepareConversion(campaignId: string, before: unknown, after: unknown): Promise<PreparedConversion | null>; // null: оплата та сама або персонажів немає
// convert/plan.ts — чиста від запису; ресурси або з prepared, або із замкнених рядків
export function planConversion(prepared: PreparedConversion, resources?: ReadonlyMap<string, CharacterResources>): ConversionPlan; // { view, writes: { id, resources, log }[] }
// convert/apply.ts — у транзакції, замок кампанії вже є
export function applyConversion(tx, args: { campaignId; prepared: PreparedConversion; expected: string; actorUserId: string | null }): Promise<void>;
export function previewConversion(actor: Actor, patch: RulesetPatch): Promise<MagicConversion | null>;
```

`RulesWrite` отримує `conversion?: { prepared: PreparedConversion; expected: string }`. Тіло `PATCH /rules` отримує `conversion?: string` (до 128 знаків).

**Рішення:**
- `buildCampaignContextForStart(…, opts?: { rules?: Ruleset })` і `buildRestingParty(campaignId, rows, rules?)`: без параметра поведінка та сама. `prepare` збирає активних героїв послідовно зі старими, тоді з новими правилами; рівні й назви відомих заклять одним запитом. Чернетки не збираються.
- `prepared` тримає для героя `{ id, name, level, updatedAt, from, to, places, known, raise, resources, lastConvert }`.
- **Точне повернення:** останній запис героя з видів `magic_convert | short_rest | long_rest | session` (`distinct: ['characterId']`, `orderBy createdAt desc`). Це `magic_convert`, його `to` = нинішня `paymentOf`, `from` = нова, а `sameMarks(data.after, marksOf(нинішні))` → позначки = `data.before`, `exact: true`.
- `persistResources` нових правил вимкнено → позначки не пишемо, лише `autoCopies`. Вимкнено в старих → вважаємо, що нічого не витрачено.
- Перехід на копії: у зібраного героя є копії → вони; інакше `autoCopies`, і `to` рахується від них.
- `expected = hashJson({ before, payment: paymentOf(after), heroes: [{ id, marksBefore, marksAfter, copies }] })`.
- **Порядок у `writeCampaignRules`:** `paymentChanged` → `lockCampaignRow('update')` → `count(character) > 0` → активний бій → `MAGIC_PAYMENT_IN_BATTLE` 409 → немає `conversion` → `MAGIC_PAYMENT_CONFIRM` 409 → запис правил і версії → `applyConversion`. Оновлення із шаблону й далі йде через `isPaymentLocked`.
- `applyConversion`: `lockCharacters` усіх → `updatedAt` чи склад активних героїв не збігся з `prepared`, або хеш інший → `MAGIC_CONVERSION_STALE` 409 → `writeRested` → `writeCharacterLog` вид `MAGIC_CONVERT` з `{ from, to, before, after, view: { before, after } }`. Героям без змін у позначках і з `none` з обох боків запис не потрібен.
- `updateCampaignRules`: герої готуються до `withCampaignContentWrite`, лише коли `patch.conversion` є, `actor.via !== 'token'` і немає `currentContentWrite()`. Об'єднання правил, потрібне двічі, винеси в `mergedRules(raw, patch)`.
- `canMergeVersion`: `changed` із `magicLayers.payment` або `magicLayers.scale` не склеюється з жодного боку.
- `MAGIC_PAYMENT_LOCKED` зникає. Тексти:

| Ключ | uk | en |
|---|---|---|
| `magicPaymentConfirm` | Зміна оплати перерахує запас героїв. Перегляньте її в правилах кампанії. | Changing the payment converts the heroes' reserves. Review it in the campaign rules. |
| `magicPaymentInBattle` | Спершу завершіть бій: він грає за старою оплатою заклять. | Finish the battle first: it uses the old spell payment. |
| `magicConversionStale` | Запас героїв щойно змінився. Перегляньте таблицю ще раз. | The heroes' reserves have just changed. Review the table again. |

- [ ] Маршрут `POST`: `runContent({ need: NEED.writeAll, … })`, `parseBody(RulesetPatchSchema)`, відповідь `{ conversion: MagicConversion | null }` з `PRIVATE_NO_STORE_HEADERS`; токен → 403, як в історії.
- [ ] Перепиши `rules-payment-lock.test.ts`: без `conversion` 409 `MAGIC_PAYMENT_CONFIRM` і жодного запису; активний бій 409; без персонажів проходить; повний замок до підрахунку; токен з `conversion` теж 409.
- [ ] `magic-conversion.integration.test.ts` (зразок: `rules-history-write.integration.test.ts`):
  - слоти → мана: аркуш, версія, журнал в одному стані; `slotsSpent` зник, заряди вмінь на місці;
  - одразу назад: `slotsSpent` тотожний початковому, `exact: true`;
  - назад після касту маною: перерахунок; назад після довгого відпочинку: повний запас, не старий;
  - між переглядом і записом змінили ресурси → 409, правила й версія старі;
  - герой, створений після перегляду → 409;
  - помилка в журналі відкочує все;
  - `persistResources: false` → рядки з повним запасом, `resources` не змінено;
  - перехід на копії: `copies` заповнені, витрачене на них.
- [ ] Реалізація. Commit `feat(rules): switching the payment converts the heroes`.

### Task 4: Історія й захист від старої валюти

**Files:**
- Create: `lib/server/characters/payment-guard.ts`, `lib/server/characters/__tests__/payment-guard.test.ts`
- Modify: `types/rules-history.ts`, `lib/utils/rules-history/restore-plan.ts`, `lib/server/campaigns/rules-history/{read,restore}.ts`, `lib/schemas/rules-history.ts`, `app/api/campaigns/[id]/rules/versions/[number]/**/route.ts`, `lib/server/battles/store/persist-resources.ts`, `lib/server/characters/core/{resources-handler,rest-handler}.ts`, `lib/server/characters/core/utility-cast/commit.ts`, `systems/d20/server/operations/handlers/arcane-recovery-handler.ts`, `messages/{uk,en}/campaigns.json` (`sync.paymentSkipped`), наявні тести цих файлів

**Interfaces:**
- Consumes: `prepareConversion`, `planConversion`, `RulesWrite.conversion`, `paymentOf`, `marksOf`, `withMarks`.
- Produces:

```ts
export function storedPayment(tx: Pick<Prisma.TransactionClient, '$queryRaw'>, campaignId: string): Promise<string>;
/** 409 MAGIC_POOL_CHANGED when the campaign pays another way than `rules` say; call after the heroes are locked */
export function assertSamePayment(tx, campaignId: string, rules: Pick<Ruleset, 'magicLayers'>): Promise<void>;
```

**Рішення:**
- `storedPayment` читає лише `rules->'magicLayers'->'payment'` і `->'scale'`, не всі правила: egress.
- `RestoreBlock`: `paymentLocked` → `paymentInBattle` (оплата інша, є персонажі, йде бій). `RulesVersionPreview` отримує `conversion: MagicConversion | null`, тіло повернення `conversion?: string`. `restoreRulesVersion` готує героїв до транзакції від `plan.next`.
- `persistCharacterResources`: `persistResources` увімкнено й `storedPayment ≠ paymentOf(battle.rules)` → `resources = withMarks(resources, marksOf(before))`; решта пишеться як завжди.
- `assertSamePayment` одразу після `lockCharacters`: правка ресурсів (лише коли в тілі `charges`, `slotsSpent` або `copies`), відпочинок, каст поза боєм, відновлення чарів. Імпорт у `systems/d20` лише через дозволений шлях для серверного коду систем (див. сусідні імпорти файлу).
- `sync.paymentSkipped`: «Оплату заклять не оновлено: у кампанії вже є герої. Змініть її в правилах кампанії» / «Spell payment was not updated: the campaign already has heroes. Change it in the campaign rules».

- [ ] Тести: `restore-plan` (замість блоку — жодного; у бою `paymentInBattle`); повернення версії з точним запасом, застарілий `conversion` → 409; бій на слотах завершено після переходу на ману → `hp` новий, `charges` і `slotsSpent` ті, що до кінця бою; той самий бій без переходу пише як раніше; по одному 409 на кожен із чотирьох записів; правка лише `hp` не читає оплати.
- [ ] Реалізація. Commit `feat(rules): history restores the spell reserve, old writers cannot bring the old one back`.

### Task 5: Екран

**Files:**
- Create: `components/rules/magic/{ConversionDialog,ConversionTable}.tsx`, `lib/hooks/rules-form/useMagicConversion.ts`, `components/rules/__tests__/conversion-dialog.test.tsx`
- Modify: `lib/hooks/rules-form/useRulesForm.ts`, `lib/hooks/mechanics/useMagicLayers.ts` (без `paymentLocked`, `hasCharacters`), `components/rules/sections/MagicLayersSection.tsx`, `components/rules/magic/ScaleFields.tsx`, `components/rules/history/{HistoryBody,VersionPreview}.tsx`, `lib/hooks/campaigns/rules/useRulesHistory.ts`, `lib/api/{rules,rules-history}.ts`, `components/rules/builder/RulesBuilder.tsx` (місце діалогу), `lib/utils/characters/resources/{describe-log,log-for-player}.ts`, `messages/{uk,en}/{rulesBuilder,rest}.json`, їхні тести

**Interfaces — Produces:**

```ts
// useMagicConversion: стан діалогу з обіцянкою, яку чекає save()
interface ConversionRequest { data: MagicConversion | null; stale: boolean; confirm: () => void; cancel: () => void }
// ask повертає expected або null, коли ДМ скасував
ask(patch: RulesetPatch, opts?: { stale: boolean }): Promise<{ expected?: string } | null>
```

**Рішення:**
- `save()`: у патчі є `magicLayers` і `paymentChanged(server, data)` → `ask`; `conversion === null` (героїв немає) → зберегти без діалогу; `null` від ДМ → `false`, чернетка ціла. 409 `MAGIC_CONVERSION_STALE` → знову `ask` з `stale: true`. `conversion` не потрапляє в `_base`.
- Після запису інвалідуй кампанію, як `useRulesHistory` (`invalidateCampaignExceptRules`): аркуші героїв змінилися.
- `ResponsiveDialog`, заголовок «Змінити оплату заклять?», підзаголовок «Слоти → Мана» з наявних `magic.pay.*.label`. `inBattle` → рядок причини, кнопка вимкнена. На телефоні «було» над «стане».
- `ConversionTable({ conversion })` спільна з «Історією»; `exact` → позначка «як було»; `prepared` → рядок «Підготовлено: …»; `persists: false` → «Щобою запас повний, перераховувати нічого».
- Рядок із замком зникає. `history.note` за наявної `conversion` → `history.noteMagic`.
- Журнал: `rest.log.magicConvert`, числа з `view`; `logDataForPlayer` перетворює `from`/`to` `scale:<id>` на `scale`.

Тексти (uk; en тим самим комітом): «Витрачене перейшло тією самою часткою. Здоров'я й шкали не змінюються.» · «Ще {count, plural, one {# герой не чаклує} few {# герої не чаклують} other {# героїв не чаклують}}.» · «Без запасу» · «як було» · «Змінити оплату» · «Повернуться правила й запас заклять. Здоров'я, рівні й розпочаті бої не змінюються.» · журнал: «Оплату заклять змінено: {from} → {to}. {left}».

- [ ] Тести: діалог показує 140 / 270; скасування лишає чернетку й не кличе PATCH; підтвердження шле `conversion`; застарілий хеш → діалог знову з новими числами; без героїв діалогу немає; зміна лише ціни діалогу не відкриває; «Історія» показує таблицю й «як було»; гравець не бачить id шкали в журналі.
- [ ] Реалізація. Commit `feat(rules): the dialog of a payment switch`.

### Task 6: Перевірка й документи (координатор)

- [ ] `tsc` (10240 МБ), `pnpm cycles`, eslint змінених тек, `pnpm test:ratchets`, повний `pnpm test:run` один раз, збірка в окремий `NEXT_DIST_DIR` з `VERCEL=1`. По одному, після перевірки чужих процесів. Наявні тести, що чекали 999 або замка, виправ за новою специфікацією, а не послабленням.
- [ ] Одне рев'ю Opus усієї гілки (`94a0712cb8..HEAD`) з цим планом і специфікацією; одна хвиля виправлень (Sonnet); повтор зачеплених тестів.
- [ ] Наживо на `:3200` (Sonnet, нова кампанія, після перевірки видалити), акаунти ДМ і гравця: SRD слоти → мана (270) → каст → назад; одразу назад = точний запас; слоти → копії; HOMM; Warhammer система → мана; розпочатий бій блокує; журнал очима гравця; 390 px; uk і en.
- [ ] `docs/architecture/{rule-systems,battle}.md`, специфікації 3а (п. 7) і 3б («Замок оплати») отримують рядок «замінено 3в», roadmap, `docs/STATUS.md` (разом із виправленням: 3б уже на проді), `lib/onboarding/whats-new.ts` + `whatsNew.json`, стаття довідки про оплату магії в `lib/onboarding/help/areas/rules.ts` + `help.json`, знімки `pnpm help:shots`.
- [ ] Звіт власнику. Злиття в main лише за «так», без push. Потім специфікація 6б.
