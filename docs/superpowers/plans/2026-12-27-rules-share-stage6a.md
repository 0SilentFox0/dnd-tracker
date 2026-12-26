# Правила словами, обмін, книга правил (етап 6а) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ДМ створює механіку зі слів, переносить механіки між кампаніями; гравець читає правила столу на своїй сторінці.

**Architecture:** спільна основа — опис механіки словами на сервері та строга перевірка запису. На ній три незалежні частини: файл обміну (чистий планувальник + один маршрут), книга (серверна сторінка з готових речень), чернетка (дія асистента через `assistant_intents`). Усі записи йдуть через `updateCampaignRules`.

**Spec:** [2026-12-27-rules-share-stage6a-design.md](../specs/2026-12-27-rules-share-stage6a-design.md). Код звірено з `d03f761042`; 3б і 1в пишуться паралельно, тому перед задачею звір файл.

## Global Constraints

- **Старт після «так» власника.** Окрема папка й гілка `feat/rules-share` від `feat/rules-constructor`, коли контракти 3б (її задача 1) закомічено.
- Імпорт і ШІ лише **додають**, усе додане вимкнене. Наявне не перезаписується.
- Ключ провайдера й сирі помилки провайдера не потрапляють у відповіді, логи й тексти. Нового виклику моделі етап не додає.
- Ядро не називає систем і модулів. Міграцій, таблиць, залежностей, опитувань немає.
- Компоненти не імпортують `@/lib/api/*`. Тексти uk і en одним комітом. Коментарі мінімальні, англійською.
- Виконавець запускає лише свої 1–3 тестові файли й eslint на змінених. `tsc`, ratchets, повний прогін і браузер — координатор, по одному. Коміт лише своїх шляхів, без push.

## Review Focus

1. **Прихована шкала** витекла гравцеві: правила, рядок кампанії, бій, підготовлений бій, книга (задача 4).
2. **Id кампанії** у файлі: `unitId`, `spellIds`, шлях іконки, назва файлу (задачі 1, 2).
3. **Мовчки викинуте поле** змінило зміст механіки (задачі 0, 1, 6).
4. **Перейменування шкали** зачепило не ту змінну: `scale_fear` і `scale_fear_2`, `_chance`, стовпець класу `{ scale }` (задача 1).
5. **Глибокий JSON** валить рекурсивний обхід до перевірки (задача 1).
6. Підтвердження застаріло: правила змінилися після чернетки → нічого не записано (задача 6).
7. Паралельна зміна стану (`conditions.custom` не входить у `_base`) під час імпорту (задача 2).

## Карта файлів

| Файл | Роль | Смуга |
|---|---|---|
| `lib/utils/rules/share/{pack,check,limits}.ts`, `types/rules-share.ts` | формат, перевірка запису, межі | контракти |
| `lib/server/campaigns/rule-text/{describe,index}.ts` | речення механіки, шкали, стану | контракти |
| `lib/utils/rules/share/{export,plan,refs,rename-scale}.ts` | збірка файлу, план імпорту | А |
| `lib/server/campaigns/rules-share/{export,import}.ts`, `app/api/campaigns/[id]/rules/pack/route.ts` | назви з БД, запис | А |
| `lib/api/rules-share.ts`, `lib/hooks/rules-share/*`, `components/rules/share/*` | вікна | А |
| `lib/utils/rules/player-hidden.ts` | фільтр гравця | Б |
| `lib/utils/rules/builder/setting-rows.ts` | рядки «основні числа» з `useEffectRows` | Б |
| `lib/server/campaigns/rule-book/{build,index}.ts`, `sections/*.ts`, `components/rule-book/*`, `app/(app)/campaigns/[id]/rules/{layout,loading,page}.tsx` | книга | Б |
| `lib/server/assistant/actions/mechanic-draft.ts`, `reads/mechanic-guide.ts`, `lib/ai/tools/mechanic.ts` | чернетка | В |
| `components/ai/proposals/MechanicProposal.tsx` | речення на картці | В |

## Смуги

