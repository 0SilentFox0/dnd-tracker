# Рейл кампанії: план реалізації

> **Для виконавця:** `superpowers:executing-plans` (одна сесія) або `superpowers:subagent-driven-development`. Кроки з чекбоксами. Робота у worktree `/Users/silentfox/Work/dnd-tracker-content-redesign`, гілка `feat/content-screens-redesign`. Нічого не мерджити й не пушити.

**Мета:** лівий рейл з групами й flyout (desktop) та нижня панель (телефон) для швидкого перемикання між сторінками кампанії; блок бібліотек зникає з дашборду; навігаційне меню шапки прибрано.

**Архітектура:** чиста модель пунктів у `lib/utils/campaigns/rail-model.ts` → серверний `campaigns/[id]/layout.tsx` збирає модель і підписи → клієнтська рамка `components/layout/CampaignRailFrame` (активний пункт з `usePathname`, ховається на full-bleed і print) → презентаційні `SideRail`/`BottomBar` у `components/hud/shell` (шар hud, без доменів, усе через пропси).

**Стек:** Next 16, React 19, TS strict, next-intl, Vitest (dom через `// @vitest-environment happy-dom`), Radix `DropdownMenu` з `components/ui` для flyout.

**Спек:** `docs/superpowers/specs/2026-12-12-campaign-rail-design.md`.

## Глобальні обмеження

