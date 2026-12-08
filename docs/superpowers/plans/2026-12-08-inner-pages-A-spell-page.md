# A. Сторінка заклинання: план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/dm/spells/[spellId]` стає сторінкою для читання (hero, ряд статів, панель «Тригери / Як працює / Ефект», опис, класи, юніти, що знають закляття), форма переїжджає на `/dm/spells/[spellId]/edit`; спільні `GroupHeader`/`useGroupOpen` для обох списків.

**Architecture:** Чиста view-модель `lib/utils/spells/flow-model.ts` будує панель із рушійного визначення (`readSpellDefinition` + `describeEffect`) і повертає сегменти/дані, а не текст; переклад на межі (`AbilityFlow`, `useSpellLabels`). Дані й дії сторінки в хуку `useSpellPage`, компоненти в `components/spells/page/` лише рендерять. Маршрут перегляду отримує легший i18n-scope, `/edit` додає редакторський пакет вкладеним `RouteScope`.

**Tech Stack:** Next.js 16 App Router, React 19, TanStack Query, next-intl, Vitest (unit/dom/isolated), Tailwind DS-токени.

**Spec:** `docs/superpowers/specs/2026-12-08-unit-spell-inner-pages-design.md` (розділи «Рішення» 1–2, «A», «Крос-вимоги»). Прототип: `docs/superpowers/prototypes/2026-12-08-inner-pages/spell-page.html`, референс `reference-cards.png`.

## Global Constraints

- **DS:** текст ≥ 12px (`text-xs..3xl`), без `text-[Npx]`; радіуси лише `rounded-sm/lg/xl`; кольори лише токенами (без hex у компонентах); золото (`text-hud-accent-fg`) лише за змістом (рівень, шкода в ряді статів); crimson (`hud-crimson*`, `hud-hp*`) лише HP/шкода; кожен клікабельний елемент — kit-компонент або `ds-interactive`; кожна секція на плоскій панелі (`ds-panel`/`HudPanel`), нічого не «плаває» на фоні сторінки.
- **Шари:** компоненти й `app/**` не імпортують `@/lib/api/*` і не роблять `fetch`; логіка в хуках (`lib/hooks/<domain>`) і `lib/utils`; імпорт хуків лише з бареля теки (`@/lib/hooks/spells`, `@/lib/hooks/units`, `@/lib/hooks/common`); ключі query — фабрики в `keys.ts`; ≤ ~7 пропсів, колбеки групуються в об'єкт `actions`.
- **i18n:** ключі `uk` + `en` в `messages/<locale>/*.json`, кирилиці в коді немає (крім наявного прецеденту regex-літералів у `lib/utils/spells/card-model.ts`), не-React код повертає ключі/сегменти.
- **Коментарі:** мінімальні, англійською, один рядок лише для неочевидного «чому».
- **Мобільний:** одна колонка, без hover-only дій, довгі тексти `min-w-0`/`break-words`/`line-clamp`.
- **Vitest:** чисті тести без `vi.mock` → проєкт `unit`/`dom` (реєстр систем уже встановлений); файл із `vi.mock` → `isolated`, і якщо рендерить `AbilityFlow`/`describeEffect` — `import '@/lib/test/install-systems'`. UI-тести: `// @vitest-environment happy-dom` першим рядком.
- **Агенти-імплементери:** НЕ запускають повний `pnpm test:run`; лише `pnpm test:related <files>` / `pnpm test:changed`; `pnpm exec eslint --fix <touched files>`; `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`; `pnpm cycles`; `pnpm test:ratchets` наприкінці задачі, що чіпає i18n/UI. Жодного `--allow-growth` без згоди власника. Не пушити. Коміт на гілці `feat/unit-spell-inner-pages`.
- **Повний прогін** `pnpm test:run` — один раз перед мерджем (Task 7), мердж лише в локальний `main`.

## Review Focus

1. **Закляття без структурованих правил** (`executionMode: 'manual'` або без ефектів і кубиків): панель схлопується в один приглушений рядок, сторінка не падає. Тест — Task 2 (`flow-model` кейс `manual`), Task 4 (`SpellFlowPanel` рендерить `view.flow.noRules`).
2. **Реакції** (Counterspell, Shield): блок «Тригери» починається з тексту тригера (`casting.trigger`), не з вартості дії; без тексту — `reactionOn`. Тест — Task 2 (Shield, Counterspell, синтетичний `reactionOn`).
3. **Каст без save / з атакою / з `systemTest`**: розділення «успіх/провал» є лише для save, для атаки — «промах», для auto — нічого; `systemTest` не ламає `useSpellLabels` (ключа `spells.inline.resolution.systemTest` немає). Тест — Task 2 (Fire Bolt, Magic Missile, синтетичний `systemTest`), Task 4 (рендер кроку `systemTest`).
4. **Дуже довгий опис / довгий тригер / довгі матеріали**: без горизонтального скролу на 375px. Тест — Task 4 (рендер довгого тексту має `break-words`/`min-w-0` контейнер), перевірка — Task 6.
5. **Відсутня іконка / група / класи / жоден юніт не знає закляття**: hero з fallback `SpellIcon`, порожні блоки не рендеряться. Тест — Task 4 (`SpellPageHero` з `icon: null`, `SpellKnownBy` з `[]`).

