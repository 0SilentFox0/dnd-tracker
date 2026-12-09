# B. Сторінка юніта (без нових даних): план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/dm/units/[unitId]` стає сторінкою для читання в мові листа персонажа (hero, факти, риси, легендарні дії, магія), форма переїжджає на `/dm/units/[unitId]/edit`; пункт «Перемістити в групу» в меню картки й на сторінці; стани завантаження/помилки в блоці магії.

**Architecture:** Чиста view-модель `lib/utils/units/page-model.ts` розширює `unitCardModel` (збереження, чуття, рух, мови, риси, легендарне); логіка чуттів і руху з `MonsterStatblock` переїжджає туди ж (компонент лишається, його читає бій). Дані й дії в хуку `useUnitPage`; компоненти `components/units/page/*` лише рендерять; `page-client.tsx` — композиція.

**Tech Stack:** Next.js 16 App Router, React 19, TanStack Query, next-intl, Vitest, Tailwind DS-токени.

**Spec:** `docs/superpowers/specs/2026-12-08-unit-spell-inner-pages-design.md` (розділи «Рішення» 1, «B», «Крос-вимоги»). Прототип: `docs/superpowers/prototypes/2026-12-08-inner-pages/unit-page.html`, референс `reference-cards.png`. Залежить від плану A (виконаний на тій самій гілці).

## Global Constraints