- Тексти: `messages/uk` і `messages/en` одночасно; без кирилиці в коді; англійські коментарі, мінімум (глобальне правило).
- Без hex-кольорів; золото лише `border-hud-accent`/`text-hud-accent-fg`; токени `ds-*`, `ds-interactive`.
- ≤ 7 пропсів на компонент (ratchet `props-budget`), групувати в об'єкти.
- Імпорти лише вниз за `ui-layers.md`: `components/hud/**` не імпортує `common`/домени/`@/types`; `lib/utils` не імпортує `lib/server`.
- `@/` аліас; цикли `pnpm cycles`; tsc і build з `NODE_OPTIONS=--max-old-space-size=8192`.
- Тести точково (`pnpm test:run <файл>`), повний `pnpm test:run` один раз у кінці; eslint по файлах/теках.
- Коміти з трейлером `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- Гравець без активного бою/світу: пункти «Бій»/«Світ» відсутні, рейл не порожній (мінімум Огляд, Журнал).
- Шаблон кампанії: жодних ігрових розділів (сценарій, бої, показ), лише дозволені `dmSectionsFor`.
- Клас-кампанія: скіли й дерева скілів відсутні; flyout «Предмети й магія» з одним пунктом згортається в пряме посилання, порожній не рендериться.
- `/campaigns/<id>/dm/skills/<x>/edit` підсвічує «Скіли»; `/dm/system/careers` підсвічує «Карʼєри»; `/campaigns/<id>` не підсвічує нічого іншого, окрім Огляду.
- Екран бою й `/dm/print/*`: ні рейла, ні нижньої панелі, ні відступу.
- Layout кешується роутером між переходами: стан гравця («є активний бій») може бути застарілим до перезавантаження (прийнято; hero дашборду лишається джерелом).

---

## Структура файлів

- Create `lib/utils/campaigns/rail-model.ts` (+ `__tests__/rail-model.test.ts`): типи, `campaignRailGroups`, `activeRailKey`.
- Create `components/hud/shell/SideRail.tsx`, `BottomBar.tsx`, `rail-types.ts` (нейтральні типи пропсів), тести в `__tests__/`.
- Create `components/layout/CampaignRailFrame.tsx` (+ тест).
- Modify `components/layout/game-shell-route.ts` (+ тест): `isRailHiddenRoute`.
- Modify `app/(app)/campaigns/[id]/layout.tsx`: збірка моделі, підписів, обгортка в рамку.
- Modify `components/hud/shell/GameShell.tsx`, `HudShellHeader.tsx`, `components/layout/GameShellClient.tsx`, `campaign-game-shell.tsx`: прибрати навігаційне меню.
- Modify `components/campaigns/dashboard/DashboardGroups.tsx`, `app/(app)/campaigns/[id]/page.tsx`, `lib/constants/campaign-dashboard.ts` (прибрати блок бібліотек, `libraryCounts`, `DM_HOSTED_SECTION_KEYS`).
- Modify `components/hud/hud.css` (змінні `--rail-w`, `--rail-bottom-h`).
- Modify `messages/{uk,en}/common.json`, `messages/{uk,en}/whatsNew.json`, `lib/onboarding/whats-new.ts`.
- Docs: `docs/architecture/ui-layers.md`, `docs/STATUS.md`.

---

### Task 1: Модель рейла та активний пункт

**Files:** Create `lib/utils/campaigns/rail-model.ts`, `lib/utils/campaigns/__tests__/rail-model.test.ts`.

**Interfaces — Produces:**

```ts
export type RailGroupId = 'game' | 'heroes' | 'libraries';

export interface RailLeaf {
    key: string;          // i18n key: dashboard.sections.<key>.title, or 'overview' | 'journal' | 'battle' | 'world'
    href: string;         // no icon: it must cross the server→client boundary; icons come from RAIL_ICONS (Task 3)
}

export interface RailFlyout {
    key: 'character' | 'itemsMagic';
    items: RailLeaf[];    // ≥ 2; one item is collapsed to a plain leaf, zero is dropped
}

export type RailEntry = RailLeaf | RailFlyout;

export interface RailGroup {
    id: RailGroupId;
    entries: RailEntry[];
}

export const isFlyout = (e: RailEntry): e is RailFlyout => 'items' in e;

export function campaignRailGroups(input: {
    id: string;
    isDM: boolean;
    context: DashboardContext;          // from lib/constants/campaign-dashboard
    activeBattleId?: string;
    hasWorld: boolean;
    acquaintancesEnabled: boolean;
    demoCopy: boolean;
}): RailGroup[];

/** longest-href-prefix match; returns the leaf key, or null */
export function activeRailKey(pathname: string, groups: RailGroup[]): string | null;
```

**Правила побудови** (повторне використання, нових джерел доступу немає):
- Hrefs беруться з `DM_DASHBOARD_SECTIONS` (через `dmDashboardSectionsFor(context)`), `PLAYER_DASHBOARD_SECTIONS`, `playerLibrarySectionsFor(context)`; приховані ключі — `dashboardHiddenKeys({ isDM, hasWorld, acquaintancesEnabled, demoCopy })`.
- Додаткові листки без запису в цих реєстрах: `overview` → `/campaigns/<id>` (`LayoutDashboard`), `journal` → `/campaigns/<id>/journal` (`BookText`), ДМ `world` → `/campaigns/<id>/dm/world` (`Map`), гравець `world` → `/campaigns/<id>/world` (за `hasWorld`), гравець `battle` → `/campaigns/<id>/battles/<activeBattleId>` (`Swords`, за наявності).
- `game` (ДМ): overview, scenario, battles, world, show, music, graph, acquaintances, ai, journal у цьому порядку, лише наявні. `game` (гравець): overview, battle, world, player-show, acquaintances, journal. `heroes`: ДМ `characters`; гравець `my-character`.
- `libraries`: flyout `character` = races, classes, backgrounds, feats, careers; flyout `itemsMagic` = skills, skill-trees, spells, spell-groups, artifacts; далі листки units, maps, rules. Для гравця лише ключі з `PLAYER_LIBRARY_KEYS`. Flyout із 1 елементом → листок, з 0 → відкинути; група без записів не повертається.
- `activeRailKey`: для кожного листка (включно з вкладеними) кандидат, якщо `pathname === href` або починається з `href + '/'`; обирається найдовший `href`; `overview` збігається лише за точною рівністю (інакше підсвічував би все). Хвостовий `/` у `pathname` ігнорується.

- [ ] **Step 1: Тести (падають).** Покрити: ДМ повний набір (ключі й порядок груп); шаблон (`isTemplate: true`) без scenario/battles/show/graph/characters; клас-кампанія (`classesEnabled: true`) без skills/skill-trees, з classes/backgrounds/feats; flyout `itemsMagic` згортається в листок, коли лишився один пункт; демо без `ai`; гравець без бою/світу (немає `battle`/`world`) і з ними; `PLAYER_LIBRARY_KEYS` обмежує бібліотеки; `activeRailKey`: `/campaigns/c1` → `overview`, `/campaigns/c1/dm/skills/s1/edit` → `skills`, `/campaigns/c1/dm/system/careers` → `careers`, `/campaigns/c1/dm/world` → `world`, `/campaigns/c1/dm/characters/ch1` → `characters`, невідомий шлях → `null`.
- [ ] **Step 2:** `pnpm test:run lib/utils/campaigns/__tests__/rail-model.test.ts`, очікуємо FAIL (немає модуля).
- [ ] **Step 3:** Реалізувати `rail-model.ts` за правилами вище.
- [ ] **Step 4:** Тест → PASS; `pnpm exec eslint --fix lib/utils/campaigns/rail-model.ts lib/utils/campaigns/__tests__/rail-model.test.ts`.
- [ ] **Step 5:** `git add` і коміт `feat(rail): rail model and active-key matching`.

---

### Task 2: Презентаційні SideRail і BottomBar

**Files:** Create `components/hud/shell/rail-types.ts`, `SideRail.tsx`, `BottomBar.tsx`; Modify `components/hud/shell/index.ts` (експорти); Test `components/hud/shell/__tests__/SideRail.test.tsx`, `BottomBar.test.tsx`.

**Interfaces — Consumes:** нічого з `lib/utils` (шар hud). `rail-types.ts` дублює структурно потрібні типи нейтрально:

```ts
export interface RailViewLeaf { key: string; href: string; icon: ComponentType<{ className?: string }>; label: string }
export interface RailViewFlyout { key: string; icon: ComponentType<{ className?: string }>; label: string; items: RailViewLeaf[] }
export type RailViewEntry = RailViewLeaf | RailViewFlyout;
export interface RailViewGroup { id: string; entries: RailViewEntry[] }
export interface RailLabels { nav: string; more: string; home: string }   // aria-label навігації, кнопка «Ще», підказка логотипа
```

**Produces:**

```tsx
<SideRail groups={RailViewGroup[]} activeKey={string|null} labels={RailLabels} />       // ≥ md
<BottomBar groups={RailViewGroup[]} activeKey={string|null} labels={RailLabels} />      // < md
```

Поведінка `SideRail`: `<nav aria-label={labels.nav}>`; зверху іконка-книга як `Link` на першу `overview`-листок-ціль (`href` першого листка першої групи) з `aria-label={labels.home}`; кожен листок — `Link` з іконкою, `aria-label`+`title`=label, `aria-current="page"` для активного, активному клас `border border-hud-accent bg-hud-panel-2 text-hud-accent-fg`; групи розділені `<hr>`/`border-t border-hud-rule`; flyout — `DropdownMenu` (з `@/components/ui/dropdown-menu`, `side="right"`, `align="start"`), тригер-кнопка `aria-label=label`, пункти — `DropdownMenuItem asChild` > `Link` з іконкою й підписом, активний пункт `aria-current`; тригер підсвічений, якщо активний будь-який пункт. Іконки 40px, `ds-interactive`, `pointer-coarse:min-h-11`.

Поведінка `BottomBar`: `<nav>` фіксована знизу (`fixed inset-x-0 bottom-0 z-40`, `pb-[env(safe-area-inset-bottom)]`, `h-[var(--rail-bottom-h)]`), 4 основні листки (перші з `game`, що мають ключі за пріоритетом: `overview`, `battle`|`battles`|`scenario`, `world`, `my-character`|`characters`, що реально є) + кнопка `more` (`Button`, відкриває `ResponsiveDialog` з усіма групами: заголовки груп не потрібні, лише підписані листки та flyout-розгорнуті пункти, закривається при переході). Пріоритет основних винести в `BOTTOM_PRIMARY_KEYS` у цьому ж файлі. Перед реалізацією прочитати `components/ui/responsive-dialog.tsx` і взяти його реальний API.

- [ ] **Step 1: Тести (падають).** `SideRail`: рендер груп і листків за `aria-label`; `aria-current` лише на активному; flyout по кліку показує пункти, `Escape` закриває; активний пункт у flyout підсвічує тригер; роздільник між групами. `BottomBar`: ≤ 4 основні + «Ще»; клік «Ще» показує решту з підписами; відсутній основний ключ пропускається.
- [ ] **Step 2:** `pnpm test:run components/hud/shell/__tests__` → FAIL.
- [ ] **Step 3:** Реалізація; експорт у `components/hud/shell/index.ts`.
- [ ] **Step 4:** тести → PASS; `pnpm exec eslint --fix components/hud/shell`; `pnpm test:run lib/__tests__/ui-layers.test.ts lib/__tests__/props-budget.test.ts`.
- [ ] **Step 5:** коміт `feat(rail): SideRail and BottomBar presentational shell`.

---

### Task 3: Рамка, маршрути, i18n і підключення в layout

**Files:** Create `components/layout/CampaignRailFrame.tsx`, `components/layout/__tests__/CampaignRailFrame.test.tsx`; Modify `components/layout/game-shell-route.ts` + `__tests__/game-shell-route.test.ts`, `app/(app)/campaigns/[id]/layout.tsx`, `components/hud/hud.css`, `messages/{uk,en}/common.json`.

**Interfaces — Consumes:** `RailGroup` + `activeRailKey` (Task 1), `SideRail`/`BottomBar`/`RailViewGroup`/`RailLabels` (Task 2).
**Produces:** `isRailHiddenRoute(pathname)` = `isFullBleedRoute(pathname)` або `/campaigns/<id>/dm/print(/…)`; `lib/constants/rail-icons.ts` з `RAIL_ICONS: Record<string, LucideIcon>` (іконки листків і flyout за ключем; ті, що вже є в `DM_DASHBOARD_SECTIONS`/`PLAYER_DASHBOARD_SECTIONS`, імпортувати звідти, плюс `overview`, `journal`, `world`, `battle`, `character`, `itemsMagic`); `CampaignRailFrame({ groups: RailGroup[]; labels: RailLabels; names: Record<string,string>; children })`: клієнтський, `usePathname` → `activeRailKey(pathname, groups)`, конвертує `RailGroup` у `RailViewGroup` (іконки з `RAIL_ICONS`, підписи з `names`), ховає рейл при `isRailHiddenRoute`. Групи йдуть із сервера без іконок, бо компоненти не серіалізуються через межу server→client.


- [ ] **Step 1: Тести (падають).** `game-shell-route.test.ts`: `isRailHiddenRoute` true для бою й `/campaigns/c1/dm/print`, false для дашборду, бібліотек, світу. `CampaignRailFrame.test.tsx` (мок `usePathname`): на дашборді рендерить `nav` рейла й нижню панель; на `/campaigns/c1/battles/b1` лише children; активний ключ відповідає шляху.
- [ ] **Step 2:** `pnpm test:run components/layout/__tests__/CampaignRailFrame.test.tsx components/layout/__tests__/game-shell-route.test.ts` → FAIL.
- [ ] **Step 3:** Реалізація. Рамка: `<div data-rail-frame className="flex min-w-0">` → `<aside className="hidden md:block sticky top-[var(--shell-header-h)] h-[calc(100dvh-var(--shell-header-h))] w-[var(--rail-w)] shrink-0 overflow-y-auto border-r border-hud-rule">` із `SideRail`, `<div className="min-w-0 flex-1 max-md:pb-[var(--rail-bottom-h)]">{children}</div>`, `BottomBar` (`md:hidden`). У `hud.css`: `--rail-w: 4rem`, `--rail-bottom-h: 3.5rem` на `:root`.
- [ ] **Step 4: i18n.** У `messages/{uk,en}/common.json` додати `gameNavigation.rail`: `label`, `more`, `home`, `libraries`, `character`, `itemsMagic` (uk/en одночасно); підписи листків: `overview`→`gameNavigation.dashboard`, `journal`/`world`/`battle` → наявні `gameNavigation.*`, решта → `dashboard.sections.<key>.title`. Перевірити, що namespace `dashboard` доступний у layout (`getTranslator(locale, 'dashboard')`); сторінки кампанії підміняють кореневі повідомлення, тому layout сам бере переклади серверно й передає готові рядки пропсом.
- [ ] **Step 5: layout.** У `layout.tsx` після перевірки `campaign`: прочитати роль (`requireCampaignMember` або наявне поле з `getCampaignForLayout`; перевірити, які поля воно повертає: `kind`, `rules`, `mapLibraryEnabled`, `acquaintancesEnabled` потрібні для `campaignSectionContext` і для `dashboardHiddenKeys`; якщо чогось бракує, розширити вибірку, а не робити окремий запит), для гравця `readPlayerNavState`, зібрати `campaignRailGroups`, підписи, обгорнути `content` у `CampaignRailFrame`. Для неавторизованого/без доступу рейл не рендериться.
- [ ] **Step 6:** тести → PASS; eslint по змінених файлах; `pnpm cycles`.
- [ ] **Step 7:** коміт `feat(rail): campaign rail wired into the campaign layout`.

---

### Task 4: Прибрати дублі: меню шапки й блок бібліотек

**Files:** Modify `components/hud/shell/GameShell.tsx`, `HudShellHeader.tsx`, `components/layout/GameShellClient.tsx`, `app/(app)/campaigns/[id]/campaign-game-shell.tsx`, `components/campaigns/dashboard/DashboardGroups.tsx`, `app/(app)/campaigns/[id]/page.tsx`, `lib/constants/campaign-dashboard.ts`, `lib/server/campaigns/dashboard.ts` (лише `libraryCounts`, якщо більше ніде не вживається), тести `DashboardGroups*.test.tsx`, `HudShellHeader.test.tsx`; messages: прибрати невживані ключі `gameNavigation.{label,openMenu}` лише якщо жоден файл їх не читає (`grep`).

Рішення:
- `HudGameShell`: пропси `items`/`activeId` лишаються лише для breadcrumb (`activeItem?.label`); навігаційний `<nav>` з `DropdownMenuItem` видаляється. `menu` у `HudShellHeader` передається лише коли є `menuActions` і містить тільки їх; тригер отримує клас `sm:hidden` (додати в `HudShellHeader` опційний `menu.className`). Hero дашборду й далі використовує `campaignGameNavigation` (залишається).
- `DashboardGroups`: видалити `isLibrary`, `libraryItems`, `libraryGrid`, блок `data-tour="dashboard.group-libraries"`, проп `libraryCounts`, `hostsDmBlocks`; `DM_HOSTED_SECTION_KEYS` видалити, а `mainItems` для ДМ фільтрує ключі, що вже мають місце в hero/швидких діях/загоні (залишити як локальну константу в `DashboardGroups`, якщо логіка ще потрібна, інакше прибрати разом із `hostsDmBlocks`; виконавець перевіряє через тест, що для ДМ нічого не дублюється). Ключ `groups.libraries` і `data-tour` перевірити в `lib/**/tours` (`grep "group-libraries"`) і прибрати крок туру або перенести на рейл (`data-tour="rail.libraries"`), якщо вживається.
- `page.tsx`: прибрати передачу `libraryCounts`, `hostsDmBlocks`.

- [ ] **Step 1:** Оновити тести: `DashboardGroups.test.tsx`/`.en.test.tsx` очікують відсутність заголовка «Libraries» і плиток `skills`/`units`/…; `HudShellHeader.test.tsx` залишається зеленим (меню опційне) + новий кейс `menu.className`.
- [ ] **Step 2:** `pnpm test:run components/campaigns/dashboard components/hud/shell` → FAIL на нових очікуваннях.
- [ ] **Step 3:** Правки коду за рішеннями вище; `pnpm test:related <змінені файли>`.
- [ ] **Step 4:** `pnpm exec eslint --fix <змінені>`; `pnpm cycles`; `pnpm ratchet:ui-scale`, `pnpm ratchet:cyrillic-comments`, якщо торкнулися.
- [ ] **Step 5:** коміт `refactor(rail): drop header nav menu and dashboard library tiles`.

---

### Task 5: What's new і документація

**Files:** Modify `lib/onboarding/whats-new.ts`, `messages/{uk,en}/whatsNew.json`, `docs/architecture/ui-layers.md`, `docs/STATUS.md`; допоміжно перевірити `docs/architecture/onboarding.md`.

- [ ] **Step 1:** Запис `{ id: '2026-12-12-campaign-rail', date: '2026-12-12', audience: 'all' }` першим у `CORE_WHATS_NEW`; ключ `2026-12-12-campaign-rail` з `title`/`body` в обох `whatsNew.json` (про рейл ліворуч, flyout бібліотек, нижню панель на телефоні).
- [ ] **Step 2:** `ui-layers.md`: в абзаці про `components/hud/shell` додати `SideRail`/`BottomBar`; в абзаці про огляд кампанії прибрати згадку блоку бібліотек і `DM_HOSTED_SECTION_KEYS`, додати абзац про рейл (модель, рамка, де ховається).
- [ ] **Step 3:** `docs/STATUS.md`: рядок про хвилю «рейл кампанії».
- [ ] **Step 4:** `pnpm test:run lib/onboarding lib/i18n`; коміт `feat(rail): what's new entry and docs`.