---

## Відхилення від spec

- **Юніти, що знають закляття:** `useUnitSpellIndex` робить зворотне (id закляття → закляття для юніта). Замість нього — новий фільтр списку юнітів `GET /units?knowsSpell=<id>` (compact `{id,name,avatar}` із серверного кешу `getCachedUnits`, без нового запиту до БД) і хук `useUnitsKnowingSpell`.
- **`toSpellReferencePreview` не є джерелом панелі:** він приймає `SpellFormData` форми. `flow-model` читає `Spell` через `readSpellDefinition` (як `card-model`) і `describeEffect`.
- **Route scope `/edit`:** вкладений layout успадковує scope батька, тому дублювати пакет не треба. Перегляд отримує легший scope (без `abilityEditor`), `/edit` додає лише `abilityEditor` + системну сторінку `dmSpells` (прецедент `[id]/character` → `[id]/character/edit`).
- **Чіп «стан зі строком»:** `describeEffect(applyCondition)` уже закінчується строком (`× {rounds}`), окремий чіп дублював би текст; строк лишається в кінці чіпа THEN.
- **IF «в межах дистанції»** не додаємо: дистанція вже в ряді статів, а одиниці відстані живуть у `gameTerms` і залежать від системи.
- **«Mechanics» на сторінці немає:** панель його замінює; компактна таблиця апкасту — усередині панелі, лише коли `upcastDice > 0` і рівень ≥ 1.
- **`useMoveSpellToGroup`** зараз інвалідовує лише список; сторінка показує групу з `useSpell`, тому додаємо інвалідацію `spellKeys.detail`.
- **Друк одного закляття:** наявна `/dm/print/spells` друкує всі; додаємо фільтр `?spell=<id>`.

## Файли

| Файл | Дія | Відповідальність |
|---|---|---|
| `components/common/rail/GroupHeader.tsx` | create | шапка групи списку (іконка, назва, лічильник, toggle, trailing) |
| `lib/hooks/common/useGroupOpen.ts` | create | стан розкриття груп (+ експорт з `index.ts`) |
| `components/{units,spells}/list/*GroupSection.tsx`, `*Catalog.tsx`, `lib/hooks/units/useUnitsList.ts` | modify | перехід на спільні |
| `lib/utils/spells/flow-model.ts` | create | чиста модель панелі |
| `lib/utils/spells/card-model.ts` | modify | експорт `spellDiceLabel`, `splitHigherLevels` |
| `components/abilities/flow/AbilityFlow.tsx`, `flow-part.ts`, `lib/utils/abilities/segments.ts` | modify | палітра `page` (IF = WHEN, THEN червоний лише зі шкодою) |
| `lib/hooks/spells/useSpellPage.ts`, `lib/hooks/units/useUnitsKnowingSpell.ts` | create | дані/дії сторінки |
| `lib/server/content/resources/units.ts`, `lib/api/units.ts`, `lib/hooks/units/keys.ts` | modify | фільтр `knowsSpell` |
| `components/spells/page/{SpellPageHero,SpellFlowPanel,SpellFlowSteps,SpellUpcastTable,SpellDescription,SpellKnownBy}.tsx` | create | рендер |
| `app/(app)/campaigns/[id]/dm/spells/[spellId]/{page.tsx,page-client.tsx}` | modify/create | перегляд |
| `app/(app)/campaigns/[id]/dm/spells/[spellId]/edit/{layout.tsx,page.tsx}` | create | форма |
| `components/spells/form/forms/SpellEditForm.tsx`, `components/spells/list/card/SpellCardMenu.tsx`, `lib/hooks/spells/useSpells.ts` | modify | маршрути, інвалідація |
| `app/(app)/campaigns/[id]/dm/print/spells/page.tsx` | modify | `?spell=` |
| `lib/i18n/route-scopes.ts`, `lib/i18n/test/route-budgets.ts`, `lib/i18n/__tests__/route-scopes.test.ts` | modify | scopes |
| `messages/{uk,en}/{spells,abilityRegistry}.json` | modify | ключі |

---

### Task 1: Крок 0 — `GroupHeader` + `useGroupOpen` для обох списків

**Модель:** Sonnet.

**Files:**
- Create: `components/common/rail/GroupHeader.tsx`, `components/common/rail/__tests__/GroupHeader.test.tsx`
- Create: `lib/hooks/common/useGroupOpen.ts`, `lib/hooks/common/__tests__/useGroupOpen.test.tsx`
- Modify: `lib/hooks/common/index.ts` (експорт), `components/units/list/UnitGroupSection.tsx`, `components/spells/list/SpellGroupSection.tsx`, `components/units/list/UnitCatalog.tsx`, `components/spells/list/SpellCatalog.tsx`, `lib/hooks/units/useUnitsList.ts`

**Interfaces:**
- Produces:
```ts
// lib/hooks/common/useGroupOpen.ts
export function useGroupOpen(args: {
    keys: string[];          // visible group keys in display order
    total: number;           // items across all groups
    searching: boolean;      // active search or tag filter: everything open
    selected: string | null; // group picked in the rail: always open, no toggle
}): {
    isOpen: (key: string) => boolean;
    toggleOf: (key: string) => (() => void) | undefined; // undefined = not collapsible
};
```
```tsx
// components/common/rail/GroupHeader.tsx (no domain types: common layer)
export function GroupHeader(props: {
    icon: ReactNode;
    title: string;
    subtitle: string;
    open: boolean;
    onToggle?: () => void;
    trailing?: ReactNode;
    surface?: HTMLAttributes<HTMLDivElement>; // drag-and-drop handlers + extra className of the ds-panel row
}): JSX.Element;
```