- **DS:** текст ≥ 12px (`text-xs..3xl`), без `text-[Npx]`; радіуси лише `rounded-sm/lg/xl`; кольори лише токенами; золото лише за змістом (CR, to-hit, найвища характеристика, піпи використань); crimson лише HP-серце й шкода; клікабельне — kit-компонент або `ds-interactive`; кожна секція на плоскій панелі (`ds-panel`/`HudPanel`).
- **Шари:** компоненти й `app/**` не імпортують `@/lib/api/*` і не роблять `fetch`; логіка в `lib/hooks/units` і `lib/utils/units`; імпорт хуків лише з бареля (`@/lib/hooks/units`, `@/lib/hooks/spells`, `@/lib/hooks/races`, `@/lib/hooks/common`); ключі query — `keys.ts`; ≤ ~7 пропсів, колбеки в `actions`.
- **i18n:** `uk` + `en`, без кирилиці в коді, не-React код повертає ключі/сегменти.
- **Коментарі:** мінімальні, англійською.
- **Мобільний:** одна колонка, дії без hover, довгі назви/ефекти `min-w-0`/`break-words`/`line-clamp`.
- **Vitest:** без `vi.mock` → `unit`/`dom`; з `vi.mock` → `isolated` + `import '@/lib/test/install-systems'`, якщо рендерить `AbilityFlow` або читає системи. UI-тест починається з `// @vitest-environment happy-dom`.
- **Агенти-імплементери:** не запускають повний `pnpm test:run`; лише `pnpm test:related <files>`/`pnpm test:changed`; eslint по торкнутих файлах/`pnpm lint:dirs --changed`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`; `pnpm cycles`; `pnpm test:ratchets` після задач з i18n/UI. Без `--allow-growth` без згоди власника. Не пушити.
- **Спільне з A, яке тут перевикористовується:** `GroupHeader`/`useGroupOpen` (Task 1 A), `AbilityFlow palette="page"` і `segmentsDealDamage` (Task 3 A), схема scopes view/`edit` (Task 5 A), `useUnitsKnowingSpell` не потрібен.

## Review Focus

1. **Юніт без магії / з магією, але закляття ще вантажаться або запит упав:** блок магії не зникає мовчки — скелетон `LoadingState`, `ErrorState` з повтором; без закляттів і без DC/атаки блоку немає. Тест — Task 4.
2. **Юніт без даних статблоку** (імпортований: без `statblock`, `saveProficiencies`, `abilities`): порожні групи фактів не рендеряться, hero не ламається. Тест — Task 1 (модель), Task 5 (рендер).
3. **Легендарні дії:** панель лише при `legendaryActions > 0` або `legendaryResistances > 0`; вартість — окремий бейдж, без дубля в чіпі LIMITS. Тест — Task 1, Task 5.
4. **«Перемістити в групу» для юніта в групі за типом істоти** (`raceId: null`, група `type:*`): діалог пропонує лише раси й «Без раси», поточне значення «Без раси»; переміщення оновлює і список, і сторінку. Тест — Task 3.
5. **Зміна маршруту:** після збереження форми — перегляд, після видалення — список, «Скасувати»/«Назад» — перегляд; жодне посилання на форму не веде на `[unitId]` без `/edit`. Тест — Task 2.

---

## Відхилення від spec

- **Піпи слотів:** у юніта немає даних слотів (`STATUS.md`, підпроєкт 1). Лише для читання показуємо піпи `perBattle` конкретного закляття (`spellcasting.spells[].perBattle`), коли воно задане.
- **Групи юнітів — це раси** (`raceId`); групи «за типом істоти» похідні від `statblock.creatureType`, тож «Перемістити в групу» пропонує лише раси + «Без раси» (як DnD на рейці).
- **Меню картки на `ActionsMenu` без підменю:** «Перемістити в групу» відкриває `ResponsiveDialog` (через `FormDialog`) із `SelectField` — працює й на телефоні без hover.
- **Стани магії в списку:** `useUnitSpellIndex` тепер повертає `{ lookup, status }`; картка списку теж показує стан (закриває відкладене зі списків).
- **`useUnit` не експортується з бареля** `lib/hooks/units` — додаємо експорт.
- **Риси читаються з `unit.abilities`** (повний `GET /units/[id]` їх повертає) через `summarizeAbility`, бо `abilitySummary` фільтрує невалідні й індекси не збігаються з `abilities`; фолбек — `abilitySummary`.

## Файли

| Файл | Дія | Відповідальність |
|---|---|---|
| `lib/utils/units/page-model.ts` | create | view-модель сторінки + `statblockSenses`/`statblockMovement` |
| `components/units/MonsterStatblock.tsx` | modify | бере чуття/рух із `page-model` |
| `app/(app)/campaigns/[id]/dm/units/[unitId]/{page.tsx,page-client.tsx}` | modify/create | перегляд |
| `app/(app)/campaigns/[id]/dm/units/[unitId]/edit/{layout.tsx,page.tsx}` | create | форма |
| `lib/hooks/units/useUnitEditForm.ts`, `lib/hooks/units/useUnitCreateForm.ts`, `components/units/form/UnitFormPage.tsx` | modify | `backHref` |
| `lib/hooks/units/useMoveUnitToGroup.ts`, `components/units/list/UnitMoveDialog.tsx` | create | переміщення |
| `components/units/list/card/UnitCard.tsx` | modify | меню: «Редагувати», «Перемістити»; проп `spells` |
| `lib/hooks/units/useUnitSpellIndex.ts`, `components/units/list/card/UnitMagicBlock.tsx`, `components/units/list/{UnitCatalog,UnitGroupSection}.tsx` | modify | стани, `groupSpellsByLevel`, посилання |
| `lib/hooks/units/useUnitPage.ts` | create | дані/дії сторінки |
| `components/units/page/{UnitPageHero,UnitFactsPanel,UnitTraitsPanel,UnitTraitRow,LegendaryPanel}.tsx` | create | рендер |
| `lib/i18n/route-scopes.ts`, `lib/i18n/test/route-budgets.ts`, `lib/i18n/__tests__/route-scopes.test.ts` | modify | scopes |
| `messages/{uk,en}/units.json` | modify | `units.view.*`, `units.moveDialog.*`, `units.card.actions.{edit,move}` |

---

### Task 1: `page-model.ts` і `MonsterStatblock` на спільній логіці

**Модель:** Sonnet.

**Files:**
- Create: `lib/utils/units/page-model.ts`, `lib/utils/units/__tests__/page-model.test.ts`
- Modify: `components/units/MonsterStatblock.tsx`

**Interfaces:**
- Consumes: `unitCardModel`/`UnitCardModel` (`lib/utils/units/card-model.ts`), `summarizeAbility` (`lib/utils/abilities/summary.ts`), `AbilitySchema` (`lib/utils/abilities/schema`), `getAbilityModifier` (`lib/utils/common/calculations`), `MONSTER_SENSE_KEYS` (`lib/constants/monster`), `ABILITY_KEYS`.
- Produces:
```ts
export type MovementKey = 'fly' | 'swim' | 'climb' | 'burrow';