---

### Task 6: Повні перевірки

- [ ] `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`.
- [ ] `pnpm cycles`, `pnpm test:ratchets`.
- [ ] `pnpm lint:dirs --changed main`.
- [ ] `pnpm test:run` один раз (перед цим `ps -Ao pid,pcpu,command -r | grep -E "eslint|vitest|next"`, ніяких паралельних важких задач). Помилки ratchet (`props-budget`, `scope-size`, `i18n`): мінімальний підйом лише з записом рішення в `.superpowers/sdd/2026-12-12-content-screens-wave0/progress.md`.
- [ ] Коміт виправлень, якщо були.

### Task 7: Live-перевірка (Sonnet-субагент, запас на виправлення)

- [ ] `NODE_OPTIONS=--max-old-space-size=8192 pnpm build:local`, потім `RATE_LIMIT_ALLOW_MEMORY=1 pnpm exec next start -p 3100` (порт 3000 зайнятий; перевірити, чи вже працює, і перезапустити на свіжій збірці).
- [ ] Субагент (Sonnet, `mcp__claude-in-chrome`) проходить кампанію Heroes `cmvs6njcw0001ey7c7ivm833p` (ДМ `aspizhav@gmail.com`; гравця й демо/шаблон див. `reference-test-accounts`): рейл і групи, flyout (клік, `Esc`), підсвітка на сторінках бібліотек, `/dm/skills/<id>/edit`, світ, журнал, персонаж; на екрані бою й `/dm/print` рейла немає; дашборд без блоку бібліотек; шапка без навігаційного меню.
- [ ] Окремо ~390px (зміна розміру вікна ОС, інакше емуляція пристрою; якщо `resize_window` не діє, прямо зафіксувати це) і палітри tavern та parchment: нижня панель, лист «Ще», відступи, липкі панелі дій форм не наїжджають на панель, `data-shell-fit` світу.
- [ ] Виправити знахідки (окремі коміти), повторити лише змінені сценарії. Без live-проходу «готово» не заявляти; preview-стенду немає — сказати прямо.

### Task 8: Завершення гілки

- [ ] `/simplify` на diff гілки (1 агент, Sonnet).
- [ ] Opus-рев'ю всієї гілки через субагента; виправити; закрити субагентів `TaskStop`.
- [ ] Оновити `docs/architecture/*.md` та `docs/STATUS.md` за підсумком; **не мерджити, не пушити** до схвалення власника.

---

## Самоперевірка плану

- Покриття спека: модель і активний стан (T1), SideRail/BottomBar/flyout/лист (T2), layout, full-bleed/print, змінні, i18n (T3), прибрання меню шапки й блоку бібліотек, лічильники (T4: `libraryCounts` видаляється, бо рейл їх не показує; рішення зафіксовано), whats-new і docs (T5), перевірки й live (T6–T7), simplify і review (T8).
- Типи: `RailLeaf { key, href }` без іконок, `RAIL_ICONS` за ключем у T3 (див. узгодження); `RailGroup`, `activeRailKey`, `campaignRailGroups` однакові в T1, T3.
- Невизначеності, які виконавець має закрити читанням коду, а не здогадами: поля `getCampaignForLayout`, API `ResponsiveDialog`, використання `data-tour="dashboard.group-libraries"`, чи ще читає `libraryCounts` щось крім дашборду.
