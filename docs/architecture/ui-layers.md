# Шари UI

Імпорт іде лише вниз. Межі перевіряє ESLint `ui-layers/zone` (таблиця зон — `scripts/shared/ui-layers.mjs`) і `lib/__tests__/ui-layers.test.ts`; тести (`__tests__`, `*.test.*`) і `lib/i18n/test/**` з перевірки виключено.

## Карта шарів

| Шар | Теки | Приклади |
|---|---|---|
| L0 `ui` | `components/ui` | `Button`, `ResponsiveDialog`, `FullscreenOverlay`, `action-bar`, `portal-class` |
| L1 `hud` | `components/hud` | `HudPage`, `HudForm`, `shell/GameShell`, `fonts`, `metal`, `tool/HudToolTile` (плитка-іконка з підказкою `назва — опис` і `kbd`, стилі `.hud-tool-cell`/`.hud-frame-lit` у `tool/hud-tool.css`; бойова `ToolTile` і редактор показу — адаптери над нею). Рамки HUD (`hud-frame-panel/-next/-dock`, `hud-tile`, `hud-tool-col*`, `hud-tool-handle`) — теж кіт core-UI у `tool/hud-tool.css`, не бойовий CSS; `HudToolbar` (`framed`, `orientation`) і `HudTabs` (`line`) — їхні споживачі |
| L2 `common` | `components/common` | `ImageUpload`, `states/*`, `SearchInput`, `IconUrlField` |
| L2.5 `fx` | `components/fx` | `BattleFxLayer`, `animations/*`, `auras/*`, `slide-fx/*` (рендерер ефектів слайду: зони, бюджет часток, `useSlideFx`), `weather/*` (симуляції погоди й `useWeatherCanvas`; бойовий `WeatherLayer` лишається в `battle/map/weather`) (без імпорту `battle`/`spells`; слот модуля приходить пропсом `fx`) |
| L3 домени | `components/<домен>`, `components/systems` (шов: `registry`, `types`, `compose`) | `battle`, `characters`, `units`, `dice`, `show/world`, `scenario/page`, `ai/settings` |
| L4 системні | `systems/<id>/ui`, `systems/<id>/hooks` | `systems/d20/ui/stats`, `systems/wfrp/ui/creation` |
| L5 сторінки | `app/**` | `page.tsx` (сервер, `PrefetchedQuery`), `*-client.tsx` (композиція) |

`lib/**` не імпортує `components/**`.

## Що дозволено

| Шар | Може брати | Не може |
|---|---|---|
| `ui` | `ui`, `@/components/hud/fonts`, `@/components/hud/surface`, `hud/hud.css`, `@/lib/utils` (корінь, `cn`), `lib/utils/common`, `lib/hooks/common` | інші `hud`/`common`/домени, `@/types/*`, `lib/api`, `lib/server`, `systems` |
| `hud` | `ui`, `hud`, ті самі `lib` | `common`, домени, `@/types/*`, `lib/api`, `lib/server`, `systems` |
| `common` | `ui`, `hud`, `common`, `@/types/theme`, `lib/utils/{common,text}`, `lib/hooks/common`, `lib/constants` | доменні компоненти й типи, `lib/api`, `lib/server`, `systems` |
| `fx` | `ui`, `hud`, `common`, `dice`, `fx`, `components/systems/types` | `battle`, `spells` та інші домени, `lib/api`, `lib/server` |
| системний UI | `ui`, `hud`, `common`, `components/systems/types` і кіт (нижче) | будь-який інший core-компонент |
| `lib` | усе, крім `components` | `@/components/*` |

## Кіт core-UI для систем

Явний список `SYSTEM_UI_KIT` у `scripts/shared/ui-layers.mjs` (barrel-файлів немає). Імпорт дозволений лише дослівно за цим шляхом:

- `character-profile/ProfileContext` (дані листа), `character-profile/CombatRow`, `character-profile/RollableCell` (кнопка кидка або статична клітинка), `character-profile/RollResultView` (результат кидка в діалозі), `character-profile/rest/RestPills` (пілюлі стану відпочинку для `RestBadges` системи)
- `rules/RulesSection`, `rules/NumberField`, `rules/RulesPaths`
- `battle/hud/DiceInput`, `battle/wizards/attack/shared`, `battle/participants/Section`
- `abilities`, `abilities/AbilityFlow`, `artifacts/ArtifactCard`, `skills/list/SkillCard`, `skills/list/SkillRow`, `ContentTransferButtons`, `ChoiceListEditor`, `OnboardingHint`, `spells/book/SpellBookPages`, `characters/rest/CharacterPickList`, `characters/abilities/AbilityMethodPicker` (вибір методу характеристик: стандарт/купівля очок/кидки 4d6), `choices/editor/BackgroundFields` (`SkillsField`/`ToolsField` — поля навичок/інструментів передісторії, спільні для форм ядра й d20), `content-import/shared/SourceNotes` (нотатки джерела в боковій колонці форми), `campaigns/info/detail/ClassReferenceDetail` (перегляд «Як бачать гравці» у формі класу)

Новий пункт кіта = правка списку (видно в ревʼю) + рядок тут.

## Де що лежить