export function statblockSenses(block: UnitStatblock): {
    list: Array<{ key: UnitSenseKind; value: number }>;
    passivePerception: number | null;
};

export function statblockMovement(block: UnitStatblock): {
    list: Array<{ key: MovementKey; value: number }>;
    hover: boolean;
};

export interface UnitTraitLine {
    id: string;
    name: string;
    summary: AbilityFlowSummary;
    legendaryCost: number | null;
}

export interface UnitPageModel {
    card: UnitCardModel;
    alignment: string | null;
    facts: {
        saves: Array<{ key: AbilityKey; mod: number }>;
        senses: ReturnType<typeof statblockSenses>;
        movement: ReturnType<typeof statblockMovement>;
        languages: string | null;
        telepathy: number | null;
        immunities: string[];
    };
    traits: UnitTraitLine[];
    legendary: { actions: number; resistances: number; lines: UnitTraitLine[] } | null;
    magic: {
        dc: number | null;
        attackBonus: number | null;
        spellIds: string[];
        uses: Record<string, number>;
    } | null;
}

export function unitPageModel(unit: Unit): UnitPageModel;
```

Рішення:
- `saves`: для кожного ключа з `saveProficiencies` (у порядку `ABILITY_KEYS`) `mod = getAbilityModifier(unit[key]) + unit.proficiencyBonus`.
- Риси: `unit.abilities` → лише валідні (`AbilitySchema.safeParse`) → `{ id, name, summary: summarizeAbility(a), legendaryCost: a.limits?.legendaryCost ?? null }`; із `summary.limits` прибрати сегмент `summary.limits.legendary` (вартість іде бейджем). Без `abilities` — фолбек з `unit.abilitySummary` (`id = String(i)`, `name = ''`).
- Пасивна риса вже має WHEN «Пасивна (завжди)» (`describeTrigger` → `triggers.passive.label`); порожній WHEN (старі підсумки) замінюється на `[seg('triggers.passive.label')]`.
- `legendary`: `null`, якщо `legendaryActions` і `legendaryResistances` обидва 0/відсутні; `lines` — риси з `legendaryCost`, вони ж прибираються з `traits`.
- `magic`: `null`, якщо немає закляттів (`spellcasting.spells` + `knownSpells`, унікальні id) і немає `dc`/`attackBonus`; `uses[spellId] = perBattle`, коли задано.

- [ ] **Step 1: тести** (`unit`-проєкт, фабрика `unit(over)` за зразком `lib/utils/units/__tests__/card-model.test.ts`):
  - юніт без `statblock`, `saveProficiencies`, `abilities` → `facts.saves = []`, `senses.list = []`, `passivePerception = null`, `movement.list = []`, `languages = null`, `traits = []`, `legendary = null`, `magic = null`;
  - `saveProficiencies: ['dexterity','wisdom']`, `dexterity 14`, `proficiencyBonus 3` → `{ key: 'dexterity', mod: 5 }` першим;
  - `senses: { darkvision: 60, passivePerception: 12 }` → `list = [{ key: 'darkvision', value: 60 }]`, `passivePerception 12`; `movement: { fly: 30, hover: true }` → `list = [{ key: 'fly', value: 30 }]`, `hover true`;
  - дві здатності, одна з `limits.legendaryCost: 2`, `legendaryActions: 3` → `traits.length 1`, `legendary.lines[0].legendaryCost 2`, у її `summary.limits` немає `summary.limits.legendary`;
  - `legendaryActions: 0, legendaryResistances: 2` → `legendary.actions 0`, `resistances 2`;
  - невалідна здатність (без `trigger`) пропускається;
  - `spellcasting: { dc: 15, spells: [{ spellId: 's1', perBattle: 1 }] }, knownSpells: ['s1','s2']` → `spellIds ['s1','s2']`, `uses { s1: 1 }`.
- [ ] **Step 2:** `pnpm test:related lib/utils/units/page-model.ts` → FAIL; реалізувати; → PASS.
- [ ] **Step 3:** `MonsterStatblock` будує рядки з `statblockSenses`/`statblockMovement` (тексти й розмітка без змін). `pnpm test:related components/units/MonsterStatblock.tsx` (тести бою, що його рендерять) → PASS.
- [ ] **Step 4:** eslint, tsc, `pnpm cycles`. Коміт `feat(units): unit page model`.

---

### Task 2: маршрути перегляд/редагування, scopes, повернення з форми

**Модель:** Sonnet.

**Files:**
- Create: `app/(app)/campaigns/[id]/dm/units/[unitId]/edit/layout.tsx` (`RouteScope route="[id]/dm/units/[unitId]/edit"`), `.../edit/page.tsx` (колишній `[unitId]/page.tsx`: `requireCampaignDM` + `UnitEditForm`)
- Modify: `app/(app)/campaigns/[id]/dm/units/[unitId]/page.tsx` (`requireCampaignDM` + `UnitPageClient`)
- Create: `app/(app)/campaigns/[id]/dm/units/[unitId]/page-client.tsx` — у цій задачі каркас: `HudPage`, `QueryState` над `useUnit`, `h1` з ім'ям і посилання «Редагувати»; повна композиція — Task 5
- Modify: `lib/hooks/units/useUnitEditForm.ts`, `lib/hooks/units/useUnitCreateForm.ts`, `components/units/form/UnitFormPage.tsx`, `lib/hooks/units/index.ts` (експорт `useUnit`)
- Modify: `components/units/list/card/UnitCard.tsx` (пункт меню «Редагувати» → `${href}/edit`, іконка `Pencil`, перед «Видалити»)
- Modify: `lib/i18n/route-scopes.ts`, `lib/i18n/test/route-budgets.ts`, `lib/i18n/__tests__/route-scopes.test.ts`
- Test: `lib/hooks/units/__tests__/useUnitEditForm.test.tsx` (створити або доповнити), `components/units/list/card/__tests__/UnitCard.test.tsx`

**Interfaces:**
- Produces: `useUnitEditForm` повертає `hrefs: { view: string; list: string }` замість `listHref`; `useUnitCreateForm` повертає `hrefs: { view: string /* = list */; list: string }`; `UnitFormEditor` у `UnitFormPage` читає `editor.hrefs.view` для «Назад»/«Скасувати». `RouteKey` `'[id]/dm/units/[unitId]/edit'`.

Поведінка `useUnitEditForm`: `submit` → `onSuccess: router.push(hrefs.view)`; `remove` → після підтвердження `router.push(hrefs.list)`.

Scopes (стартова точка; остаточно — за `route-scopes.test.ts`):
```ts
'[id]/dm/units/[unitId]': ['units', 'abilityDisplay', 'characterSheet'],
'[id]/dm/units/[unitId]/edit': ['abilityEditor'],
```
Бюджети `[unitId]` і `[unitId]/edit` (весь ланцюг): ставимо виміряне значення з `scope-size.test.ts` + 0.5 КБ у `route-budgets.ts`, фіксуємо нове значення в повідомленні коміту й `STATUS.md`; власник дозволив, питати не треба (лише ці бюджети маршрутів, не інші ratchet-и).

- [ ] **Step 1: тести.** `useUnitEditForm` (`isolated`: `vi.mock('next/navigation')` зі шпигуном `push`; засіяний `unitKeys.detail`; `vi.mock('@/lib/api/units')` для `updateUnit`/`deleteUnit`): успішне збереження → `push('/campaigns/c1/dm/units/u1')`; видалення з підтвердженням (`ConfirmProvider`) → `push('/campaigns/c1/dm/units')`; `hrefs.view` правильний. `UnitCard.test.tsx`: у меню є пункт «Редагувати» з `href` `/campaigns/c1/dm/units/u1/edit`.
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related lib/hooks/units/useUnitEditForm.ts lib/hooks/units/useUnitCreateForm.ts components/units/form/UnitFormPage.tsx components/units/list/card/UnitCard.tsx` → PASS.
- [ ] **Step 3: scopes.** `pnpm test:run lib/i18n/__tests__/route-scopes.test.ts lib/i18n/__tests__/scope-size.test.ts lib/i18n/__tests__/route-namespaces.test.ts`; `ROUTE_SCOPE_UNUSED_ALLOWED` правити строго за виводом (причина `PACK`).
- [ ] **Step 4:** `grep -rnE "dm/units/\\$\{|/units/\\$\{" components lib app systems` — посилання на форму ведуть на `/edit`; `mentionHref` і `ConditionUsageDialog` лишаються на перегляді.
- [ ] **Step 5:** eslint, tsc, `pnpm cycles`, `pnpm test:ratchets`. Коміт `feat(units): view at [unitId], form at [unitId]/edit`.