| Черга | Паралельно | Модель |
|---|---|---|
| 1 | 0 (контракти) | Sonnet |
| 2 | 1 (А) · 4 (Б) · 6 (В) | Sonnet ×3 |
| 3 | 2, потім 3 (А) · 5 (Б) · 7 (В) | Sonnet ×3 |
| 4 | 8 (збірка) | Sonnet, рев'ю Opus |

А, Б і В спільних файлів не мають. `messages/*`, `route-scopes.ts`, `api-errors.ts`, `coverage.ts`, `CustomMechanicsSection.tsx` міняють лише контракти й збірка.

## Спільне з 3б і 1в

| Файл | 3б | 1в | 6а | Хто перший |
|---|---|---|---|---|
| `lib/server/assistant/actions/content/operations.ts` | задача 1: `magicLayers` поза ШІ | — | не міняє | — |
| `lib/server/assistant/action-definitions.ts` | — | — | задача 6, один рядок | 6а |
| `lib/ai/context/prompt.ts` | задача 9, рядок про магію | — | не міняє; 6а править `context/blocks.ts` | — |
| `abilities/schema/*`, `registry/effects/*` | задачі 1, 7: `changeMana` | задача 2: `opportunity`, `freeStrike` | лише читає | 3б, 1в |
| `rules/mechanics/ready/*`, `mechanic-conflicts.ts`, `mechanic-templates.ts` | — | задача 3 | лише читає | 1в |
| `rules/mechanics/custom-mechanics.ts` | — | — | задача 0: `inBook` | 6а |
| `rules/{section-shapes,core-sections}.ts` | задача 1 | задача 4 | не міняє | 3б |
| `components/rules/editors.ts` | задача 9 | — | не міняє | — |
| `rules-history/*`, `templates/sync/*` | задача 10 | задача 4 | лише викликає | 3б |
| `messages/*/abilityRegistry.json`, `abilityEditor.json` | задача 1 | задача 2 | не міняє | — |
| `messages/*/rules.json` | задача 1 | задача 3 | задача 0: два ключі `inBook` | 3б, 1в, потім 6а |
| `messages/*/errors.json`, `lib/constants/api-errors.ts` | задача 1 | — | задача 0 | 3б |
| `whats-new.ts`, довідка, `STATUS.md`, ratchets | 12 | 4 | 8 | хто зливається другим, той зводить; ratchets перегенерувати |
| `rule-book/sections/magic.ts` | файл і рядок у списку | — | задача 5 дає місце | хто зливається другим |

Нові тригери й ефекти 1в і 3б обмін, книга й довідка беруть із реєстрів самі. Після злиття прогнати тести задач 0, 1, 6 ще раз.


### Task 0: Контракти (один виконавець, до розгалуження)
**Files:** Create файли контрактів із карти, `messages/{uk,en}/{ruleBook,rulesShare}.json`; Modify `custom-mechanics.ts`, `MechanicEditor.tsx`, `api-errors.ts`, `lib/i18n/scopes/route-scopes.ts`, `lib/i18n/test/route-budgets.ts`, `messages/{uk,en}/{rules,errors,ai,assistant}.json`

