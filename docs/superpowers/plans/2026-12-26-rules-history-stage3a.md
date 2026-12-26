# Історія правил кампанії (частина 3а) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** кожна зміна правил кампанії зберігається версією; ДМ читає зміни людською мовою й повертає будь-яку версію.

**Architecture:** таблиця `campaign_rules_versions` із повним сирим JSON. `writeCampaignRules` в одній транзакції пише `campaigns.rules` і версію. `planRestore` рахує і превью, і повернення. Порівняння робить сервер, клієнт отримує готові рядки.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Prisma 6, Zod, Vitest, TanStack Query, next-intl.

**Spec:** [2026-12-26-rules-history-stage3a-design.md](../specs/2026-12-26-rules-history-stage3a-design.md). Номери рядків взято з `008dbf635`: перед задачею звір файл.

## Global Constraints
- Міграція expand-only, `ENABLE ROW LEVEL SECURITY` у тому ж файлі. На prod її застосовує лише збірка з `main`.
- Ядро не називає систем і модулів. Порівняння працює за схемою розділів, а не за їхніми назвами. Наявне звертання `rules.ts` до `conditions.custom` не поширюємо далі `planRestore`.
- Компоненти не імпортують `@/lib/api/*`; логіка в `lib/utils` і `lib/hooks`.
- Клієнт бере з `lib/utils/rules-history` лише типи: реєстр розділів тягне всі системи в чанк (`lib/hooks/rules-form/useRulesForm.ts:28`).
- Тексти в обох мовах в одному коміті. Коментарі мінімальні, англійською.
- Конфлікти правил лише попереджають. Заборони про іншу систему за наявності героїв чи істот, про склад модулів під час бою і про 50 власних станів уже діють у формі й лишаються.
- Агент запускає лише свої тести; `tsc`, ratchets, повний прогін і браузер робить координатор. Без push.

## Стик з етапом 1а
Робота йде у власній гілці потоку Б `feat/rules-magic` і власній папці, від `feat/rules-constructor`. Задачі 1–3 чужих файлів не чіпають і можуть іти поруч зі смугами 1а.

| Файл | Власник у 1а | Що робить 3а | Порядок |
|---|---|---|---|
| `lib/utils/rules/*` | А3 | нічого; новий код у `lib/utils/rules-history/` | без черги |
| `lib/server/campaigns/rules/rules.ts` | А3 править `updateCampaignRules` | заміна одного `update`, третій параметр, `export` для `systemBoundContent` | **задача 4 після коміту А3** і вливання `feat/rules-constructor` |
| `lib/hooks/campaigns/{index,keys}.ts`, `components/rules/builder/RulesDashboard.tsx` | А4 володіє теками | по 1–8 рядків | **задача 6 після коміту А4** |
| `messages/{uk,en}/rulesBuilder.json` | коміт контрактів, координатор | новий блок верхнього рівня `history` | задача 6, після вливання |
| `messages/{uk,en}/errors.json`, `lib/constants/api-errors.ts`, `lib/__tests__/route-guards.json` | А2 і координатор | нові рядки | задача 5; конфлікт лише сусідніх рядків, розводить координатор |

## Review Focus
1. **Запис повз `writeCampaignRules`:** оновлення з шаблону не лишає версії, або версія є, а правила не змінилися (задачі 2, 4).
2. **Склеювання з'їло чужу зміну:** правки ШІ, іншого ДМ або зміна модулів зникли в сусідній версії (задача 2).
3. **Стара версія з недійсним набором модулів** мовчки повертає типовий набір (задача 3).
4. **Повернення через `mergeRules`:** лишаються стани, яких не було (задача 3).
5. **Правила змінили між превью й натисканням:** має бути 409 (задача 5).
6. **Приховані таблиці потрапили гравцеві або токену** (задача 5).