---

### Task 3: «Перемістити в групу» для юніта

**Модель:** Sonnet.

**Files:**
- Create: `lib/hooks/units/useMoveUnitToGroup.ts` (+ експорт у `index.ts`), `components/units/list/UnitMoveDialog.tsx`
- Modify: `components/units/list/card/UnitCard.tsx` (пункт «Перемістити в групу», іконка `Move`, стан відкриття діалогу в картці)
- Modify: `messages/{uk,en}/units.json` (`card.actions.move`, `moveDialog.{title,label,noRace,submit}`)
- Test: `lib/hooks/units/__tests__/useMoveUnitToGroup.test.tsx`, `components/units/list/__tests__/UnitMoveDialog.test.tsx`

**Interfaces:**
- Consumes: `useUpdateUnit` (`lib/hooks/units/useUnits.ts`, вже інвалідовує список, баланс і `unitKeys.detail`), `useRaces` (`@/lib/hooks/races`), `FormDialog` (`components/common/dialogs/FormDialog`), `SelectField` (`components/ui/select-field`).
- Produces:
```ts
export function useMoveUnitToGroup(campaignId: string): {
    move: (unitId: string, raceId: string | null) => Promise<void>;
    isPending: boolean;
};
// components/units/list/UnitMoveDialog.tsx
export function UnitMoveDialog(props: {
    campaignId: string;
    unit: Pick<Unit, 'id' | 'name' | 'raceId'>;
    onClose: () => void;
}): JSX.Element;
```
Опції селекта: `NO_RACE` («Без раси») + раси за `byName`; початкове значення — `unit.raceId ?? NO_RACE`; сабміт без змін закриває діалог без запиту. Сторінка юніта (Task 5) рендерить той самий діалог.