```ts
// CustomMechanicSchema += inBook: z.literal(false).optional()   // absent = shown in the book

export const PACK_LIMITS = { bytes: 256 * 1024, entryBytes: 32 * 1024, depth: 40 };
export const RulesPackSchema;                                    // strictObject; lists of z.unknown() with max = section limits
export type PackKind = 'mechanic' | 'scale' | 'condition';
export type EntryProblem =
    | { code: 'invalid'; issues: { path: string; message: string }[] }
    | { code: 'newer' | 'tooBig' | 'limit' | 'foreignId' }
    | { code: 'effectOutside' | 'conditionOutside' | 'refMissing' | 'refTwice'; names: string[] };
export type EntryWarning =
    | { code: 'unknownFields' | 'unknownVariables'; names: string[] }
    | { code: 'iconDropped' | 'renamed' };

/** Iterative: runs before anything recursive touches the value */
export function tooDeep(value: unknown, max: number): boolean;
export function readEntry(kind: PackKind, raw: unknown):
    { ok: true; value: CustomMechanic | Scale | CustomCondition; unknown: string[] } | { ok: false; problem: EntryProblem };
/** Paths present in the input and absent from the parsed value */
export function droppedPaths(input: unknown, parsed: unknown): string[];
/** Problems against a campaign: effects, conditions, variables */
export function compositionProblems(m: CustomMechanic, rules: Ruleset): { problems: EntryProblem[]; warnings: EntryWarning[] };

export interface RuleText { title: string; lines: string[]; note?: string }
export function describeMechanic(t: Translator, m: CustomMechanic, rules: Ruleset): RuleText;
export function describeScale(t: Translator, s: Scale, rules: Ruleset): RuleText;
export function describeCondition(t: Translator, c: CustomCondition, rules: Ruleset): RuleText;
```
- `readEntry` спершу проганяє `upgradeLegacyScales`, потім схему; `droppedPaths` порівнює вже оновлене. Значення, яке схема лише нормалізувала (обрізаний пробіл, `''` → `null`), викинутим не вважати: порівнюються ключі, не значення.
- `newer` = невідомий `kind`, `event`, `flag` чи `type`; решта помилок схеми = `invalid`.
- `describe*` складають `summarizeAbility` → `flowSegments` → `nameScales` → `linesText`, як `reads/reference.ts`. Назву незаповненої готової механіки перекладають. Пороги: «від 5: …».
- `lib/utils` не імпортує `lib/server` (ratchet). Тому чисті `CONTENT_ID_RE`, `remapIds`, `collectKeysAndStrings`, `conditionKeysOf`, `isForeignCondition` перенести в `lib/utils/content/` і оновити імпорти; поведінка та сама.
- `inBook` не змінює поведінку бою; перемикач «Не показувати в книзі» у `MechanicEditor` одразу.
- Маршрут `[id]/rules`: пакет лише `ruleBook`.
- [ ] Тести: 100 000 вкладених масивів → `tooDeep` без переповнення стека; `perRonud` у лімітах і зайве поле у вкладеному ефекті `check.success[0]` → шлях у `unknown`; кожна готова механіка й шкала дає порожній `unknown`; ключ `__proto__` не міняє прототип; невідомий ефект → `newer`; `wis_mod` поза d20 → `unknownVariables`; опис uk і en для кожної готової механіки, стартової шкали й трьох шаблонів, без сирих ключів і id шкал; правила без `inBook` побайтно ті самі.
- [ ] Commit `feat(rules): contracts of the rules exchange and the rule book`

### Task 1: Файл і план імпорту — смуга А
**Files:** Create `lib/utils/rules/share/{export,plan,refs,rename-scale}.ts`