### Task 1: Таблиця й порівняння
**Files:**
- Create: міграція, `lib/constants/rules-history.ts`, `types/rules-history.ts`, `lib/utils/rules-history/diff.ts`
- Modify: `prisma/schema/core.prisma` (модель, зв'язки в `Campaign` і `User`)
- Test: `lib/utils/rules-history/__tests__/diff.test.ts`

**Interfaces — Produces:**
```ts
// lib/constants/rules-history.ts
export const RULES_HISTORY = {
    maxVersions: 30, maxBytes: 3 * 1024 * 1024, keepAlways: 2, mergeWindowMs: 5 * MINUTE_MS,
} as const;
export const RULES_VERSION_SOURCES = ['initial', 'external', 'dm', 'assistant',
    'api', 'template', 'import', 'rollback'] as const;
export type RulesVersionSource = (typeof RULES_VERSION_SOURCES)[number];

// types/rules-history.ts
export type RuleChange = { section: string; item: string } & (
    | { kind: 'toggle'; before: boolean; after: boolean }
    | { kind: 'number'; before: number; after: number }
    | { kind: 'list'; added: string[]; removed: string[]; edited: string[] }
    | { kind: 'other' });

// lib/utils/rules-history/diff.ts
export function diffRules(before: Ruleset, after: Ruleset): RuleChange[];
export const changedPaths = (changes: readonly RuleChange[]): string[];   // 'criticals.critOn'
```
**Рішення:**
- SQL таблиці взято зі специфікації, п. 1. Зовнішні ключі: кампанія `CASCADE`, автор `SET NULL`; індекс на `authorId`, бо інакше видалення акаунта читає всю таблицю.
- Порівнюються розділи, активні в складі «до» **або** «після» (`sectionsOfComposition`), пункт за пунктом через `jsonEqual`.
- Зміна складу: рядок `{ section: 'system', item: 'modules', kind: 'list' }`, назви = id модулів, підпис дає клієнт (`gameTerms.module.<id>.name`). Зміна ключа: `{ section: 'system', item: 'key', kind: 'other' }`.
- `list` лише тоді, коли обидва боки — масиви записів із рядковими `name` і `key` або `id`; відсутнє значення = `[]`. Порівняння за `key`/`id`, у відповідь ідуть назви. Інакше `other`.
- Число або так/ні, де одного боку немає, → `other`.
- [ ] **Step 1: Падаючі тести:** так/ні; число; стан додано, прибрано, перейменовано (`edited`); порожній список проти відсутнього → без змін; вибір → `other`; розділ вимкненого модуля → нічого; модуль увімкнено → рядок `system.modules` і його розділи; той самий набір з іншим порядком ключів → `[]`.
- [ ] **Step 2:** запустити → FAIL, потім міграція (`pnpm exec prisma migrate dev --name campaign_rules_versions` на локальній БД, перевірити, що інших змін у SQL немає), модель, реалізація.
- [ ] **Step 3:** тест + `pnpm test:run prisma/__tests__/migrations-rls.test.ts` → PASS; `git commit -m "feat(rules): table and readable diff for the history of campaign rules"`

### Task 2: Єдина точка запису
**Files:**
- Create: `lib/utils/rules-history/{retention,merge-window}.ts`, `lib/server/campaigns/rules-history/write.ts`
- Test: `lib/utils/rules-history/__tests__/{retention,merge-window}.test.ts`, `lib/server/campaigns/__tests__/rules-history-write.integration.test.ts`

**Interfaces — Produces:**
```ts
export function staleVersions(rows: readonly { number: number; size: number }[]): number[]; // rows від найновішої
export function canMergeVersion(
    last: { source: string; authorId: string | null; createdAt: Date; changed: readonly string[] },
    next: { source: RulesVersionSource; authorId: string | null; changed: readonly string[] }, now: Date): boolean;

export interface RulesWrite {
    campaignId: string;
    before: unknown;                 // сирий campaigns.rules, прочитаний під замком
    after: Prisma.InputJsonObject;
    authorId: string | null;
    source: RulesVersionSource;
    restoredFrom?: number;
}
export function writeCampaignRules(
    tx: Pick<Prisma.TransactionClient, 'campaign' | 'campaignRulesVersion'>,
    write: RulesWrite, now?: Date): Promise<void>;
```
**Рішення.** Порядок у `writeCampaignRules`; той, хто викликає, вже тримає замок кампанії:
1. `hashJson(before) === hashJson(after)` → вихід без запису.
2. `campaign.update({ rules: after })`.
3. Прочитати останню версію **без** `rules`.
4. Версій немає → вставити `before` як `initial`. Хеш останньої ≠ хеш `before` → вставити `before` як `external`. В обох `authorId: null`.
5. Нічого не вставляли на кроці 4 і `canMergeVersion` → оновити останню: `rules`, хеш, розмір, `changed` = об'єднання старого й нового. Інакше вставити наступний номер.
6. Прочитати `number, size` усіх, видалити `staleVersions`.

- `canMergeVersion`: обидва джерела `dm`, автор той самий і не `null`, `now - createdAt < mergeWindowMs`, жоден `changed` не має шляху, що починається з `system.`.
- `staleVersions`: перші `keepAlways` лишаються завжди; далі зайве все, що після `maxVersions` або після того, як сума `size` перевищила `maxBytes`.
- `size` = `Buffer.byteLength(JSON.stringify(rules))`.
- `changed` рахується через `safeParseRules`; якщо один бік не читається → `[]`, запис не падає.
- [ ] **Step 1: Падаючі тести**
  - чисті: 31 версія → зайва найстаріша; 4 по 1 МБ → зайва четверта; дві по 5 МБ → жодної; межа вікна рівно 5 хв → не склеюється; інший автор, `assistant`, `system.modules` з будь-якого боку → не склеюється;
  - на базі: перша зміна → `initial` + `dm`, номери 1 і 2; друга за хвилину → ті самі дві, `changed` об'єднано, `createdAt` не змінився; без змін → нічого; правила змінено напряму → `external` і нова; помилка після виклику в тій самій транзакції → ні правил, ні версії; дві паралельні транзакції із замком → номери підряд, жодна не загублена; видалення кампанії прибирає версії; видалення автора лишає рядок з `authorId = null`.
- [ ] **Step 2:** запустити → FAIL, потім реалізувати.
- [ ] **Step 3:** тести → PASS; `git commit -m "feat(rules): one writer saves the rules and their version together"`

### Task 3: План повернення
**Files:**
- Create: `lib/utils/rules-history/restore-plan.ts`
- Test: `lib/utils/rules-history/__tests__/restore-plan.test.ts`, `__tests__/fixtures/stored-versions.json`

**Interfaces — Produces:**
```ts
export type RestoreWarning =
    | { code: 'conditionsKept'; names: string[] }
    | { code: 'modulesKept' }                       // склад старої версії вже недійсний
    | { code: 'heroesRecalculated'; modules: string[] };
export type RestoreBlock = 'unreadable' | 'systemLocked' | 'modulesInBattle' | 'conditionsLimit';
export interface RestorePlan {
    next: Record<string, unknown> | null;           // null лише для 'unreadable'
    changes: RuleChange[];
    warnings: RestoreWarning[];
    blocked: RestoreBlock | null;
}
export function vanishingConditions(current: unknown, target: unknown): { key: string; name: string }[];
export function planRestore(input: {
    current: unknown; target: unknown;              // сирий JSON
    usedConditions: ReadonlySet<string>;
    facts: { systemLocked: boolean; hasCharacters: boolean; inBattle: boolean };
}): RestorePlan;
```
**Рішення:**
- `next` = сирий `target`, а не розібраний. Міняються лише: `system` (коли склад недійсний) і `conditions.custom` (дописані стани, що використовуються).
- Склад перевіряють `systemIssues` і `missingFixed`. Недійсний за тієї самої системи → `system` з `current` і `modulesKept`; за іншої → `unreadable`. `safeParseRules` не прочитав → `unreadable`.
- `systemLocked` блокує лише зміну ключа; `inBattle` — лише коли `moduleChange(...).changed`; `heroesRecalculated` — `setup` непорожній і є герої.
- Разом зі збереженими станами вийшло понад 50 (`section-shapes.ts:61`) → `conditionsLimit`: інакше під час читання зник би весь список.
- [ ] **Step 1: Падаючі тести:** рядки таблиці п. 6 специфікації, по одному; розділ вимкненого модуля й невідоме поле в `target` доходять до `next` без змін; прибраний модуль → `modulesKept`, склад нинішній; id із `RETIRED_MODULES` попередження не дає; 50 станів + 1 використаний → `conditionsLimit`. Зразки: правила без нових розділів, пункт із недійсним значенням, голий `{ key }`.
- [ ] **Step 2:** запустити → FAIL, потім реалізувати.
- [ ] **Step 3:** тест + `pnpm cycles` → PASS; `git commit -m "feat(rules): plan of a rules rollback with its warnings"`

### Task 4: Усі, хто пише правила
**Починати після коміту А3 і вливання `feat/rules-constructor`.**
**Files:**
- Modify: `lib/server/campaigns/rules/rules.ts:47,79,161-167`, `lib/server/content/write-context.ts:8` (`origin?: 'assistant'`), `lib/server/assistant/actions/content/effects.ts:62-85`, `lib/server/templates/sync/apply.ts:130-197`, `lib/server/templates/sync/apply/write.ts:178-209`, `lib/server/templates/sync/context.ts:30` (`SyncDb` + `campaignRulesVersion`), `lib/server/compendium-import/repository.ts:332`, `lib/server/demo/seed/build.ts:45`
- Test: `lib/server/campaigns/__tests__/rules-history-sources.integration.test.ts`, `lib/__tests__/campaign-rules-writer.test.ts`; моки `db` у `rules{,-lock,-modules}.test.ts`

**Interfaces — Produces:** `updateCampaignRules(actor, patch, source?: RulesVersionSource)`; `export` для `systemBoundContent`.
**Рішення:**
- Джерело в `updateCampaignRules`: `source` → `currentContentWrite()?.origin` → `actor.via === 'token' ? 'api' : 'dm'`. MCP теж має `via: 'token'`, тому `origin` перевіряється раніше.
- `origin` ставить і знімає `withContentEffects`, так само як `onTrackFileRemoved`.
- `writeCampaign` у синхронізації отримує `authorId` (з `access?.userId ?? null`), `before` = `ctx.target.rules`, джерело `template`. Налаштування й `credits` пише окремим `update`.
- Імпорт передає `'import'`. Скидання демо видаляє версії в наявній транзакції.
- Збереження без змін більше не робить `UPDATE` правил; відповідь така сама.
- Тест-сторож шукає в `lib/`, `app/`, `systems/` виклики `campaign.update|updateMany|upsert` з ключем `rules` поза `rules-history/write.ts`. Винятки поіменно: два файли демо. Створення кампанії й `scripts/` не перевіряє.
- [ ] **Step 1: Падаючі тести:** форма → `dm`; прямий запит із токеном → `api`; підтверджена дія ШІ → `assistant`, автор ДМ; оновлення з шаблону з правилом → `template`, без правил → версії немає; імпорт → `import`; скидання демо → історія порожня; сторож ловить штучний приклад.
- [ ] **Step 2:** запустити → FAIL, потім реалізувати.
- [ ] **Step 3:** нові тести + `lib/server/campaigns/__tests__/rules*.test.ts` + `pnpm test:related lib/server/templates/sync/apply/write.ts` → PASS; `git commit -m "feat(rules): every rules change leaves a version with its source"`

### Task 5: Маршрути
**Files:**
- Create: `lib/server/campaigns/rules-history/{read,restore}.ts`, `lib/schemas/rules-history.ts`, `app/api/campaigns/[id]/rules/versions/route.ts`, `…/versions/[number]/route.ts`, `…/versions/[number]/restore/route.ts`
- Modify: `types/rules-history.ts`, `lib/constants/api-errors.ts`, `messages/{uk,en}/errors.json`, `lib/__tests__/route-guards.json`
- Test: `lib/server/campaigns/__tests__/rules-history-restore.integration.test.ts`, `app/api/__tests__/rules-history-api.test.ts`

**Interfaces — Produces:**
```ts
interface RulesVersionSummary {
    number: number; createdAt: string; updatedAt: string; source: RulesVersionSource;
    author: PublicUser | null; restoredFrom: number | null; changed: string[]; isCurrent: boolean;
}
interface RulesVersionPreview {
    number: number;
    made: RuleChange[] | null;      // проти попередньої; null, якщо її вже прибрано
    restore: Omit<RestorePlan, 'next'>;
    expected: string;               // хеш правил, які бачить ДМ
}
// GET  /rules/versions                    → RulesVersionSummary[]        NEED.readSession
// GET  /rules/versions/[number]           → RulesVersionPreview          NEED.readSession
// POST /rules/versions/[number]/restore   { expected } → CampaignRulesView   NEED.writeAll
```
**Рішення:**
- Маршрути через `runContent`, **не** через `CONTENT_OPERATIONS`: інакше вони самі стануть діями ШІ.
- `isCurrent`: хеш версії = хеш нинішніх правил, позначається лише найновіша така.
- Повернення під `withCampaignContentWrite`: прочитати правила й версію → звірити `expected` (`RULES_CHANGED`, 409) → `planRestore` із фактами, прочитаними в цій транзакції → `blocked` = наявні `SYSTEM_LOCKED`, `SYSTEM_MODULES_IN_BATTLE` (409), нові `RULES_CONDITIONS_LIMIT` (409) або `RULES_VERSION_UNREADABLE` (422) → `writeCampaignRules` із `rollback` і `restoredFrom`. Правила збігаються → поточний стан без нової версії.
- Окремого `confirm` немає: `expected` доводить, що ДМ бачив саме ці попередження.
- `findCustomConditionUsage` дорогий (`condition-usage.ts:47`): викликати лише для станів із `vanishingConditions`.
- Номер не ціле додатне або чужа кампанія → 404 `RULES_VERSION_NOT_FOUND`.
- [ ] **Step 1: Падаючі тести:** список без `rules` у запиті до БД; превью = результат повернення (ті самі `changes`); повернення на версію 1 дає нову версію, старі на місці; повернення скасовується ще одним; `expected` застарів → 409, правила ті самі; стан використовує закляття → лишився; інша система з героєм → 409; склад модулів під час бою → 409, а повернення без зміни складу під час бою проходить і `battle_scenes.rules` не змінюється; гравець і токен → 403 на всіх трьох.
- [ ] **Step 2:** запустити → FAIL, потім реалізувати.
- [ ] **Step 3:** тести + `pnpm test:run lib/__tests__/route-guards.test.ts lib/__tests__/system-install-entries.test.ts` → PASS; `git commit -m "feat(rules): read the history of rules and roll back"`

### Task 6: Екран
**Починати після коміту А4 і вливання `feat/rules-constructor`.**
**Files:**
- Create: `lib/api/rules-history.ts`, `lib/hooks/campaigns/useRulesHistory.ts`, `components/rules/history/{RulesHistoryDialog,VersionList,VersionPreview,ChangeRow}.tsx`
- Modify: `lib/hooks/campaigns/{index,keys}.ts`, `components/rules/builder/RulesDashboard.tsx:55-61`, `messages/{uk,en}/rulesBuilder.json` (блок `history`)
- Test: `components/rules/history/__tests__/RulesHistoryDialog.test.tsx`

**Interfaces — Produces:**
```ts
campaignKeys.rulesHistory(campaignId); campaignKeys.rulesVersion(campaignId, number);
export function useRulesHistory(campaignId: string, opts: { open: boolean; selected: number | null }): {
    list: { versions: RulesVersionSummary[]; isLoading: boolean; error: unknown; reload: () => void };
    preview: { data?: RulesVersionPreview; isLoading: boolean; error: unknown; reload: () => void };
    restore: { run: () => Promise<boolean>; isPending: boolean; isStale: boolean };
};
```
**Рішення:**
- Запити лише при відкритому діалозі, `staleTime: 0`: кожне відкриття показує свіжий список, хуки збереження правил не міняються.
- Після повернення порядок як у `useCampaignModules`: `preloadSystem` → `setQueryData(rules)` → `invalidateCampaignExceptRules` → `router.refresh()`.
- 409 `RULES_CHANGED` → `isStale`, оновити превью й правила, показати «Правила щойно змінили. Перевірте ще раз».
- `rules.isDirty` → кнопка «Повернути» вимкнена, поруч пояснення.
- Підписи: розділ — `labelOf`; пункт — `rules.sections.<розділ>.<пункт>`, якщо ключ є, інакше без пункту.
- Список показує до двох розділів і «ще N»; повторні розділи з `changed` зливаються.
- Абзац «Повертаються лише правила…» видно завжди, коли кнопка доступна.
- Тон стриманий, акцент лише на попередженні.
- [ ] **Step 1: Падаючі тести:** порожній стан; автор, джерело, «Поточна» без кнопки; видалений автор; рядки `toggle`, `number`, `list`, `other`; пункт без підпису не показує ключ; кожне попередження й кожна заборона має текст; незбережена чернетка вимикає кнопку; 409 показує пояснення й оновлює превью; закритий діалог не робить запитів.
- [ ] **Step 2:** запустити → FAIL, потім реалізувати.
- [ ] **Step 3:** тест + eslint на змінених файлах + `pnpm test:run lib/i18n/__tests__/scope-size.test.ts` → PASS. Якщо бюджет `[id]/dm/rules` перевищено, винести блок у лінивий namespace, а не підвищувати бюджет; `git commit -m "feat(rules): history dialog with readable changes and rollback"`

### Task 7: Документи й перевірка (координатор)
**Files:** `docs/architecture/rule-systems.md` (розділ «Історія правил»: точка запису, межі, шви для 3в, правило про `upgrade`), `.claude/rules/db-deploy.md`, `docs/STATUS.md`, `lib/onboarding/whats-new.ts`, `messages/{uk,en}/whatsNew.json`, довідка для екрана правил

- [ ] `/simplify` на диф гілки (1–2 агенти), одне рев'ю Opus за списком Review Focus.
- [ ] `tsc`, `pnpm cycles`, `pnpm test:ratchets`, інтеграційні тести 3а; повний `pnpm test:run` один раз, у кінці хвилі.
- [ ] Браузер, десктоп і 390 px, у **новій** тестовій кампанії: три зміни → історія → повернення → повернення повернення; розпочатий бій зі старими правилами, підготовлений із повернутими; гравець історії не бачить. Після перевірки кампанію видалити.
- [ ] Те саме на stage. Якщо його немає, так і написати, не «готово». Preview-збірки не мігрують БД (`.claude/rules/db-deploy.md`): без таблиці **збереження правил там впаде**, тож stage потребує міграції до перевірки.
- [ ] `git commit -m "docs(rules): history of campaign rules"`

## Порядок і обсяг
`1 → (2, 3 паралельно) → 4 → 5 → 6 → 7`. Сім задач, три-чотири запуски виконавця: 1+3, 2+4, 5, 6. Задачі 1–3 можна почати одразу, 4 чекає А3, 6 чекає А4.