- [ ] **Step 1: тести.** Хук: `move('u1', 'r2')` кличе `updateUnit(c1, 'u1', { raceId: 'r2' })`, `move('u1', null)` → `{ raceId: null }`; після успіху інвалідовано `unitKeys.detail(c1,'u1')` і `unitKeys.list(c1)`. Діалог: юніт `raceId: null` → вибрано «Без раси»; вибір раси й сабміт кличе `move`; та сама раса → `move` не викликано, `onClose` викликано.
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related` → PASS.
- [ ] **Step 3:** eslint, tsc, `pnpm cycles`, parity-тест i18n. Коміт `feat(units): move unit to group from the menu`.

---

### Task 4: стани магії, `groupSpellsByLevel`, посилання на закляття

**Модель:** Sonnet.

**Files:**
- Modify: `lib/hooks/units/useUnitSpellIndex.ts`, `components/units/list/card/UnitMagicBlock.tsx`, `components/units/list/card/UnitCard.tsx`, `components/units/list/UnitGroupSection.tsx`, `components/units/list/UnitCatalog.tsx`
- Modify: `messages/{uk,en}/units.json` (`card.magic.{loading,error,retry,uses}`)
- Test: `components/units/list/card/__tests__/UnitMagicBlock.test.tsx`, `lib/hooks/units/__tests__/useUnitSpellIndex.test.tsx`

**Interfaces:**
- Produces:
```ts
export interface SpellIndexStatus { loading: boolean; error: boolean; retry: () => void }
export interface UnitSpells { lookup: SpellLookup; status: SpellIndexStatus }
export function useUnitSpellIndex(campaignId: string, spellIds: string[]): UnitSpells;
// UnitMagicBlock
export function UnitMagicBlock(props: {
    unit: Unit;
    spells: UnitSpells;
    spellHref?: (spellId: string) => string; // page: links to the spell page
    uses?: Record<string, number>;           // page: read-only perBattle pips
}): JSX.Element | null;
// UnitCard: prop `spellLookup?: SpellLookup` -> `spells?: UnitSpells`
```
Рішення: групування — `groupSpellsByLevel` + `levelsWithSpells` (`lib/utils/spells/group-by-level.ts`), локальний `byLevel` видалити. `status.loading` → `LoadingState variant` рядками; `status.error` → `ErrorState` з кнопкою повтору (`status.retry` = `refetch`); закляття, якого немає в індексі після успішного завантаження, пропускається. Піпи — `uses[spellId]` кружечків `rounded-sm` з `bg-hud-accent` (лише читання, без кнопок). Назва закляття — `Link` з `ds-interactive`, коли є `spellHref`.

- [ ] **Step 1: тести** (доповнити наявний `UnitMagicBlock.test.tsx`): `loading` → скелетон і жодного закляття; `error` → текст помилки, клік «Повторити» кличе `retry`; з `spellHref` назва — посилання на `/dm/spells/<id>`; `uses { s1: 2 }` → два піпи з `aria-label`; рівні в порядку 0,1,3 (через `groupSpellsByLevel`); юніт лише з DC без закляттів рендерить DC. Хук: `isLoading`/`isError` з `useSpellsByIds` проходять у `status`.
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related lib/hooks/units/useUnitSpellIndex.ts components/units/list/card/UnitMagicBlock.tsx components/units/list/UnitCatalog.tsx "app/(app)/campaigns/[id]/dm/units/page-client.tsx"` → PASS.
- [ ] **Step 3:** eslint, tsc, `pnpm cycles`. Коміт `feat(units): magic block states and spell links`.