Рішення: `collapsible = total > COLLAPSE_ABOVE && !searching`; без збереженого стану відкрита перша група (`keys[0]`), як зараз. Пошук у юнітах більше не тримає власний `open`/`setOpen`/`openInputs` у `useUnitsList`: `groups` уже відфільтровані пошуком, тож «все відкрито» еквівалентне. Прибрати з `useUnitsList` поля `view.open`, `view.setOpen` і логіку `openInputs`.

- [ ] **Step 1: тести хука** (`renderHook`, dom-проєкт):
  - `total ≤ COLLAPSE_ABOVE` → `isOpen` true для всіх, `toggleOf` → `undefined`;
  - великий список → відкрита лише `keys[0]`; `toggleOf('b')()` відкриває `b`, повторний — закриває;
  - `searching: true` → усі відкриті, `toggleOf` → `undefined`;
  - `selected: 'c'` → `isOpen('c')` true і `toggleOf('c')` → `undefined`, інші групи тогляться.
- [ ] **Step 2: тест `GroupHeader`**: з `onToggle` рендерить `button` з `aria-expanded`, клік кличе `onToggle`; без `onToggle` — немає кнопки; `trailing` рендериться поза кнопкою; `surface.onDrop` навішується на рядок.
- [ ] **Step 3:** запустити `pnpm test:related lib/hooks/common/useGroupOpen.ts components/common/rail/GroupHeader.tsx` → FAIL.
- [ ] **Step 4:** реалізувати хук (`useState<string[] | null>(null)` для локально відкритих) і `GroupHeader` (розмітка з `UnitGroupSection`: `ds-panel flex items-center gap-2 rounded-xl px-3 py-2`, `HudButton` + `ChevronDown` із `rotate-180`).
- [ ] **Step 5:** перевести `UnitGroupSection`/`SpellGroupSection` на `GroupHeader` (DnD юнітів — через `surface`; ring при `over` — через `surface.className`), а `UnitCatalog`/`SpellCatalog` — на `useGroupOpen`; видалити локальні `toggle`/`openLocal`.
- [ ] **Step 6:** `pnpm test:related components/units/list/UnitGroupSection.tsx components/spells/list/SpellGroupSection.tsx lib/hooks/units/useUnitsList.ts "app/(app)/campaigns/[id]/dm/units/page-client.tsx"` → PASS (наявні тести списків не змінюють поведінки).
- [ ] **Step 7:** eslint по торкнутих файлах, `pnpm cycles`, tsc. Коміт `refactor(lists): shared GroupHeader and useGroupOpen`.

---

### Task 2: `flow-model` — чиста модель панелі

**Модель:** Sonnet (повний код нижче).

**Files:**
- Create: `lib/utils/spells/flow-model.ts`, `lib/utils/spells/__tests__/flow-model.test.ts`
- Modify: `lib/utils/spells/card-model.ts` (винести `spellDiceLabel`, додати `splitHigherLevels`), `lib/utils/spells/__tests__/card-model.test.ts`

**Interfaces:**
- Consumes: `readSpellDefinition` (`lib/utils/spells/model/read.ts`), `describeEffect` (`lib/utils/abilities/registry/effects`), `seg`/`Segment`/`AbilityFlowSummary` (`lib/utils/abilities/segments.ts`).
- Produces: `spellFlowModel(spell: Spell): SpellFlowModel`; `spellDiceLabel(def, count?)`; `splitHigherLevels(body: string): { main: string; higher: string | null }`; тип `SpellFlowModel` (нижче).

- [ ] **Step 1: тести на реальних закляттях.** Фікстури читаються з `data/templates/srd-5.2/spells.json` (`readFileSync` + пошук за `name`, `id = slug`). Таблиця (`it.each`):

| Закляття | Очікування |
|---|---|
| Fireball | `mode 'rules'`; `trigger.when[0].key === 'summary.spell.cast'` з `cost 'action'`; `trigger.if` містить `summary.spell.ifSave` (ability `options.abilities.dexterity`); `split = { kind: 'save', onSuccess: 'half' }`; `effects[0].damage === true`; `upcast.levels = [3,4,5,6]`, `upcast.dice = ['8d6','9d6','10d6','11d6']`; `empty = ['conditions','zone','summon','movement']` |
| Fire Bolt | `split = { kind: 'attack', halfOnMiss: false }`; `upcast === null` (рівень 0) |
| Magic Missile | `split === null` (auto); `effects[0].damage === true` |
| Shield | `reaction === true`; `trigger.when[0]` = `summary.text` з `value` = текст `casting.trigger`; `effects.every(e => !e.damage)` |
| Counterspell | `reaction === true`, `when[0].key === 'summary.text'`; save Constitution у `if` |
| Hold Person | `split.onSuccess === 'none'`; `empty` не містить `'conditions'` |
| Thunderwave | `empty` не містить `'movement'`; одна лінія з `damage`, одна (push) без |
| Cure Wounds | `effects[0].damage === false`; кроки містять `{ kind: 'dice', damage: false }` |
| Find Familiar | `empty` не містить `'summon'` |
| Light | `effects` без шкоди, `steps` без `dice` |

  Синтетичні кейси: `executionMode: 'manual'` → `mode 'none'`; без ефектів і з `dice: 0` → `mode 'none'`; реакція з `casting: { reactionOn: { on: 'damageTaken' } }` → `when[0].key === 'triggers.reaction.options.on.damageTaken'`; реакція без `casting` → `triggers.reaction.label`; `resolution: { kind: 'systemTest', test: 'x', onPass: 'none' }` → `if` має `summary.spell.ifTest`, `split === null`, кроки мають `{ kind: 'resolution' }`. Тест `splitHigherLevels`: en «Using a Higher-Level Spell Slot.», en «Cantrip Upgrade.», uk «Використання комірки заклинань вищого рівня.», uk «**На вищих рівнях.**», текст без заголовка → `higher: null`.