- Компонент — у теці свого домену; віджет двох доменів — у теці власника даних. `common` без доменних типів і компонентів.
- `components/hud/shell` містить презентаційну оболонку (`HudGameShell`, `HudShellHeader`), лівий рейл `SideRail` і нижню панель `BottomBar` (нейтральні типи в `rail-types.ts`, усе через пропси); навігаційного меню в шапці немає, лишилося меню дій для телефона; маршрут, доступ і перекладені пункти передає композиція в `components/layout` або сторінка. Shell повторно використовує `DropdownMenu` із шару `ui` і не визначає доступ до доменних розділів.
- Огляд кампанії лишається серверною композицією `app/(app)/campaigns/[id]/page.tsx`; дані й рольові віджети — `components/campaigns/dashboard`. Hero з обкладинкою (`Campaign.coverImage`, редагується в налаштуваннях, локальний дефолт) містить назву, метадані, код запрошення, налаштування в куті й основні переходи. Сітка ДМ: загін (+ посилання на персонажів) і «Підготовка»/«Остання сесія»; мапа світу й учасники (50/50); панелі «Швидкі дії ДМ» немає — її сторінки (show, music, graph, acquaintances, ai) і імпорт компендіуму є в рейлі (`compendium` — останній пункт групи бібліотек для ДМ не в шаблоні). Блоку бібліотек на дашборді немає (бібліотеки — у рейлі). Локальна `DM_HOSTED_SECTION_KEYS` у `DashboardGroups` — розділи, що вже мають місце в hero/швидких діях/загоні, тому `hostsDmBlocks` їх не дублює; без хостингу (гравець, демо, шаблон) показує одну панель плиток без бібліотек. Пошуку розділів немає. Панель активних квестів використовує серверне зведення з [журналу](quests.md). «Остання зіграна сцена» читає сценарій.
- **Рейл кампанії** (2026-12-12): модель — чиста `campaignRailGroups`/`activeRailKey` у `lib/utils/campaigns/rail-model.ts` (групи `game | heroes | libraries`, flyout «Персонаж» і «Предмети й магія», один елемент згортається в листок, порожній відкидається; доступ той самий, що в `dmSectionsFor`/`PLAYER_*`). Серверний `app/(app)/campaigns/[id]/layout.tsx` збирає групи й підписи (без іконок: вони не серіалізуються), клієнтська `components/layout/CampaignRailFrame` бере іконки з `lib/constants/rail-icons.ts`, активний ключ з `usePathname` і не рендерить рейл на `isRailHiddenRoute` (бій, `/dm/print`). Рейл — `sticky` під `--shell-header-h`, ширина `--side-rail-w`; на телефоні `BottomBar` з висотою `--rail-bottom-h` (контент має `pb` на цю змінну) і листом «Ще». Група рейла має `data-tour="rail.<id>"`. Шапка (h-12, `--shell-header-h` 49px) і рейл мають однаковий фон `hud-page`; перший елемент рейла — марка Critnest (веде на лендінг), далі «Усі кампанії». Стиль: неактивні іконки без рамок (бронзово-золоті), активна — у золотій рамці на `hud-panel-2`, іконки `react-icons/gi` ≈ size-8 у клітинці 48px; згортання/розгортання анімує лише ширину aside (`--motion-base`, підписи fade), стан зберігається в cookie `campaign-rail-expanded` (`lib/constants/rail.ts`), яку читає layout (без мигання на SSR). На маршрутах `GameShell` шапка живе в правій колонці, тож рейл `top-0 h-dvh` (клітинка «Усі кампанії» вирівняна з шапкою); на класичних — під шапкою на `--rail-top` (57px, 68.4/91.2px на ≥2400/3200 через zoom шапки). На телефоні `[data-rail-bar]` задає `--rail-bottom-active`, яку віднімають липкі нижні панелі (`.hud-form-actions`, `ActionBar`, summary майстра), `data-shell-fit` світу й `MapEditorScreen`. Skip-link веде на `#campaign-content`. Стан гравця (активний бій) береться при рендері layout і може бути застарілим до перезавантаження.
- Журнал і віджети квестів живуть у `components/quests`. Маршрут використовує `HudPage hud-wide`, спільне меню дашборду й локальний пакет повідомлень `quests`. Список та деталі на телефоні розміщені послідовно.
- Обидві сторінки мапи світу за прапором ігрового UI використовують серверну композицію `GameWorldShell` та спільні з дашбордом пункти меню. Панель «Куди далі», легенда й повноекранна розкладка належать домену `components/world`; дозволені мапи, шари та позиції надходять із чинного доменного подання.
- Екран бою (`components/battle/scene` + `dm`, `map/panels`): зони поверх мапи — **палітра** інструментів мапи (`map/panels/MapToolPalette`, у `BattleMapPanel`), **панель ДМ** (`dm/tools/DmToolsDrawer`, п'ять вкладок на `HudTabs variant="panel"`, desktop — в рамці справа вгорі під кластером і згортається до кнопки-корони в кластері, phone — нижній лист) і **верхній правий кластер** (`DmReopenButton`, `BattleSettingsButton`, `BattleLogButton`; `z-50`). Колонка дока справа внизу (`bindColumn`) несе результат дії, док ходу й `AudioDock`. `MapToolsSlotContext` (портал інструментів у шторку) видалено: `BattleMapPanel` рендерить палітру сам, а стан інструментів, потрібний сусідній шторці, публікує через `MapToolsContext` — патерн `usePublishMapTools` (публікація в `MapToolsProvider` лейауту в `useEffect`, споживач — `useMapTools()`, без циклу рендерів); аналогічно `usePublishDmRow`/`dm-row-store` для бульбашки токена. `MapPreviewSlotContext` лишився (select «вигляд гравця» в блоці «Атмосфера»).
- Списки юнітів і заклинань (`/dm/units`, `/dm/spells`): рейка груп `components/common/rail/GroupRail` (дерево з лічильниками, на вузьких екранах — select; опційний `drop` для DnD) + картки в мові листа персонажа. Нейтральні примітиви без доменних типів — `components/common/badges` (`ShieldBadge`/`HeartBadge`/`HexBadge`, розмір цифри через `valueSizeClass`) і `components/common/entity/IconStatRow`; доменні картки — `components/{units,spells}/list/card/`, вʼю-моделі — `lib/utils/{units,spells}/card-model.ts`. Великий список (> `COLLAPSE_ABOVE` у `lib/constants/list-collapse.ts`) стартує зі згорнутими групами без карток; пошук їх розкриває. Заголовок групи — `components/common/rail/GroupHeader` (іконка, назва, лічильник, шеврон, `trailing`, `surface` для DnD), стан розгортання — `lib/hooks/common/useGroupOpen` (`isOpen`/`toggleOf`; відкрита одна перша група, вибрана в рейці й пошук — завжди розкриті). Сторінка закляття — `components/spells/page` (`SpellPageHero`, `SpellFlowPanel` «Тригери / Як працює / Ефект», `SpellDescription`, `SpellKnownBy`) на вʼю-моделі `lib/utils/spells/flow-model.ts` + хуку `useSpellPage`; маршрути `/dm/spells/[id]` (вʼю) і `/dm/spells/[id]/edit` (форма). `AbilityFlow palette="page"` фарбує `if` як `when`, а не-шкідливі `then` — нейтрально.
- Каталог контенту (скіли, далі карʼєри/бекграунди/раси/риси/класи): оболонка `components/common/catalog` — `CatalogShell` (заголовок, `CatalogBanner` зі статистикою й опційним арт-фоном, тулбар, рейка `GroupRail`) і `CatalogRow` (іконка, назва, опис, `details`, `aside`, `action`); без доменних типів. Рядок скіла — `components/skills/list/SkillRow` (меню спільне зі `SkillCard` — `SkillMenu`); `SkillCard` лишається для друку й кіта систем. Статистика й вибір групи — `useSkillsList` (`stats`, `rail`, `visibleGroups`). Решта бібліотек (класи, раси, карʼєри, риси, бекграунди, артефакти) — той самий стек: `<Domain>Row` складає `CatalogRow` через `CatalogMedallion` (іконка), карʼєри додають `LevelTrack` у `details`; статистика — чиста `lib/utils/<domain>/catalog-stats.ts`, вибір групи рейки — `useRailGroups(items, keyOf)` (`lib/hooks/common`: `groups`, `visible`, `rail`). Школи магії (`SpellGroupRow`, `useSpellGroupsList`) — без рейки, edit-сторінка `SpellGroupForm` + `SpellGroupPreviewCard`. Старі картки `RaceCard`/`FeatCard`/`BackgroundCard` видалено (форми показують `*PreviewCard`); `ArtifactCard` лишається там, де його використовують набори. Борг: `UnitCatalog`/`SpellCatalog` ще не на `CatalogShell`.
- Хук даних/мутацій — `lib/hooks/<domain>`. Презентаційний хук (i18n, Canvas, реєстр) може жити поряд із компонентом, якщо його читачі в тій самій теці (`useBackgroundFacts`, `use-badge-labels`, `use-system-battle-ui`).
- `page.tsx` — сервер і `PrefetchedQuery`; `*-client.tsx` — композиція без внутрішніх компонентів (орієнтир ≤ ~150 рядків; виняток — `dm/world/page-client.tsx`, одна композиція хука).
- Системний d20-UI живе в `systems/d20/ui`, а не в core; нейтральні імена в контрактах слотів (`monsterStats`, `armorStats`).
- Кубики — `components/dice`; `ActionBar` — `components/ui/action-bar`; `ImageUpload` — `components/common`; `ThemeProvider` і `PaletteSwitcher` — `components/layout`.

## Сирі контроли

ESLint `raw-controls/no-raw-control` (`eslint/raw-controls.mjs`) забороняє `<button|input|select|img>` у `components/**`, `app/**`, `systems/**` поза `components/ui` і `components/hud`. Наявні порушення — `ratchets/raw-controls-exempt.json` (файл + кількість; лише скорочується). Перегенерація/перевірка росту: `pnpm ratchet:raw-controls [--write]`. Правило бачить і `<label>`; baseline порожній (T7, 2026-12-03). `Label` (`components/ui/label.tsx`) має `variant="plain"` — без HUD-типографіки, лише `className`; ним замінено всі сирі `<label>`. Діалог із формою — `components/common/dialogs/FormDialog` (надбудова над `ResponsiveDialog`: форма, футер скасувати/надіслати, `id` форми з `useId`, якщо не задано; `slots.beforeForm` — блок над формою, `slots.footer` — додаткові кнопки/помилка перед «скасувати») + `useDraftState` (`lib/hooks/common`) для чернетки. Глобальний Esc — лише `useEscape(active, fn, { target, capture, preventDefault, skipHandled, observe })` (`observe` — лише спостерігати: без preventDefault і без пропуску оброблених) (`lib/hooks/common`); ratchet `lib/__tests__/escape-listeners.test.ts` (залишок: `usePinGesture`, `MapWorkbench`). Значення в localStorage — `createStorageValue`/`createKeyedStorage` + `useStorageValue` (`lib/hooks/common/storage-value.ts`; `serialize` → `null` видаляє ключ), таймер-тік — `useNow`. Таблиця «що коли» для kit — `.claude/rules/components.md`.

## Дизайн-система (DS)

Токени — `app/palettes.css`, утиліти — `components/hud/hud.css`, ключові класи й перехід — `app/globals.css`, `app/motion.css`. Рішення власника — в «Поправці 2026-11-25» у `docs/archive/superpowers/2026-11-25-design-system-migration-design.md`.

- **Поверхні:** `ds-panel` (панель), `ds-inset` (вдавлене поле), `ds-raised` (піднята картка); `HudPanel`, контент оверлеїв і `card` на них же. М'яка тінь `--hud-sh` замість 1px-рамки панелі; контроли (інпути, кнопки) рамку зберігають.
- **Акцент:** активне/вибране/майстерність/акцентні числа — `text-hud-accent-fg`, `border-hud-accent`, `bg-hud-accent` (текст на ньому — `text-hud-accent-ink`); токени `--hud-accent`, `--hud-accent-fg`, `--hud-accent-ink`. Малинове (`--hud-crimson*`, `--hud-hp*`) — лише HP, шкода, небезпека, деструктивні дії, помилки (`aria-invalid:`), попередження. Основна `Button` — золота (accent), не малинова. Жорстко прошитий crimson для акценту заборонений.
- **Палітри:** `tavern` — теплий коричневий + золото, картина `vey-strait` під віньєткою (`body::after`), зерно поверх; `parchment` — без картини, акцент темне золото `#7a5a0e`; лендінг і авторизація лишають власні `--ld-gold`. Решта ID палітр мапиться на ці дві (`paletteFor`).
- **Кути, шкали, кнопки, бейджі, стани:** див. «Шкали й токени» нижче.
- **Hover:** кожен інтерактивний елемент має відгук через `ds-interactive` (вбудований у kit); власний клікабельний елемент додає цей клас. Правила `.hud-surface a[href]` — у `@layer base`, щоб утиліти їх перебивали.
- **Переходи:** `PageTransition` (`components/layout`) на зміну сторінки, фейд вкладок; `prefers-reduced-motion` вимикає все в `app/motion.css`.
- **Акаунтна оболонка:** `AccountShell` + `AccountSidebar` (`components/layout`; ≥ md бічне меню, на телефоні смуга чіпів) для `/profile`, `/settings/*`, `/library/sounds`, `/help`; пункти — реєстр `PROFILE_MENU`. Дані сесії — через `AccountSeedProvider` ([platform.md](platform.md#account-pages-session-in-the-first-html)).
- Нативні checkbox/radio «checked» теж accent; контраст accent-ink на accent і accent-fg на panel-2 перевіряє `lib/theme/__tests__/palette-contrast.test.ts` (парсить реальний `app/palettes.css`).

## Шкали й токени

Шкали зашиті в тему (`@theme static` у `app/globals.css`), тож звичайні утиліти (`text-sm`, `rounded-lg`) вже «на шкалі»; поза нею лише через ratchet. Спек: `docs/archive/superpowers/specs/2026-11-27-ux-ui-polish-design.md`.

- **Текст:** `text-xs..3xl` = 12/14/16/18/22/28/40px (з line-height). Мінімум 12px. Шрифти — три родини: Alegreya (текст і `--font-hud-sans/-book`, `--font-sans`), Cormorant SC (display, `.hud-sc`, весь сайт включно з лендингом), Oswald (числа). Текст < 14px у `.hud-sc` автоматично переходить на Alegreya 600; мітки — `.hud-label` (12px, uppercase, `muted`).
- **Кути:** `--r-sm` 4 (`rounded-sm`: бейджі, чекбокс), `--r-md` 8 (`rounded-lg`: контроли, таби, чіпи), `--r-lg` 12 (`rounded-xl`: панелі, оверлеї), `--r-pill`; не більше 5 радіусів.
- **Кнопки:** `Button` sm 32 / default 40 / lg 48 (`icon-sm/icon/icon-lg` — 32/40/48), на `pointer-coarse` `min-h-11` (44). Варіанти `default | outline | destructive | ghost | link`; `secondary` немає. `HeaderPillLink` будується на `buttonVariants`.
- **Бейдж:** лише `HudPill` (`components/hud/page`, h-6, `rounded-sm`), тони `role` (золото) / `meta` (outline) / `npc` / `accent` / `danger`. Окремих локальних бейджів не додаємо.
- **Чіп:** `HUD_CHIP_CLASS` (`HudChipTabs`) — 32px висоти, `rounded-lg`, 40 на touch.
- **Disabled:** єдине правило `DISABLED_CLASS` / `ARIA_DISABLED_CLASS` (`components/ui/disabled.ts`): `opacity-50` + `cursor-not-allowed`, без `pointer-events-none` на кнопках.
- **Кольори:** `--hud-faint` — текст (Таверна `#8c8272`, Пергамент `#6b5f52`, ≥ 4.5:1 на `panel`/`page`; не ставити на `panel-2`/`ds-raised` — там `muted`); `--hud-faint-deco` (клас `*-hud-faint-deco`) — рамки, роздільники, декор, не текст; `--skeleton`/`--skeleton-hi` — скелетони (`.ds-skeleton`); плейсхолдери — `muted`. Пари перевіряє `palette-contrast.test.ts`.
- **Ширина сторінки:** `HudPage width` = `page` (дефолт, 1200) | `list` (бібліотеки ДМ, 1200, від 96rem росте до `min(90vw,160rem)`) | `narrow` (`max-w-3xl`: 404, акаунт) | `wide` (без ліміту: бій, мапи); фон один — карта + затемнення в обох палітрах.
- **`HudSplit`** (`components/hud/page`): список/rail + `aside` (`width` sm 280 / md 360 через `--aside-w*`; `mobile`: `stack` або діалог `{open,onClose}`); на ньому `/dm/rules` і `/info`.
- **Стани** (`components/common/states`): `LoadingState variant` `rows | cards | list | detail | form` + `count`; `EmptyState`/`ErrorState` мають слот `illustration` (ілюстрації `components/common/illustrations`: `BrokenD20`, `LanternSearch`, `BlankTome`, `SheathedSwords`).
- **Виключення з замірів (`scripts/ux/measure-ui.js`):** одна конвенція — атрибут `data-ux-tile` на плитках і рядках, що є кліком, але не кнопкою дії (мініатюра-іконка, плитка характеристики, портрет, рядок списку); `data-ux-tile` також позначає контроли нестандартної форми (шестикутник дока, бокова вкладка), чий розмір є частиною форми; виключений і `role=switch`. Текст над зображенням із затемненням (банер дашборду) позначає `data-ux-over-image` — рахується окремо (`overImage`), не як фейл контрасту. Число на смузі HP лежить на власній темній плашці (`--palette-art-shadow` 72%), тож читається при будь-якій заповненості. `HudButton` на coarse-pointer має мінімум 44px. Сканер ratchet бачить константи `*btn*`/`*button*` (без урахування регістру) і пропускає токени `pointer-coarse:`. Клас `touch-manipulation` не додавати на кнопки: на ≤640px він примусово дає 44px поза шкалою.
- **Ratchet `ui-scale`:** `scripts/shared/ui-scale.ts` (`pnpm ratchet:ui-scale [--write]`), `ratchets/ui-scale-exempt.json` (`{ файл: кількість }`), тест `lib/__tests__/ui-scale.test.ts`. Рахує сирі `text-[Npx]`, `rounded-[Npx]`/`rounded-md|2xl|3xl`/голий `rounded`, нестандартні висоти кнопок (теги `Button`/`HudButton` і константи `*BTN*`/`*BUTTON*`), disabled-opacity, дрібні шрифти в CSS; лише спадає.

## Широка форма-«верстак» (`HudFormPage width="wide"`)

CSS у `components/hud/hud.css` (`.hud-form-wide`), сітка `head / rail / notice / main / side / actions`; `HudForm` і `HudTabs` самі колонок не задають.

- **Колонки:** на телефоні одна; lg (≥ 1024) — main + side 320px; xl (≥ 1280) — rail 208px / main / side 360px, від 1600 side 400px. Rail — це `HudTabs` у режимі `rail`; `data-rail-from="lg"` на списку табів піднімає rail (200px) уже з lg. Без `side` main займає колонки 2–3.
- **Широка вкладка:** `data-wide-tab="true"` ховає side і розтягує панель на main + side.
- **Дії (`actions`):** з lg — рядок у шапці (колонка 3 / 2), якщо немає side або відкрита широка вкладка; зі side — sticky у колонці дій (`top: var(--shell-header-h)`); нижче lg — липка нижня смуга на всю ширину (рядок сітки 72px, safe-area).
- **Phone-поля:** 16px бокові поля належать `.hud-form-wide` (`max-sm:padding-inline`); внутрішні `HudForm`/`HudTabs` на телефоні свого `px` не додають (`[.hud-form-wide_&]:max-sm:px-0`).
- **Меню та вибір:** `HudFormMenu` — меню «⋯» (`header.menu`), пункт `tone: 'danger'` з `confirm` іде через `useConfirm`; `HudSegmented` — radiogroup із чіпів (roving-tabindex, `useRovingIndex`) для коротких enum-полів.
- **Рамкова розкладка (`flat`):** `HudFormPage flat` прибирає орнамент і малює одну рамну панель — rail | поля | превʼю з вертикальними роздільниками від xl (`.hud-form-flat` у `hud.css`); вкладкам форми додається `tabStyles.content: 'hud-form-panel'`. Превʼю в колонці side — `components/common/entity/EntityPreviewCard` (орнаментна картка: портрет, eyebrow, назва, бейдж, тіло, футер) без доменних типів; доменні обгортки — `components/spells/form/preview/` (`SpellFormPreview` → `SpellPreviewCard`, відкладене значення форми) і `components/units/form/preview/UnitPreviewCard`. Форми закляття, юніта, раси, класу, бекграунду, риси, артефакта й карʼєри WFRP на `flat` (обгортки: `components/{races,feats}/preview/`, `components/artifacts/ArtifactPreviewCard`, `systems/d20/ui/content/{classes,backgrounds}/*PreviewCard`, `systems/wfrp/ui/careers/CareerPreviewCard`).

## Шар `rich-page` і профіль юніта

`components/rich-page` — нейтральний редактор/рідер сторінки (`RichPageBook`, `RichPageEditor`, `RichPageGallery`, таблиці, `facts/FactsEditor`) без доменних типів; доменні шари (`components/world/location`, `components/units`) лише композують його. Сторінка юніта `/dm/units/[unitId]` (вʼю-модель `lib/utils/units/page-model.ts`, хук `useUnitPage`) показує профіль (lore, факти, галерея) через `rich-page`; редагується в `components/units/form/UnitProfileEditor` на `/edit` з `useUnitProfileDraft`.

## Утиліти `.ds-*`

У `hud.css`: поверхні `ds-panel`/`ds-inset`/`ds-raised`, `ds-interactive` (transition), а також контейнерні сітки форм: `ds-fields` (авто-колонки від 15rem; `ds-fields--num` — від 7rem для числових), `ds-span` (на всю ширину сітки), `ds-list-grid` (1 колонка, 2 від ширини контейнера 52rem), `ds-setting-rows` (рядки налаштувань з роздільниками, перемикач/поле справа). Працюють від контейнера (`container-type` на main), а не від вʼюпорта. Тест — `components/hud/__tests__/ds-utilities.test.ts`.

## Шапка оболонки

`HudShellHeader` (`components/hud/shell`) — єдина рамка шапки (кнопка меню, breadcrumb, дії) для ігрової оболонки `GameShell` і класичного `components/layout/Header`. `--shell-header-h` (дефолт 57px) оголошено в `:root` у `hud.css`; sticky-елементи під шапкою (rail, side, дії, `ReferenceLayout`) рахують `top` від нього. `SheetLayout` перевизначає його на хості аркуша реальною висотою `header.sticky` (ResizeObserver) і знімає при демонтажі; `--sheet-actions-h` (48px, 0 без дій) — висота липкої панелі дій аркуша, від якої відраховують липкі таби.

## Рух і стани дій

Токени руху — `app/motion.css` (`--motion-fast/base/slow`, `--ease-out`, глобальний `prefers-reduced-motion`); діалоги, випадні меню, popover, акордеон мають `animate-in/out`, шторка (`SideSheet`) і `Disclosure` — через `motion.css` (`motion-sheet-in`, `motion-expand`). Стан збереження: `useSaveStatus` (`track(fn)` → idle/saving/saved/error, «Збережено» ~2 с) + `SaveButton` (`components/ui/save-button.tsx`, disabled без змін). `usePendingSaveStatus({isPending, failed})` дає той самий статус для react-query-мутацій (BattlePlanEditor, пароль); `track` вважає `false` помилкою. `ActionsMenu` і `HudFormMenu` з одним пунктом малюють видиму кнопку, а не «⋯». Зникнення рядка після видалення — клас `motion-leave` + `data-leaving`, прапор і відкладене `router.refresh` дає `useFadeOut` (`lib/hooks/common`, `FADE_OUT_MS` 250; `useDeleteBattleCard` → BattleRow/BattleCard/ActiveBattleBanner). `useLibraryList` (мапи, риси) віддає `leavingIds` (`useLeavingIds`), `HudCard`/`CatalogRow` мають проп `leaving`: картка згасає одразу після підтвердження й повертається при помилці. `RulesUnsavedStrip` тримає статус «Збережено» після збереження; `useTimeZoneSetting` віддає `SaveStatus` (текстовий статус на preferences, без кнопки).

### Fade-out при видаленні

Картка згасає одразу після підтвердження й повертається, якщо видалення впало. Прапор — `data-leaving="true"` на елементі з класом `motion-leave` (`app/motion.css`, у reduced-motion анімації немає). Що брати:

- `whileLeaving(setLeaving, task)` (`lib/hooks/common/useLeavingIds.ts`) — база: вмикає прапор, виконує `task`, при помилці знімає прапор і кидає помилку далі. При успіху прапор лишається (рядок зникне після інвалідації списку).
- `useLeavingIds()` — для списків: `{ ids, leave, restore, guard(id, task) }`; `guard` = `whileLeaving` для одного id. Використовуй `guard(id, () => remove.mutateAsync(id)).catch(() => {})`, а не `mutate(id, { onError })`: колбек `mutate` спрацьовує лише для останнього виклику, тож при двох паралельних видаленнях перша картка лишилась би згаслою. Приклади: `useUnitsList`, `useRacesList`, `useDmCharactersPage`, `useLibraryList` (мапи, риси, артефакти, навички).
- `useFadeOut()` (`lib/hooks/common`, `FADE_OUT_MS` 250) — для одиночної картки, яка після fade ще й виконує дію (`router.refresh`, `onRemoved`): `{ leaving, fade(then), restore }`. Приклади: `useDeleteBattleCard`, `DeckCard`.
- Картки/рядки (`HudCard`, `CatalogRow`, `DeckCard` тощо) отримують проп `leaving` і ставлять `data-leaving` + `motion-leave`.

Не охоплено: `useDeleteCampaignCard` має власний `CARD_FADE_MS`.

## Картки списків юнітів і заклинань

Портрет картки — `LIST_PORTRAIT_CLASS` (`aspect-[3/4] min-h-0 self-start`, `EntityPortrait.tsx`): однакова рамка в усіх картках, не тягнеться за висотою тексту. Нижче контейнерного брейкпойнта `@md` заголовок (`UnitCardHeader`, шапка `SpellCard`) займає повний рядок над портретом і тілом, від `@md` — колонка поруч із портретом; розмір заголовка `text-lg @md:text-xl @3xl:text-2xl`.

## Док дзвінка (слоти)

Поверхня реєструє DOM-слот через `useCallDockSlot(variant)` (ref-колбек; `'none'` реєструється без елемента), а док порталиться в останній слот. Варіанти: `page`, `battle`, `showConsole`, `showStage`, `none` (лише плитка `CallToolTile`, без тайлів). Додаючи поверхню — реєструй слот і не імпортуй LiveKit: `components/call/room/*` вантажиться через `next/dynamic`. Деталі — [call.md](call.md).

## Допущене й відкладене

- Цикли на рівні тек: `characters` ↔ `character-profile` (один домен «персонаж»), (цикл `spells` ↔ `battle/fx` зник: FX у `components/fx`). Файлові цикли — лише з `ratchets/import-cycles-baseline.json` (`pnpm cycles`).
- Ч23: сторінки видів контенту модулів (`classes`, `backgrounds`, `skills`, `skill-trees`, `main-skills`, `artifact-sets`) живуть у `systems/<id>/ui/content` і підключені слотом `SystemUi.dmPages` (`view`: list/new/edit, `data` з серверного prefetch); `app/**/page.tsx` рендерять `SystemDmPage`, 404 дає `dmSectionLayout`. Мораль-FX — `SystemUi.fx.dice` (джерела кубиків, конкатенація модулів) і `SystemUi.fx.badges` (підписи бейджів, `TextRef`), типи в `lib/utils/battle/fx/system-dice.ts`, `systems/morale/ui/fx`. `lib/__tests__/props-budget.test.ts` + `ratchets/props-budget-exempt.json`: > 7 пропсів лише спадає (регенерація `pnpm exec tsx scripts/shared/props-budget.ts --write`).
- Відкладено: бейдж «raincloud −N мораль» лишився в `badge-labels.ts` (спільний набір `FxBadgeKey`); `main-skills` не в `SystemMeta.dmSections` (гейт через layout `skill-trees`).
- Ч6: екран бою — `components/battle/scene/{layout,drawers,banners}`, `turn/dock`, `map/bubble`, `participants/hero`; усе в зоні L3 `battle`, іконки дії — `components/hud/icons/battle`; детальна модель сцени — [battle.md](battle.md#сцена-бою-ч6).
- Текст сцени шоу (`components/show/face/show-stage.css`) масштабується через `clamp(…, N cqw, …)` на контейнері `.show-stage` — затверджений власником виняток зі шкали типів DS (розміри > 40px). Колір тексту сцени — `--stage-ink`/`--stage-ink-muted` (світлі, не залежать від палітри; сцена завжди на темному `--palette-art-shadow`), не `hud-ink`/`hud-bone`.