---

### Task 5: компоненти сторінки юніта і `useUnitPage`

**Модель:** Sonnet.

**Files:**
- Create: `lib/hooks/units/useUnitPage.ts` (+ експорт), `components/units/page/UnitPageHero.tsx`, `UnitFactsPanel.tsx`, `UnitTraitsPanel.tsx`, `UnitTraitRow.tsx`, `LegendaryPanel.tsx`
- Modify: `app/(app)/campaigns/[id]/dm/units/[unitId]/page-client.tsx` (повна композиція)
- Modify: `messages/{uk,en}/units.json` (`view.*`)
- Test: `lib/hooks/units/__tests__/useUnitPage.test.tsx`, `components/units/page/__tests__/{UnitFactsPanel,UnitTraitRow,LegendaryPanel}.test.tsx`, `app/(app)/campaigns/[id]/dm/units/[unitId]/__tests__/page-client.test.tsx`

**Interfaces:**
- Consumes: `unitPageModel` (Task 1), `UnitMoveDialog` (Task 3), `useUnitSpellIndex`/`UnitMagicBlock` (Task 4), `AbilityFlow palette="page"` (A Task 3), `UnitCardStats`, `UnitActionRows`, `EntityPortrait`, `HexBadge`, `TallHexBadge`, `useCreatureTypeLabel`, `useAlignmentLabel`.
- Produces:
```ts
export function useUnitPage(campaignId: string, unitId: string): {
    query: UseQueryResult<Unit>;
    model: UnitPageModel | null;
    spells: UnitSpells;
    hrefs: { list: string; edit: string; spell: (spellId: string) => string };
};
```
Компоненти:
- `UnitPageHero({ unit, model, hrefs, actions })` — арка `EntityPortrait arched` + CR `HexBadge`; тип-рядок `creatureType · size · alignment` (лейбли через `useCreatureTypeLabel`, `gameTerms.monster.sizes.*`, `useAlignmentLabel`); `h1` ім'я; зліва `UnitActionRows` + перші риси не дублюються (риси — окрема панель); праворуч `UnitCardStats` (HP-серце, AC-щит, ініціатива, швидкість, CR/XP/сприйняття, шість `TallHexBadge`, основна атака); дії шапки: «Редагувати» (`Link` `hrefs.edit`), «Перемістити в групу» (`actions.onMove`). Lead-підзаголовка в B немає (з'явиться в C).
- `UnitFactsPanel({ facts })` — `dl` без пілюль: «Рятівні кидки» (`СПР +5`), «Чуття», «Пасивне сприйняття», «Мови», «Телепатія», «Рух», «Імунітети»; порожня група не рендериться; уся панель `null`, якщо всі порожні.
- `UnitTraitRow({ line })` — назва (якщо є), `AbilityFlow variant="card" palette="page"`; обгортка ефекту `line-clamp-2`, `HudButton` «Більше/Менше» з `aria-expanded` видно лише коли текст обрізано (перевірка `scrollHeight > clientHeight` у `useLayoutEffect` у самому компоненті — це презентаційна логіка).
- `UnitTraitsPanel({ traits })` — список `UnitTraitRow`; `null` для порожнього.
- `LegendaryPanel({ legendary })` — заголовок з `legendary.actions`/`resistances` (`HudPill tone="accent"`), рядки `UnitTraitRow` з бейджем вартості `HudPill` біля назви.
- `page-client.tsx` — `HudPage width="page"`, `QueryState`; desktop дві колонки (`lg:grid-cols-[minmax(0,1fr)_22rem]`: бій ліворуч — риси, легендарне, магія; довідка праворуч — факти), телефон — одна колонка; `UnitMagicBlock` з `spellHref` і `uses`; `UnitMoveDialog` за станом.