- [ ] **Step 2:** `pnpm test:related lib/utils/spells/flow-model.ts` → FAIL.
- [ ] **Step 3: реалізація.**

```ts
// lib/utils/spells/flow-model.ts
import { MAX_SPELL_LEVEL } from '@/lib/constants/spells';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import {
    type AbilityFlowSummary,
    type Segment,
    seg,
} from '@/lib/utils/abilities/segments';
import { spellDiceLabel } from '@/lib/utils/spells/card-model';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import type {
    SpellDefinition,
    SpellResolution,
    SpellTargeting,
} from '@/lib/utils/spells/model/schema';
import type { Spell } from '@/types/spells';

export type SpellFlowCategory = 'conditions' | 'zone' | 'summon' | 'movement';

export type SpellFlowStep =
    | { kind: 'targeting'; targeting: SpellTargeting }
    | { kind: 'resolution'; resolution: SpellResolution }
    | { kind: 'dice'; dice: string; damage: boolean }
    | { kind: 'upcast'; dice: string | null; targets: number | null };

export interface SpellFlowEffect {
    summary: AbilityFlowSummary;
    damage: boolean;
}

export interface SpellFlowModel {
    mode: 'rules' | 'none';
    reaction: boolean;
    trigger: AbilityFlowSummary;
    steps: SpellFlowStep[];
    effects: SpellFlowEffect[];
    split:
        | { kind: 'save'; onSuccess: 'half' | 'none' }
        | { kind: 'attack'; halfOnMiss: boolean }
        | null;
    empty: SpellFlowCategory[];
    upcast: { levels: number[]; dice: string[] } | null;
}

const CATEGORY_KINDS: Record<SpellFlowCategory, readonly string[]> = {
    conditions: ['applyCondition', 'charm', 'suppressConditions'],
    zone: ['anchoredZone', 'createTerrain'],
    summon: ['summonUnit', 'summonGroup', 'summonInline', 'moveSummon', 'phantom'],
    movement: ['push', 'pull', 'moveTo', 'teleportTo', 'moveSelf', 'teleportSelf'],
};

const DAMAGE_KINDS = new Set(['dealDamage', 'dot']);

const HEAL_KINDS = new Set(['heal', 'hot']);

const UPCAST_COLUMNS = 4;

const line = (then: Segment[]): AbilityFlowSummary => ({
    when: [],
    if: [],
    then: [then],
    limits: [],
});

function whenOf(def: SpellDefinition): Segment[] {
    if (def.cost !== 'reaction')
        return [seg('summary.spell.cast', { cost: def.cost })];

    if (def.casting?.trigger)
        return [seg('summary.text', { value: def.casting.trigger })];

    if (def.casting?.reactionOn)
        return [seg(`triggers.reaction.options.on.${def.casting.reactionOn.on}`)];

    return [seg('triggers.reaction.label')];
}

function ifOf(res: SpellResolution): Segment[] {
    if (res.kind === 'save')
        return [seg('summary.spell.ifSave', { ability: seg(`options.abilities.${res.ability}`) })];

    if (res.kind === 'attack') return [seg('summary.spell.ifAttack')];

    if (res.kind === 'systemTest')
        return [seg('summary.spell.ifTest', { test: res.test })];

    return [];
}

function splitOf(res: SpellResolution): SpellFlowModel['split'] {
    if (res.kind === 'save') return { kind: 'save', onSuccess: res.onSuccess };

    if (res.kind === 'attack')
        return { kind: 'attack', halfOnMiss: res.halfOnMiss === true };

    return null;
}

function upcastOf(def: SpellDefinition, level: number): SpellFlowModel['upcast'] {
    if (level < 1 || !def.upcastDice || def.dice <= 0) return null;

    const per = def.upcastDice;

    const levels = Array.from(
        { length: Math.min(UPCAST_COLUMNS, MAX_SPELL_LEVEL - level + 1) },
        (_, i) => level + i
    );

    return {
        levels,
        dice: levels.map(
            (l) => spellDiceLabel(def, def.dice + per * (l - level)) ?? ''
        ),
    };
}

export function spellFlowModel(spell: Spell): SpellFlowModel {
    const def = readSpellDefinition(spell);

    const kinds = def.effects.map((e) => e.kind as string);

    const heals = kinds.some((k) => HEAL_KINDS.has(k));

    const dice = spellDiceLabel(def);

    const none =
        def.executionMode === 'manual' ||
        (def.effects.length === 0 && def.dice === 0);

    return {
        mode: none ? 'none' : 'rules',
        reaction: def.cost === 'reaction',
        trigger: { when: whenOf(def), if: ifOf(def.resolution), then: [], limits: [] },
        steps: [
            { kind: 'targeting', targeting: def.targeting },
            { kind: 'resolution', resolution: def.resolution },
            ...(dice ? [{ kind: 'dice' as const, dice, damage: !heals }] : []),
            ...(def.upcastDice || def.upcastTargets
                ? [{
                      kind: 'upcast' as const,
                      dice: def.upcastDice ? spellDiceLabel(def, def.upcastDice) : null,
                      targets: def.upcastTargets ?? null,
                  }]
                : []),
        ],
        effects: def.effects.map((e) => ({
            summary: line(describeEffect(e)),
            damage: DAMAGE_KINDS.has(e.kind),
        })),
        split: splitOf(def.resolution),
        empty: (Object.keys(CATEGORY_KINDS) as SpellFlowCategory[]).filter(
            (c) => !kinds.some((k) => CATEGORY_KINDS[c].includes(k))
        ),
        upcast: upcastOf(def, spell.level),
    };
}
```

