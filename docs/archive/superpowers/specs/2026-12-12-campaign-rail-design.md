# Рейл кампанії: спек

Гілка `feat/content-screens-redesign`, хвиля 1 епіку редизайну контентних екранів (див. `2026-12-12-content-screens-redesign-design.md`). Нічого не мерджимо й не пушимо до схвалення власником.

## Мета

Лівий вузький рейл з іконками швидко перемикає між сторінками кампанії. Блок бібліотек зникає з дашборду кампанії: бібліотеки переїжджають у рейл. Дашборд лишається однією зі сторінок.

Критерії успіху:
- з будь-якої сторінки кампанії (дашборд, світ, журнал, персонаж, бібліотеки) до будь-якого доступного розділу за 1–2 кліки;
- перемикання не перемонтовує рейл;
- набір пунктів збігається з тим, що роль уже бачить сьогодні (нового доступу немає);
- на телефоні (~390px) та в обох палітрах (tavern, parchment) нічого не ламається.

## Рішення власника

- Групи для ДМ: **Гра** (огляд, сценарій, бій, світ, показ, музика, граф, журнал), **Герої** (персонажі), **Бібліотеки**; між групами тонкі роздільники.
- Бібліотеки: **flyout-групи**. Іконка «Бібліотеки» плюс підгрупи «Персонаж» (раси, класи, бекграунди, риси, карʼєри) і «Предмети й магія» (скіли, спели, школи магії, артефакти), решта пунктів (юніти, мапи, rules, дерева скілів) окремо.
- Мобільна версія: **нижня панель** (Огляд, Бій або Сценарій, Світ, Персонаж, «Ще»); «Ще» відкриває лист з групами й підписами.
- Випадне навігаційне меню в шапці **прибираємо**; лишаються breadcrumb і дії (`HeaderActions`).

Припущення (змінюються правкою спека):
- flyout відкривається кліком, закривається Esc або кліком поза ним;
- на full-bleed маршрутах (бій) рейл і нижня панель відсутні; поза кампанією (`/campaigns`, профіль) нічого не змінюється;
- запис у `lib/onboarding/whats-new.ts`, бо змінюється видима навігація.

## Reuse before writing

Знайдено й використовується:
- `lib/constants/campaign-dashboard.ts`: `DM_DASHBOARD_SECTIONS`, `PLAYER_DASHBOARD_SECTIONS`, `PLAYER_LIBRARY_KEYS`, `dmDashboardSectionsFor`, `playerLibrarySectionsFor`, `dashboardHiddenKeys`; іконки й `href` вже там.
- `lib/constants/campaigns.ts`: `dmSectionsFor`/`dmTilesFor`, `dmSectionHref` (видимість за шаблоном, класами, мапами, модулем системи).
- `lib/utils/campaigns/game-navigation.ts`: `campaignSectionContext`, `campaignGameNavigation` (основа для нової моделі; старий список пунктів меню шапки видаляється).
- `readPlayerNavState` (`lib/server/campaigns/dashboard`): `activeBattleId`, `hasWorld` для гравця.
- `components/hud/shell` (`HudShellHeader`, `GameShellNavItem`), `components/layout/{GameShell,GameShellClient,game-shell-route}`.
- `AccountShell`/`AccountSidebar`/`PROFILE_MENU` як зразок «бічне меню на ≥md, інше на телефоні».
- `ResponsiveDialog` (`components/ui`) для листа «Ще» і, за потреби, flyout; ключі `dashboard.sections.<key>.title` для підписів.

Чому потрібне нове: жодна наявна оболонка не дає постійного рейла з групами й flyout; `AccountSidebar` текстове й акаунтне. Нового доступу рейл не вирішує.

## Архітектура

1. **Модель** `lib/utils/campaigns/rail-model.ts`: чиста функція
   `campaignRailGroups({ id, isDM, context, activeBattleId, hasWorld, acquaintancesEnabled, demoCopy })`
   повертає групи `game | heroes | libraries`; бібліотеки мають підгрупи. Елемент: `{ key, href, icon }`; підпис береться з i18n за `key`. Також `activeRailKey(pathname, groups)`: збіг за найдовшим префіксом `href`; `dm/system/*` мапиться через `dmSectionHref`; `/campaigns/[id]` без підшляху це «Огляд»; flyout-група активна, якщо активний будь-який її пункт.