```ts
export interface PackPick { mechanics: string[]; scales: string[] }               // ids
export function buildPack(rules: Ruleset, pick: PackPick, names: ReadonlyMap<string, { kind: 'units' | 'spells'; name: string }>, label: (x: LogLine) => string):
    { pack: RulesPack; skipped: { name: string; problem: EntryProblem }[]; hidden: string[]; iconsDropped: string[] };

export type EntryChoice = 'take' | 'skip' | 'existing' | 'separate';
export interface PlanEntry { key: string; kind: PackKind; name: string; allowed: EntryChoice[]; choice: EntryChoice;
    same: boolean; needs: string[]; problems: EntryProblem[]; warnings: EntryWarning[] }   // key = `${kind}:${index}`
export interface ImportPlan { entries: PlanEntry[]; room: Record<PackKind, number>; foreignSystem: boolean;
    patch: RulesetPatch | null }                                                             // null = nothing chosen
export function planImport(pack: RulesPack, rules: Ruleset, refs: ReadonlyMap<string, string[]>, choices: Record<string, EntryChoice>): ImportPlan;

export function renameScale<T>(node: T, from: string, to: string): T;
```
- `renameScale`: поле `scale` лише у вузлі, що має ще якісь ключі (самотній `{ scale }` = стовпець класу), і змінні `scale_<from>` та `scale_<from>_chance` цілим словом у `formula` та `scaling`. Усі перейменування одного файлу одним проходом: `a→b`, `b→c` не повинні зчепитися.
- Стани перейменовує `remapIds`: ключ `custom:slug` завжди цілий рядок.
- Залежності: вибір механіки тягне її шкали й стани; шкала, якої немає ні у файлі, ні в кампанії, дає `refMissing`. `existing` для готової шкали = та, що має той самий `ready`.
- «Таке саме» порівнює `stableStringify` без `id`, `ability.id`, `enabled`, `inBook`.
- Порядок: шкали → стани → механіки. Id: `freeScaleId`, `withFreshId`; назва з номером до 60 (шкала 40) символів. Усе `enabled: false`. `ready` додає свій запис у `seeded`.
- Іконка лишається, якщо `ui:`, `isBundledStaticAsset` або `isSharedAssetUrl`; те саме і при експорті, і при імпорті.
- Експорт: id із `names` → `ref:N`; після цього `collectKeysAndStrings` ∩ `CONTENT_ID_RE` не порожнє → запис у `skipped` з `foreignId`.
- [ ] Тести експорту: призов істоти, `cleanse.spellIds`, іконка зі сховища кампанії, невідомий id; id кампанії й її назви в JSON файлу немає; прихована шкала в `hidden`; механіка тягне шкалу й стан.
- [ ] Тести плану: кожен рядок таблиці «Ситуація» специфікації; туди й назад між двома `homm` і з `homm` у `grim-d100`; два імпорти поспіль додають 0; файл чужої системи; один зіпсований запис із трьох.
- [ ] Тести `renameScale`: `fear` поруч із `fear_2` і `fear_chance`; формула з двома шкалами; поріг, що міняє іншу шкалу; `check.scale`, `checkResolved.scale`; самотній `{ scale: 'fear' }` не зачеплено; ланцюг перейменувань.
- [ ] Випадкові: 300 механік із зерном, експорт → імпорт → `CustomMechanicSchema` проходить і `droppedPaths` порожній.
- [ ] Commit `feat(rules): a pack of mechanics and scales, planned before it is added`

### Task 2: Маршрут — смуга А, після 1
**Files:** Create `lib/server/campaigns/rules-share/{export,import}.ts`, `app/api/campaigns/[id]/rules/pack/route.ts`, `app/api/__tests__/rules-pack-api.test.ts`

```ts
// GET  /rules/pack?mechanics=a,b&scales=c → { pack, skipped, hidden, iconsDropped }; no params = everything
// POST /rules/pack { pack, choices, basis?: string } → { plan, basis, texts: Record<key, string[]> }        without basis
//                                                    → { added: { mechanics, scales, conditions } }          with basis
export function exportRulesPack(actor: Actor, pick: PackPick | null): Promise<RulesPackExport>;
export function importRulesPack(actor: Actor, body: PackImportBody, locale: Locale): Promise<PackImportResult>;
```
- Доступ: `NEED.readSession` і `NEED.writeAll` (лише сесія ДМ), `assertNotDemoCopy` в обох, `checkRateLimit` 20/хв, `maxBytes: PACK_LIMITS.bytes`, `PRIVATE_NO_STORE_HEADERS`.
- `basis` = `fieldFingerprint` від `customMechanics`, `scales`, `conditions.custom`, `system`. Не збігся → 409 `RULES_CHANGED`.
- Запис: зовнішній `withCampaignContentWrite`, у ньому перечитати правила, порівняти `basis`, порахувати план наново, `updateCampaignRules(actor, plan.patch, 'import')`. Так замок накриває й стани. Недоступний, але вибраний запис → 422, нічого не записано.
- Назви істот і заклять: по одному `findMany({ id | name, campaignId })` на вид, `select` id і назви, лише коли у файлі є `refs`. Збіг через `nameKey` з `lib/utils/content/import/mapping.ts`.
- Проблеми й попередження повертаються кодами, перекладає екран; `texts` — речення з `describe*`.
- [ ] Тести: гравець 403; токен 403; демо 403; 257 КБ → 413; не той `format`, `v: 2`; dry run не пише й не створює версії; запис → версія `import`, решта правил побайтно ті самі; застарілий `basis` → 409; паралельно доданий стан з тим самим ключем не затерто; чужий модуль → 422 без запису; істота за назвою: 0, 1, 2 збіги; повернення версії прибирає додане.
- [ ] Commit `feat(rules): the DM moves mechanics between campaigns`