```ts
// lib/utils/spells/card-model.ts (additions; spellCardModel uses spellDiceLabel for `damage`)
export function spellDiceLabel(
    def: Pick<SpellDefinition, 'dice' | 'dieSides' | 'damageBonus'>,
    count = def.dice
): string | null {
    if (count <= 0) return null;

    const bonus = def.damageBonus ? `${def.damageBonus > 0 ? '+' : ''}${def.damageBonus}` : '';

    return `${count}d${def.dieSides ?? 6}${bonus}`;
}

// localized headings of the higher-level paragraph in imported descriptions
const HIGHER =
    /^\**(?:Using a Higher-Level Spell Slot|At Higher Levels|Cantrip Upgrade|Використання комірки заклинань вищого рівня|На вищих рівнях|Покращення замовляння)\.\**\s*/m;

export function splitHigherLevels(body: string): { main: string; higher: string | null } {
    const match = HIGHER.exec(body);

    if (!match) return { main: body, higher: null };

    return {
        main: body.slice(0, match.index).trimEnd(),
        higher: body.slice(match.index + match[0].length).trim() || null,
    };
}
```
  Перевірити `eslint` на `card-model.ts`: кириличний regex-літерал уже є прецедентом (`CONCENTRATION`); якщо правило кирилиці спрацює, не додавати файл до ratchet, а спитати власника.
- [ ] **Step 4:** `pnpm test:related lib/utils/spells/flow-model.ts lib/utils/spells/card-model.ts` → PASS.
- [ ] **Step 5:** eslint, tsc, `pnpm cycles`. Коміт `feat(spells): flow model for the spell page`.

---

### Task 3: палітра `page` для `AbilityFlow` + i18n-ключі сегментів

**Модель:** Sonnet.

**Files:**
- Modify: `components/abilities/flow/AbilityFlow.tsx`, `components/abilities/flow/flow-part.ts`, `lib/utils/abilities/segments.ts`
- Modify: `messages/{uk,en}/abilityRegistry.json` (`summary.spell.*`)
- Test: `components/abilities/flow/__tests__/AbilityFlow.test.tsx` (створити, якщо немає), `lib/utils/abilities/__tests__/segments.test.ts` (додати кейс)

**Interfaces:**
- Produces: проп `AbilityFlow` `palette?: 'default' | 'page'` (дефолт `'default'`, поведінка інших екранів не змінюється); `segmentsDealDamage(segs: readonly Segment[]): boolean` у `segments.ts` (true, якщо є ключ `summary.effects.dealDamage` або `summary.effects.dot`, рекурсивно по `params`); у `flow-part.ts` — `FLOW_NEUTRAL = { border: 'border-hud-faint-deco', text: 'text-hud-muted' }`.

Рішення палітри `page`: WHEN і IF — `FLOW_BORDER.when`/`FLOW_TEXT.when`; THEN — `FLOW_BORDER.then`, лише якщо `segmentsDealDamage(item)`, інакше `FLOW_NEUTRAL`; LIMITS без змін. Юніти (план B) використовують ту саму палітру.

i18n (`abilityRegistry.summary.spell`):

| Ключ | en | uk |
|---|---|---|
| `cast` | `{cost, select, action {cast as an action} bonusAction {cast as a bonus action} long {long casting} other {cast}}` | `{cost, select, action {накладання дією} bonusAction {накладання бонусною дією} long {тривале накладання} other {накладання}}` |
| `ifSave` | `target fails a {ability} saving throw` | `ціль провалює рятівний кидок ({ability})` |
| `ifAttack` | `the spell attack hits` | `атака закляттям влучає` |
| `ifTest` | `test: {test}` | `перевірка: {test}` |