2. **Презентація** `components/hud/shell/SideRail.tsx` та `BottomBar.tsx` (шар `hud`): отримують `groups` і `labels` пропсами, доменів не знають. Золота рамка активного (`border-hud-accent`), без hex-кольорів, `ds-interactive`. Flyout: панель з іконками й підписами; фокус-менеджмент (`useEscape`, roving tabindex як у `useRovingIndex`). Макс. 7 пропсів, згруповані об'єкти.
3. **Композиція** `app/(app)/campaigns/[id]/layout.tsx` (серверний): збирає модель, переклади (`getTranslator`) і передає в клієнтську обгортку `components/layout/CampaignRail.tsx` (`usePathname`: активний пункт, приховання на `isFullBleedRoute`). Layout не перемонтується між сторінками кампанії. Рейл `sticky`, `top: var(--shell-header-h)`, висота `calc(100dvh - var(--shell-header-h))`; контент у flex-рядку поруч. `HeaderGate` і шапки сторінок не змінюються.
4. **Шапка:** з `HudGameShell` видаляється навігаційне `DropdownMenu`; лишаються breadcrumb, дії й `menuActions` для телефона (потребує невеликої правки `HudShellHeader`, якщо кнопка меню обовʼязкова; тоді меню містить лише дії).
5. **Дашборд:** з `DashboardGroups` видаляється блок бібліотек і `libraryGrid`; `DM_HOSTED_SECTION_KEYS` та `hostsDmBlocks` спрощуються (плитки «Гра»/«Гравець» лишаються). Лічильники бібліотек (`libraryCounts`) переносяться в flyout як бейджі або лишаються лише в hero (рішення у плані за наявними даними, без нового запиту: egress).
6. **Нижня панель** (`BottomBar`): висота ≥ 44px, safe-area; контентний відступ через CSS-змінну `--rail-bottom-h` (врахувати липку панель дій `.hud-form-wide`). Лист «Ще» з групами та підписами через `ResponsiveDialog`.

## Доступ за ролями

Рейл лише відображає: пункт відсутній, якщо недоступний (сірих заблокованих іконок немає); сторінки перевіряють доступ самі, як і зараз.
- ДМ: `dmSectionsFor(context)` (шаблон ховає ігрові розділи, клас-кампанії ховають скіли, мапи за прапором, розділи модулів за системою).
- Гравець: `PLAYER_DASHBOARD_SECTIONS` (персонаж, показ, світ, знайомі за прапором), бій за активним боєм, журнал, шість бібліотек із `PLAYER_LIBRARY_KEYS` (лише читання).
- Демо-копія: без `ai`. Шаблон: за `dmSectionsFor`.

## i18n і онбординг

Нові ключі у `messages/{uk,en}/common.json` одночасно: `gameNavigation.rail.{label,more,libraries,character,itemsMagic}` (точні імена в плані); заголовки пунктів беруться з наявних `dashboard.sections.*`. Видаляються непотрібні ключі навігаційного меню. Запис у `whats-new.ts` і `whatsNew.<id>` в обох мовах. Без кирилиці в коді.

## Тести

- `lib/utils/campaigns/__tests__/rail-model.test.ts`: матриця роль × шаблон × класи × мапи × демо × активний бій × світ; `activeRailKey` (префікси, `system/*`, головна).
- `components/hud/shell/__tests__/SideRail.test.tsx` (dom): `aria-current`, flyout по кліку, Esc, роздільники; `BottomBar` і лист «Ще».
- `DashboardGroups.test.tsx`: блоку бібліотек немає; `game-shell-route.test.ts`; тест i18n-ключів; ratchets (`props-budget`, `scope-size`, `ui-layers`, `i18n`) із записом рішення при мінімальному підйомі.
- Повний `pnpm test:run` один раз у кінці; `pnpm cycles`; tsc із `NODE_OPTIONS=--max-old-space-size=8192`; eslint по теках.

## Live-перевірка

`pnpm build:local`, `next start -p 3100`, браузер через Sonnet-субагент: desktop, ~390px, tavern і parchment (справжній ресайз вікна ОС або емуляція пристрою; якщо `resize_window` не діє, прямо про це сказати). Сценарії: ДМ і гравець, демо та шаблон, перемикання сторінок без блимання рейла, flyout (клік, Esc), нижня панель і лист «Ще», відсутність рейла на екрані бою, липкі панелі форм над нижньою панеллю, сторінка світу (`data-shell-fit`). Preview-стенду для гілки немає; без live-проходу «готово» не заявляється.

## Ризики

- `--shell-header-h` і sticky-елементи (rail форм, дії, `ReferenceLayout`) мусять лишитися коректними поруч із рейлом.
- `data-shell-fit` (світ) рахує ширину без рейла: перевірити.
- `usePathname` у layout не повинен викликати зайвих рендерів контенту (рейл у власній клієнтській обгортці).
- Ширина контенту бібліотек (`HudPage width="list"`): врахувати відступ рейла (~64px).

## Поза обсягом

Налаштування користувача (закріплення, порядок іконок), пошук розділів, змінні набори іконок за кампанією, нові розділи, банери для артефактів і шкіл магії.