### Task 3: Вікна обміну — смуга А, після 2
**Files:** Create `lib/api/rules-share.ts`, `lib/hooks/rules-share/{index,keys,useRulesExport,useRulesImport}.ts`, `components/rules/share/{ShareMenu,ExportDialog,ImportDialog,PlanList,PlanRow}.tsx`

```ts
export function useRulesImport(campaignId: string): {
    source: { file(f: File): void; campaign(id: string): void; reset(): void; error: string | null };
    plan: { entries: PlanEntry[]; texts: Record<string, string[]>; choose(key: string, c: EntryChoice): void; isLoading: boolean } | null;
    apply: { run(): Promise<boolean>; canRun: boolean; isPending: boolean };
};
```
- Меню «Обмін»: «Зберегти у файл», «З файлу», «З моєї кампанії». Кожен пункт має іконку; кнопка-іконка має підказку.
- Вибір змінює план лише запитом після паузи 300 мс; старі відповіді відкидаються.
- Рядок: назва, речення, вибір, причина або попередження. Недоступний рядок без перемикача, причина видима одразу. Попередження «Запис вимкнений, увімкніть у списку» одне на вікно.
- 409 → план оновлюється сам, над списком «Правила щойно змінилися, перевірте ще раз».
- Файл: `downloadText('rules-<slug>.json')`, slug з назви механіки, а для кількох — `mechanics`. Експорт із прихованою шкалою показує рядок-застереження.
- Незбережена чернетка правил: пункти імпорту вимкнені, поруч причина. Після запису — `setQueryData`/інвалідація `campaignKeys.rules` і списку версій.
- [ ] Тести: завеликий файл і не-JSON без запиту; три записи з різним станом; «Окрема / Наявна»; 409; недоступний рядок; незбережені зміни; 390 px картки без таблиці; en.
- [ ] Commit `feat(ui): export and import of the table's mechanics`

### Task 4: Що їде гравцеві — смуга Б
**Files:** Modify `lib/utils/rules/player-hidden.ts`; Test `lib/utils/rules/__tests__/player-hidden.test.ts`, доповнити тести `viewer-campaign`, `battle-response`, `rules-tables-visibility`
- Обидві функції (`Rules` і `Stored`): у шкали з `visibleTo: 'dm'` прибрати `description`, `thresholds: []`, `recovery: []`; id, назва, колір, межі, `visibleTo` лишаються.
- З `customMechanics.list` прибрати механіки з `inBook: false` і ті, що згадують приховану шкалу. Згадки збирає той самий обхід, що й `scaleConflicts`: винести `scaleIdsOf(node)` з `scales/conflicts.ts`.
- `Stored`: список спершу читати через `salvageScales`/`salvageMechanics` після `upgradeLegacyScales`; нечитабельний розділ прибрати. Запис, який не вдалося прочитати, гравцеві не їде.
- Прибрана готова механіка додає свій id у `seeded`, інакше `parseRules` на боці гравця посіє її знову.
- Правила без прихованих шкал і без `inBook` повертаються **тим самим** змістом.
- [ ] Тести: `all` / `allies` / `dm` × маршрут правил, рядок кампанії, бій, підготовлений бій, аркуш; ДМ бачить усе; бій із прихованою шкалою в гравця відкривається, рядки підписані; повторний `parseRules` не повертає прибране; у JSON гравця немає рядка опису й назви порога.
- [ ] Commit `fix(rules): a hidden scale keeps its thresholds from the players' browsers`