i18n `units.view`: `back`, `edit`, `move`, `loading`, `notFound`, `facts.{title,saves,senses,passivePerception,languages,telepathy,movement,hover,immunities}`, `traits.title`, `legendary.{title,actions,resistances,cost}`, `magic.title`, `more`, `less`.

- [ ] **Step 1: тести.**
  - `useUnitPage`: засіяний `unitKeys.detail` → `model` обчислений, `hrefs.edit = '/campaigns/c1/dm/units/u1/edit'`, `hrefs.spell('s1') = '/campaigns/c1/dm/spells/s1'`.
  - `UnitFactsPanel`: усі групи порожні → `null`; лише мови → одна пара `dt/dd`.
  - `UnitTraitRow` (`isolated` не потрібен; `install-systems` не потрібен, бо `summary` уже готовий): назва рендериться, кнопки «Більше» немає, коли текст не обрізано (у happy-dom `scrollHeight === clientHeight`); `name: ''` → без заголовка.
  - `LegendaryPanel`: бейдж вартості `2` поруч з назвою; у рядку немає чіпа LIMITS з вартістю.
  - `page-client.test.tsx` (`isolated`, `vi.mock('next/navigation')`, `import '@/lib/test/install-systems'`): юніт із магією й легендарними — видно ім'я, панелі, посилання «Редагувати»; юніт-імпорт без статблоку — без панелі фактів, без падіння; `GET` 404 → стан помилки.
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related` по нових файлах → PASS.
- [ ] **Step 3:** eslint (`pnpm lint:dirs --changed`), tsc, `pnpm cycles`, `pnpm test:ratchets` (ui-scale, raw-controls, file-size). Коміт `feat(units): unit page`.

---

### Task 6: жива перевірка в браузері

**Модель:** Sonnet (агент із `claude-in-chrome`; `next build && next start`, локальна Docker-БД).

- [ ] Список юнітів → картка → перегляд; меню картки «Редагувати» → форма → «Зберегти» → перегляд; «Скасувати» → перегляд; «Видалити» → список.
- [ ] «Перемістити в групу» з картки й зі сторінки (юніт з расою, юніт у групі за типом істоти) — групи списку й hero оновлюються.
- [ ] Юніти: дракон із легендарними діями, маг із закляттями (клік по закляттю веде на сторінку закляття з A), імпортований без статблоку, з довгою назвою риси.
- [ ] Магія: імітувати повільну мережу/офлайн у DevTools → скелетон, помилка з повтором.
- [ ] 1440 і 375 px; палітри `tavern`/`parchment`, світлі теми; WHEN/IF один синій, THEN червоний лише зі шкодою.
- [ ] **Stage-перевірка неможлива** без preview-пушу (лише за згодою власника) — зазначити у звіті.

---

### Task 7: `/simplify` і документація

**Модель:** Sonnet (1 агент simplify). Повний прогін, Opus-рев'ю хвилі й мердж — у фінальній задачі плану C.

- [ ] `/simplify` на diff B (від коміту завершення A), 1 агент; `pnpm test:changed`.
- [ ] `docs/architecture/ui-layers.md` — сторінка юніта (`components/units/page`, `page-model`, маршрути, `UnitMoveDialog`); `docs/architecture/abilities.md` — палітра `page` у `AbilityFlow` і `segmentsDealDamage`; `docs/STATUS.md` — запис B.
- [ ] Коміт `docs: unit page (B)`. Наступна сесія — план C.