- [ ] **Step 1: тести.** `segmentsDealDamage`: `[seg('summary.effects.dealDamage', …)]` → true; `heal` → false; вкладений сегмент у `params` → true. `AbilityFlow palette="page"`: чіп `data-part="if"` має клас `border-[color:var(--flow-when)]`; THEN без шкоди має `border-hud-faint-deco`; THEN зі шкодою — `--flow-then`; без `palette` класи як раніше. Тест `isolated` не потрібен (без `vi.mock`); перекладів не перевіряємо, лише `data-part`/класи.
- [ ] **Step 2:** `pnpm test:related components/abilities/flow/AbilityFlow.tsx lib/utils/abilities/segments.ts` → FAIL; реалізувати; → PASS. Плюс `pnpm test:run lib/i18n/__tests__/parity.test.ts lib/i18n/__tests__/label-keys-abilityRegistry.test.ts`.
- [ ] **Step 3:** eslint, tsc, `pnpm cycles`. Коміт `feat(abilities): page palette for flow chips`.

---

### Task 4: дані й компоненти сторінки закляття

**Модель:** Sonnet.

**Files:**
- Modify: `lib/server/content/resources/units.ts` (`list`: параметр `knowsSpell`), `lib/api/units.ts` (`getUnitsKnowingSpell`), `lib/hooks/units/keys.ts` (`knowing`), `lib/hooks/units/index.ts`
- Create: `lib/hooks/units/useUnitsKnowingSpell.ts`, `lib/hooks/spells/useSpellPage.ts` (+ експорт у `lib/hooks/spells/index.ts`)
- Modify: `lib/hooks/spells/useSpells.ts` (`useMoveSpellToGroup` інвалідовує ще `spellKeys.detail(campaignId, spellId)`)
- Create: `components/spells/page/SpellPageHero.tsx`, `SpellFlowPanel.tsx`, `SpellFlowSteps.tsx`, `SpellUpcastTable.tsx`, `SpellDescription.tsx`, `SpellKnownBy.tsx`
- Test: `lib/server/content/__tests__/units-knows-spell.test.ts`, `lib/hooks/spells/__tests__/useSpellPage.test.tsx`, `components/spells/page/__tests__/SpellFlowPanel.test.tsx`, `components/spells/page/__tests__/SpellPageHero.test.tsx`, `components/spells/page/__tests__/SpellKnownBy.test.tsx`
- Modify: `messages/{uk,en}/spells.json` (`view.*`)

**Interfaces:**
- Consumes: `spellFlowModel`, `splitHigherLevels` (Task 2); `AbilityFlow palette="page"` (Task 3); `spellCardModel`, `SpellCardStats`, `SpellClasses`, `SpellCardMenu`, `SpellIcon`, `HexBadge`, `EntityPortrait`, `useSpellDescriptionDoc`, `ScenarioRichText`, `useSpellLabels`, `useCopyToClipboard`.
- Produces:
```ts
// lib/hooks/units/keys.ts
knowing: (campaignId: string, spellId: string) => ['units', campaignId, 'knows', spellId] as const,
// lib/api/units.ts
export const getUnitsKnowingSpell = (campaignId: string, spellId: string) =>
    campaignGet<UnitListItem[]>(campaignId, `/units?knowsSpell=${encodeURIComponent(spellId)}`);
// lib/hooks/units/useUnitsKnowingSpell.ts
export function useUnitsKnowingSpell(campaignId: string, spellId: string): UseQueryResult<UnitListItem[]>;
// lib/hooks/spells/useSpellPage.ts
export function useSpellPage(campaignId: string, spellId: string): {
    query: UseQueryResult<Spell>;
    card: SpellCardModel | null;
    flow: SpellFlowModel | null;
    groups: SpellGroup[];
    knownBy: UnitListItem[];
    hrefs: { list: string; edit: string; print: string; unit: (unitId: string) => string };
    actions: { moveToGroup: (spellId: string, groupId: string | null) => void };
};
```
Сервер: у `unitsResource.list`, якщо `query.get('knowsSpell')` задано, повернути compact-рядки юнітів, у яких `knownSpells` або `spellcasting.spells[].spellId` містить id (фільтр по результату `getCachedUnits`, нового запиту до БД немає). `unitWriteKeys` інвалідовують префікс `['units', campaignId]`, тож новий ключ свіжіє після правок юнітів.