### Task 5: Книга — смуга Б, після 4
**Files:** Create `rule-book/{build,index}.ts`, `rule-book/sections/{system,mechanics,scales,conditions,settings}.ts`, `setting-rows.ts`, `components/rule-book/{RuleBook,BookSection}.tsx`, сторінка; Modify `EffectsPanel.tsx`, `lib/constants/campaign/dashboard.ts`, `lib/utils/campaigns/rail-model.ts`, `RulesDashboard.tsx`

```ts
export interface BookSectionView { id: string; title: string; entries: RuleText[]; collapsed?: boolean }
export type BookSection = (ctx: { t: Translator; rules: Ruleset; secretive: readonly string[] }) => BookSectionView | null;
export const BOOK_SECTIONS: readonly BookSection[];              // 3б adds its own line
export function buildRuleBook(stored: unknown, locale: Locale): Promise<BookSectionView[]>;
```
- `buildRuleBook` будує текст із **уже відфільтрованих** правил. З повних бере одне: `secretive` — назви ввімкнених механік, що чіпають приховану шкалу й не мають `inBook: false`; вони дають лише назву й «Подробиці знає ДМ».
- `settingRows(rules, sections, t)` — чиста частина `useEffectRows`; панель ДМ її викликає, вигляд панелі не міняється.
- Сторінка: `requireCampaignMember`, `CampaignGameShell`, без клієнтських запитів; згортання через `<details>`; зміст із якорями від п'яти розділів. Правила з невідомою системою — наявний стан помилки `SystemGate`.
- Меню гравця: ключ `rule-book` наприкінці `PLAYER_EXTRA_ORDER`. ДМ: кнопка «Очима гравця» на `RulesDashboard`; у його меню пункту немає.
- [ ] Тести: кампанія без власних правил; усе вимкнено; прихована шкала й механіка на ній; `inBook: false`; ДМ і гравець отримують однаковий результат; у DTO немає id і назв таємного; Warhammer без розділу `tables`; кожна система з реєстру будується uk і en без сирих ключів; назва й опис із `<script>` та довгим словом; чужий користувач не проходить.
- [ ] Commit `feat(rules): the rule book of the table for players`

### Task 6: Дія, довідка, тули — смуга В
**Files:** Create `actions/mechanic-draft.ts`, `reads/mechanic-guide.ts`, `lib/ai/tools/mechanic.ts`; Modify `action-definitions.ts`, `reads/index.ts`, `lib/ai/tools/index.ts`, `lib/ai/context/blocks.ts`

```ts
export const proposeMechanicSchema = z.strictObject({
    summary: z.string().trim().min(1).max(200),
    mechanic: z.strictObject({ name: z.string().trim().min(1).max(60), appliesTo: z.enum(['all', 'heroes', 'units']),
        ability: z.record(z.string(), z.unknown()) }),
    scale: z.record(z.string(), z.unknown()).optional(),
});
export const MECHANIC_DRAFT_ACTION: AssistantWriteAction;        // 'rules.propose-mechanic', NEED.write, 'campaign-settings'
export const MECHANIC_GUIDE_ACTION: AssistantReadAction;         // 'rules.mechanic-guide', NEED.read('dm')
```
- `ability.id` і `ability.name` ставить сервер, `enabled: false` теж; модель їх не передає.
- `prepare`: `tooDeep`, `readEntry`, будь-який `unknown` → 422 зі шляхами; `compositionProblems`: проблема й невідома змінна → 422; ліміт 30/8 → 422; шкала, якої немає ні в кампанії, ні в пропозиції → 422; id істоти чи закляття має належати кампанії. Помилок до 20, кожна до 200 символів.
- Зміни: одна з шляхом `$mechanic`, `after` = рядки `describe*` + частота `previewOdds`; `warnings` = нові суперечності (`mechanicConflicts`, `scaleConflicts` після мінус до; перевіряти так, ніби механіка ввімкнена).
- `preconditions` = відбиток `customMechanics`, `scales`, `system`. `execute` рахує механіку наново і кличе `updateCampaignRules` усередині `withContentEffects`, як `rules.update`.
- Довідка до 12 000 символів: списки з реєстрів для композиції кампанії, заборони з `mechanic-fields.ts` (експортувати списки, не повторювати), змінні, шкали (id, назва, межі), приклади = `READY_MECHANICS`.
- `MODE_RULES.scenario`: «Для нового правила столу: `mechanic_guide`, потім `propose_mechanic`. Не описуй JSON у чаті».
- [ ] Тести: «втома» зі шкалою; механіка без шкали; описка в полі; заборонене поле; чужий ефект; чужий `unitId`; 31-ша механіка; режим `auto` усе одно чекає людину; токен без `content:write` тула не бачить; підтверджено → вимкнена, версія `assistant`; правила змінено → `stale`, нічого не записано; повтор підтвердження не додає вдруге; довідка вміщується для кожної бази; кожен приклад довідки проходить `prepare`; розмір схем обох тулів під `schemaToolChars`.
- [ ] Commit `feat(ai): the assistant drafts a mechanic for the DM to confirm`

### Task 7: Картка й вхід — смуга В, після 6
**Files:** Create `components/ai/proposals/MechanicProposal.tsx`; Modify `AssistantIntentCard.tsx`, `AssistantWorkspace.tsx`, `AiPanel.tsx`, `AiThreadChat.tsx`, `AiComposer.tsx`, `app/(app)/campaigns/[id]/dm/assistant/page.tsx`
- Зміна зі шляхом `$mechanic` малюється списком речень, а не JSON; решта карток без змін. Після підтвердження — посилання «Відкрити в механіках», `dm/rules/mechanics?section=customMechanics`.
- `?ask=mechanic` лише заповнює поле готовим початком («Нова механіка: »). Інші значення ігноруються, текст із адреси в поле не потрапляє, нічого не надсилається.
- Швидкий запит `mechanic` у `QUICK_PROMPTS`, лише режим `scenario`.
- [ ] Тести: картка механіки зі шкалою й попередженням; `after` не того вигляду → звичайний JSON; `ask` заповнює, не надсилає; чуже значення `ask`; довгі рядки на 390 px; en.
- [ ] Commit `feat(ui): a drafted mechanic reads as sentences`

### Task 8: Збірка (один виконавець)
- [ ] `CustomMechanicsSection.tsx`: `ShareMenu` і «Описати словами» над списком. Без плану `aiAssistant`, у демо й шаблоні кнопки ШІ немає; «Обміну» немає в демо.
- [ ] `coverage.ts` асистента: маршрут `rules/pack` «лише інтерфейс ДМ»; дві нові дії.
- [ ] Якщо 3б уже злито: `rule-book/sections/magic.ts` (оплата, ціни, кидок, відновлення; прихована шкала без назви) і тести; інакше записати це в `STATUS.md` як задачу 3б. Прогнати тести задач 0, 1, 6 на нових ефектах 1в і 3б.
- [ ] `whats-new.ts` + `whatsNew.json`: ДМ (обмін, словами) і гравець (книга); статті довідки `dm-rules-share`, `player-rule-book`; uk і en.
- [ ] Документи: `ai.md` (дії й тули; прибрати «до етапу 6» щодо механік: `rules.update` їх і далі не має), `rule-systems.md` (файл, книга, що їде гравцеві), `STATUS.md`, дорожня карта.
- [ ] Координатор: `tsc`, `pnpm cycles`, ratchets без росту, бюджети маршрутів, повний прогін один раз, `/simplify`, одне рев'ю Opus.
- [ ] **Наживо**, дві нові кампанії, збірка `next start`, ДМ і гравець, uk і en, 390 і 1440 px:
  1. «Хочу втому, що росте після бою» → довідка, чернетка, картка, підтвердження, превью, увімкнення; те саме з відмовою. Потрібен ключ ДМ; на тій моделі, яку має власник, записати кількість кроків і спроб;
  2. експорт «втоми» → друга кампанія файлом, потім прямо з кампанії; другий раз «Вже є»;
  3. файл із `homm` у Warhammer; зіпсований файл; правила змінено між планом і «Додати»;
  4. книга гравця до й після ввімкнення; прихована шкала: сторінка, відповідь `/rules`, відповідь бою;
  5. історія: версії «імпорт» і «асистент», відкат обох.