Компоненти (≤ 7 пропсів кожен):
- `SpellPageHero({ spell, card, actions })` — `EntityPortrait` (fallback `SpellIcon`), `HexBadge` рівня (`tone` як у `SpellCard`), рядок «школа · група», ім'я `h1`, позначки концентрації/ритуалу іконкою + текстом (стан читається і коли `false`: `view.concentration.on/off`, `view.ritual.on/off`), `SpellCardStats` (вже містить золоту шкоду), матеріали окремим рядком під статами, дії: `Button asChild` → `Link` «Редагувати» на `hrefs.edit`, «Копіювати ID», «Друк» (`Link` на `hrefs.print`, `target="_blank"`), `SpellCardMenu` (переміщення в групу).
- `SpellFlowPanel({ flow })` — одна `ds-panel` на всю ширину; три колонки `lg:grid-cols-3`, одна колонка нижче. `mode === 'none'` → один приглушений рядок `view.flow.noRules`. «Тригери»: `AbilityFlow summary={flow.trigger} variant="card" palette="page"`. «Як працює»: `SpellFlowSteps`. «Ефект»: кожен `flow.effects[i].summary` через `AbilityFlow palette="page"`; `split` → два вкладені `ds-inset` («Рятівний кидок успішний: пів шкоди / без ефекту», «Провалений: повний ефект»; для атаки — «Промах: пів шкоди / нічого»); `flow.empty.length > 0` → один приглушений рядок `view.flow.empty` з переліком категорій; `flow.upcast` → `SpellUpcastTable`.
- `SpellFlowSteps({ steps })` — нумерований `ol`; `targeting`/`resolution` через `useSpellLabels()`, але `resolution.kind === 'systemTest'` → `t('view.flow.step.systemTest', { test })`; `dice` → значення золотом лише якщо `damage`, інакше звичайним кольором; `upcast` → `view.flow.step.upcast`.
- `SpellUpcastTable({ upcast })` — `table` з рядками «Комірка» / «Кубики», `overflow-x-auto` усередині панелі.
- `SpellDescription({ description, campaignId })` — `useSpellDescriptionDoc` + `splitHigherLevels` до перетворення; `ScenarioRichText`; «На вищих рівнях» окремим `ds-inset`.
- `SpellKnownBy({ units, unitHref })` — стрічка малих токенів (`EntityIcon` 48px + ім'я, `Link` з `ds-interactive`); порожній список → `null`.

i18n `spells.view`: `back`, `edit`, `copyId`, `print`, `concentration.{on,off}`, `ritual.{on,off}`, `material`, `description`, `higherLevels`, `classes`, `knownBy`, `flow.{title,triggers,howItWorks,effect,noRules,empty,saveSucceeds,saveFails,attackMisses,half,none,full}`, `flow.category.{conditions,zone,summon,movement}`, `flow.step.{targeting,resolution,dice,upcast,systemTest}`, `upcast.{slot,dice}`, `loading`, `notFound`. Тексти uk пише імплементер у тоні `messages/uk/spells.json` (без нових термінів: «рятівний кидок», «комірка», «накладання»).

- [ ] **Step 1: тести.**
  - `units-knows-spell.test.ts` (фейкова БД `@/lib/test/fake-db` або виклик `unitsResource.list` з підміненим `getCachedUnits` → `isolated`): повертає лише юнітів із закляттям у `knownSpells` або `spellcasting.spells`; поля лише `id,name,avatar`; без параметра поведінка не змінилась.
  - `useSpellPage.test.tsx` (`QueryClientProvider` з засіяними `spellKeys.detail`, `spellKeys.groups`, `unitKeys.knowing`): `card`/`flow` обчислені; `hrefs.edit === '/campaigns/c1/dm/spells/s1/edit'`; `hrefs.print` містить `?spell=s1`.
  - `SpellFlowPanel.test.tsx` (`vi.mock('next-intl')` не використовувати; рендер через `NextIntlClientProvider` з `messages/en` за прецедентом сусідніх тестів або ключі-як-текст): `mode 'none'` → лише `view.flow.noRules`; save-закляття → два інсети; `empty` → один рядок; крок `systemTest` рендериться без падіння; дуже довгий текст тригера (2 000 символів) у контейнері з `break-words`/`min-w-0`.
  - `SpellPageHero.test.tsx`: `icon: null` → fallback `SpellIcon`; `concentration false` → текст «off»-ключа присутній; посилання «Редагувати» веде на `/edit`.
  - `SpellKnownBy.test.tsx`: `[]` → нічого; два юніти → два посилання на `/dm/units/<id>`.
- [ ] **Step 2:** `pnpm test:related` по нових/змінених файлах → FAIL; реалізувати; → PASS.
- [ ] **Step 3:** eslint по `components/spells/page lib/hooks/spells lib/hooks/units lib/server/content/resources`, tsc, `pnpm cycles`, `pnpm test:run lib/i18n/__tests__/parity.test.ts lib/i18n/__tests__/label-keys-spells.test.ts`. Коміт `feat(spells): spell page components and data`.

---

### Task 5: маршрути перегляд/редагування, scopes, меню, друк

**Модель:** Sonnet.

**Files:**
- Modify: `app/(app)/campaigns/[id]/dm/spells/[spellId]/page.tsx` (рендер `SpellPageClient`)
- Create: `app/(app)/campaigns/[id]/dm/spells/[spellId]/page-client.tsx` (композиція ≤ ~150 рядків: `HudPage width="page"`, `QueryState`, hero → панель → двоколонкова сітка `lg:grid-cols-[minmax(0,1fr)_20rem]` опис | класи + юніти)
- Create: `app/(app)/campaigns/[id]/dm/spells/[spellId]/edit/layout.tsx` (`RouteScope route="[id]/dm/spells/[spellId]/edit"`), `.../edit/page.tsx` (колишній вміст `[spellId]/page.tsx`: `requireCampaignDM` + `SpellEditForm`)
- Modify: `components/spells/form/forms/SpellEditForm.tsx` (після збереження і «Скасувати»/«Назад» → `viewHref = /campaigns/${id}/dm/spells/${spellId}`; після видалення → список)
- Modify: `components/spells/list/card/SpellCardMenu.tsx` (пункт «Редагувати» → `${href}/edit`)
- Modify: `app/(app)/campaigns/[id]/dm/print/spells/page.tsx` (`searchParams.spell` фільтрує список до одного)
- Modify: `lib/i18n/route-scopes.ts`, `lib/i18n/test/route-budgets.ts`, `lib/i18n/__tests__/route-scopes.test.ts` (`ROUTE_SCOPE_UNUSED_ALLOWED`)
- Test: `components/spells/list/card/__tests__/SpellCard.test.tsx` (пункт меню), `app/(app)/campaigns/[id]/dm/spells/[spellId]/__tests__/page-client.test.tsx`

**Interfaces:**
- Consumes: `useSpellPage` і компоненти Task 4.
- Produces: `RouteKey` `'[id]/dm/spells/[spellId]/edit'`; маршрут перегляду `/dm/spells/[spellId]`, форма `/dm/spells/[spellId]/edit`.

Scopes (стартова точка; остаточний склад диктує `route-scopes.test.ts`):
```ts
'[id]/dm/spells/[spellId]': ['abilityDisplay', 'characterSheet', 'scenarioTexts'], // ScenarioRichText of the description
'[id]/dm/spells/[spellId]/edit': ['abilityEditor', 'reference'],
```
`ROUTE_SYSTEM_PAGE`: `dmSpells` переноситься з `[spellId]` на `[spellId]/edit` (системна сторінка редактора). Бюджети `[spellId]` і `[spellId]/edit` (весь ланцюг): ставимо виміряне значення з `scope-size.test.ts` + 0.5 КБ у `route-budgets.ts`, фіксуємо нове значення в повідомленні коміту й `STATUS.md`; власник дозволив, питати не треба (лише ці бюджети маршрутів, не інші ratchet-и).

- [ ] **Step 1: тести.** `SpellCard.test.tsx`: пункт «Редагувати» має `href` `/campaigns/c1/dm/spells/s1/edit`. `page-client.test.tsx` (`isolated`, `vi.mock('next/navigation')`, `import '@/lib/test/install-systems'`): із засіяним кешем рендерить ім'я, панель і посилання «Редагувати»; `useSpell` з помилкою 404 → `QueryState` показує стан помилки, сторінка не падає.
- [ ] **Step 2:** FAIL → реалізація → `pnpm test:related` по змінених файлах → PASS.
- [ ] **Step 3: scopes.** `pnpm test:run lib/i18n/__tests__/route-scopes.test.ts lib/i18n/__tests__/scope-size.test.ts lib/i18n/__tests__/route-namespaces.test.ts`; додати/прибрати записи `ROUTE_SCOPE_UNUSED_ALLOWED` строго за виводом тесту (причина `PACK`), stale-тест має бути зеленим.
- [ ] **Step 4: пошук пропущених посилань:** `grep -rnE "dm/spells/\\$\{|/spells/\\$\{" components lib app systems` — усі переходи до форми ведуть на `/edit`, `mentionHref`/`ConditionUsageDialog` лишаються на перегляді (це бажано).
- [ ] **Step 5:** eslint (`pnpm lint:dirs --changed`), tsc, `pnpm cycles`, `pnpm test:ratchets`. Коміт `feat(spells): view page at [spellId], form at [spellId]/edit`.

---

### Task 6: жива перевірка в браузері

**Модель:** Sonnet (агент із `claude-in-chrome`; `next build && next start`, не `dev`, локальна Docker-БД `pnpm db:local`; акаунти з `reference-test-accounts.md` у пам'яті).

- [ ] Відкрити `/campaigns/<id>/dm/spells`, клік по картці → сторінка перегляду; меню картки «Редагувати» → форма; «Зберегти» → назад на перегляд; «Видалити» → список.
- [ ] Перевірити: Fireball (save + апкаст), Shield/Counterspell (тригер-текст), Fire Bolt (атака), Light (без шкоди, нейтральний THEN), закляття без правил (`manual`, напр. імпортоване), закляття без іконки, довгий опис.
- [ ] Ширина 1440 і 375 px: одна колонка, без горизонтального скролу, дії доступні без hover.
- [ ] Палітри `tavern` і `parchment` + світлі теми: контраст чіпів, золото лише на рівні/шкоді, crimson лише на шкоді.
- [ ] Друк одного закляття (`?spell=`), «Копіювати ID», переміщення в групу оновлює рядок групи в hero.
- [ ] Скріншоти — у звіт власнику. **Stage-перевірка в цій хвилі неможлива** (preview-пуш лише за згодою власника): зазначити це явно.

---

### Task 7: `/simplify` і документація

**Модель:** Sonnet (simplify — 1 агент). Повний `pnpm test:run`, Opus-рев'ю всієї хвилі й локальний мердж — у фінальній задачі плану C (A, B, C живуть на одній гілці).

- [ ] `/simplify` на diff A (`git diff 80d5b5259..HEAD`), 1 агент; виправити знахідки, `pnpm test:changed`.
- [ ] `docs/architecture/ui-layers.md` — абзац «Списки юнітів і заклинань» доповнити: `GroupHeader`/`useGroupOpen`, сторінка закляття (`components/spells/page`, `flow-model`, маршрути `[id]` / `[id]/edit`); `docs/architecture/i18n.md` — вкладений scope `/edit` (view легший, `/edit` додає `abilityEditor`); `docs/STATUS.md` — запис A (зроблено, не перевірено на stage).
- [ ] Коміт `docs: spell page (A)`. Наступна сесія — план B.
