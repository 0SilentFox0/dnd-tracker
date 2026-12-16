# Виправлення UX Art-режиму і створення карти — План

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Кроки з чекбоксами `- [ ]`.

**Goal:** закрити знахідки аудиту S2 (H1–H6, M1–M7, L1–L7, нелогічні селекти/перемикачі) у кроці «Карта» setup бою, бібліотеці карт і Art-редакторі.

**Architecture:** жодної нової підсистеми: (1) спільний компонент вкладок інструментів замість двох майже однакових копій (`BattleMapSidebar` / `EditorSidebar`), (2) перегрупування секцій через `GROUPS` + i18n, без зміни моделі даних, (3) точкові виправлення стану/підписів. Все під дію ESLint-шарів: компоненти не ходять у `lib/api`, логіка в хуках.

**Tech Stack:** Next.js 16 / React 19, next-intl (`messages/{uk,en}`), Vitest (happy-dom для UI), TanStack Query хуки в `lib/hooks/battle-maps`.

**Spec:** `docs/superpowers/research/2026-12-14-art-ux-audit/report.md` (скріни `screens/NN-*.jpg`; номери H/M/L нижче — звідти). Координація: `docs/superpowers/plans/2026-12-14-map-ux-polish-plan.md` (сесія S5, гілка `fix/map-art-ux-findings`, worktree `../dnd-tracker-s5`, Sonnet).

## Global Constraints
- Нові тексти лише через `messages/uk/*.json` **і** `messages/en/*.json` (Cyrillic у коді заборонено ESLint); тести перевіряють ключі.
- Коментарі мінімальні, англійською; кирилицю в коментарях не додавати (ratchet).
- Компоненти не імпортують `@/lib/api/*`, не викликають `fetch`; ключі query — фабрики в `keys.ts`.
- Reuse-before-write: перш ніж створювати примітив — пошук у `components/common`, `components/ui`, `components/hud`, `lib/hooks/common`; S3 заповнює «Створені спільні примітиви» в журналі (`.superpowers/coord/2026-12-14-polish.md`) — прочитати перед Task 1 і Task 4 (кнопки зі станами, анімації).
- Egress — жорстке обмеження: жодних нових опитувань; зображення лише через `next/image`.
- Тести: `pnpm test:related <файли>` / `pnpm test:changed`; eslint по торкнутих файлах (`pnpm exec eslint --fix …`); повний `pnpm test:run` один раз перед мерджем; не запускати ваткі задачі паралельно (`ps` перед запуском).
- Мердж лише в локальний `main`, без push (push — лише «так» власника).
- Живу перевірку робити в кінці (Task 9) за `docs`-правилом: `next start` на prodcopy + Chrome, акаунти з пам'яті; **не** `next dev`.

## Review Focus
- Порожня/свіжа карта: жодних «застарілих» попереджень і галочки «Карта ✓» до першої дії користувача (тести Task 2, 7).
- Карта без арту / з артом / hex-сітка: перегрупування не повинно втратити жодного інструмента (тест на повний набір секцій у кожному режимі — Task 5).
- Режим лабіринту: секція `look` прихована (`modeActive`), `mode` лишається доступною для вимкнення (Task 5).
- Touch/вузький екран: `edges` disabled (`edgesDesktopOnly`), панель не ламається (Task 4, 5).
- Обидві локалі: ключ у `uk` без пари в `en` ламає тест ключів (Task 1, 5, 6).

---

## Хвилі та порядок
| Хвиля | Задачі | Залежності | Модель |
|---|---|---|---|
| 1 (швидкі перемоги, одна відправка) | T1, T2, T3 | — | Sonnet |
| 2 (структура панелей) | T4 → T5 | T1 | Sonnet |
| 3 (контент і потік) | T6, T7, T8 | T4/T5 | Sonnet |
| 4 | T9 (docs, live, review) | T1–T8 | Sonnet + один Opus-огляд |
| окремо | T10 (розстановка до бою, H6) — спека → план → виконання | D4 | Opus (спека), Sonnet (виконання) |

Оцінка: 3 відправки Sonnet + 1 Opus-огляд; перед стартом нагадати про `/usage`.

## Рішення власника (прийняті 2026-12-14)
- **D1.** Об'єднувати «Вигляд» (setup) і «Арт» (редактор) в одну систему? План лише вирівнює групи й назви (T5); повне злиття — окрема епіка. **Рішення: так, окремою епікою** (у цьому плані лише вирівнювання груп і назв, T5).
- **D2.** Мініатюри в бібліотеці (T8) — додатковий egress; **Рішення: робити**; лише для карт із запеченим артом, lazy, `sizes` ≤ 320 px.
- **D4.** H6 (розстановка до бою) — нова можливість, не правка: робимо окремою гілкою `feat/battle-pre-placement` після хвилі 3, спершу спека (brainstorming). **Рішення: ок**, окрема гілка, не змішувати з UX-виправленнями.
- **D3.** Прибрати «Імпортувати UVTT» з секції «Фон» у setup (лишається в «Як почати» і в панелі «Фон» редактора) — T5. **Рішення: прибрати.**

---

## Task 1: Єдина термінологія й тексти (L-пункти, M3, M7, швидкі перемоги 4–6, 8)

**Files:**
- Modify: `messages/{uk,en}/maps.json` (`create.cols`, `create.rows`, `editor.tiles.undo/redo/save`, нові `confirmDeleteNamed`), `messages/{uk,en}/battleSetup.json`, `messages/{uk,en}/maps.json` секція `generator` (підписи розміру)
- Modify: `components/maps/MapLibraryList.tsx` (підтвердження видалення), `components/maps/CreateMapDialog.tsx`
- Modify: `components/maps/editor/EditorHeader.tsx` (підписи undo/redo/save тайлів)
- Modify: `components/battle/setup/map/shared/MapBackgroundImage.tsx` + `components/common/fields/ImageUpload.tsx` (проп `placeholder`)
- Test: `components/maps/__tests__/MapLibraryList.test.tsx`, `components/maps/editor/__tests__/EditorHeader.test.tsx`

**Decisions:** скрізь «Колонки / Рядки» (як у setup); undo/redo = «Відмінити» / «Повторити» (+ `aria-label`), бо «Скасувати» лишається лише для виходу/відмови; кнопка тайлів = «Зберегти об'єкти» (режим називається «Об'єкти»). Генератор: «Ширина/Висота» → «Колонки/Рядки». Плейсхолдер фону — `https://example.com/map.png` через новий необов'язковий проп `placeholder` у `ImageUpload` (за замовчуванням — як зараз, щоб не зачепити інші екрани).

- [ ] **Step 1: Failing tests.** `MapLibraryList`: після «Видалити» діалог містить назву карти (`getByText(/Pirate Cove/)`); `EditorHeader` у режимі арт: кнопки `getByRole('button', { name: 'Відмінити' })` / `'Повторити'` (rendering з `enableRealIntl()` або мок ключів, як сусідні тести).
- [ ] **Step 2:** `pnpm test:run components/maps` → FAIL.
- [ ] **Step 3: Реалізація.** Ключ `confirmDeleteNamed`: `"Видалити карту «{name}»?"` (uk), en-пара; `MapLibraryList` передає назву вибраної картки у діалог (стан вибраної картки вже є — знайти, де викликається `confirmDelete`). Змінити тексти в обох локалях; додати проп `placeholder?: string` в `ImageUpload` (читає `t('urlPlaceholder')` лише коли не передано).
- [ ] **Step 4:** тести зелені + `pnpm test:related messages` (тест ключів) → PASS.
- [ ] **Step 5: Commit** `fix(maps): unify cols/rows wording, clear undo/redo labels, name map in delete confirm`.

## Task 2: «Застосувати до фону» — завжди на виду; без хибного «Фон застарів» (H3, L7)

**Files:**
- Modify: `lib/hooks/battle-maps/useMapArtSave.ts:45` (`needsBake`)
- Modify: `components/maps/editor/art/ArtPanel.tsx` (`BakeStatus`, кнопки apply/detach ~ рядки 77–255)
- Modify: `components/maps/editor/MapWorkbench.tsx` (aside — місце під закріплений футер, якщо футер у ньому)
- Test: `lib/hooks/battle-maps/__tests__/useMapArtSave.test.tsx`, `components/maps/editor/art/__tests__/ArtPanel.test.tsx`

**Decisions:** панель Арт = скролований вміст + **закріплений нижній футер** (`sticky bottom-0`) з `BakeStatus` і кнопками «Застосувати до фону» / «Від'єднати арт»; повідомлення «застарів» показувати лише коли `art.isDirty` або сцена реально розійшлася з запеченою; свіжа карта (нічого не малювали) — без нього.

- [ ] **Step 1: Failing test (хук).** Фікстура «свіжа карта»: `record.bakedSceneVersion === record.sceneVersion`, `bakedUrl` null, `map.background` null/порожній рядок/дефолт → `needsBake === false`. Окремо: після `art.isDirty` → `true`. Спершу *відтворити причину* на стенді: логнути `record.*` і `map.background` на новій карті (ймовірно, розбіжність `null` vs `''` vs дефолтний фон або версій) і зафіксувати в тесті саме її.
- [ ] **Step 2:** `pnpm test:run lib/hooks/battle-maps/__tests__/useMapArtSave.test.tsx` → FAIL.
- [ ] **Step 3:** виправити порівняння (нормалізація порожніх значень до одного `normalizeBg(v) = v || null`), для `ArtPanel` — футер; кнопки з доступним `aria-live` статусом залишити.
- [ ] **Step 4:** `ArtPanel` тест: `getByRole('button', {name: /Застосувати до фону/})` присутня, коли аrt активний і прокручений вміст не впливає (є в DOM поза списком інструментів); текст «застарів» відсутній у свіжому стані.
- [ ] **Step 5: Commit** `fix(art): sticky bake footer, no stale warning on a fresh map`.

## Task 3: Налаштування інструмента одразу видно (H2)

**Files:**
- Create/Reuse: перевірити `lib/hooks/common` (`useScrollIntoView`/подібне); якщо нема — `lib/hooks/common/useScrollIntoViewOnChange.ts` + barrel
- Modify: `components/maps/editor/art/ArtPanel.tsx`, `LightControls.tsx`, `StampControls.tsx`
- Test: `lib/hooks/common/__tests__/useScrollIntoViewOnChange.test.tsx`

**Interfaces:** `useScrollIntoViewOnChange(dep: unknown, opts?: { block?: ScrollLogicalPosition }): RefObject<HTMLElement | null>` — при зміні `dep` (не на першому рендері) викликає `ref.current?.scrollIntoView?.({ block: 'nearest', behavior: <'auto' якщо prefers-reduced-motion> })`.

- [ ] **Step 1: Failing test:** hook у happy-dom, `scrollIntoView = vi.fn()` на елементі; перший рендер — 0 викликів, зміна `dep` — 1 виклик; з `prefers-reduced-motion` — `behavior: 'auto'`.
- [ ] **Step 2–4:** реалізувати; у `ArtPanel` повісити `ref` на секцію налаштувань активного інструмента (Лампи / Штамп / Підлога) і передати `tool` як `dep`.
- [ ] **Step 5: Commit** `feat(art): scroll tool settings into view on tool change`.

---

## Task 4: Один спільний компонент вкладок інструментів, без «з'їденої» липкої шапки (H1, H5-частково)

**Files:**
- Create: `components/battle/setup/map/shared/MapToolTabs.tsx`
- Modify: `components/battle/setup/map/BattleMapSidebar.tsx` (замінити `TabsList` ~ рядки 107–160), `components/maps/editor/EditorSidebar.tsx` (рядки ~70–110)
- Modify: `components/maps/editor/MapWorkbench.tsx` (aside лишається єдиним скролом)
- Test: `components/battle/setup/map/__tests__/MapToolTabs.test.tsx`; оновити `BattleMapSidebar`/`EditorSidebar` тести

**Interfaces:**
```ts
interface ToolTabGroup {
    key: string;
    label: string;
    items: { id: string; label: string; icon: LucideIcon; disabled?: boolean; title?: string }[];
}
function MapToolTabs(props: {
    groups: ToolTabGroup[];
    active: string;
    onSelect: (id: string) => void;
    ariaLabel: string;
    scrollRoot: RefObject<HTMLElement | null>; // aside, щоб прокрутити нагору
}): JSX.Element
```
Обидві копії (`GROUP_LABEL`, класи тригерів) стають однією; дублікат прибрати.

**Decisions:** повна сітка інструментів **не липка**. Липкий лише тонкий рядок (≈40 px): іконка + назва активного інструмента + кнопка «Інструменти ↑» (`scrollRoot.scrollTo({ top: 0 })`). Висота липкої частини ≤ 48 px. Висота `aside` не перевищує висоту вікна (S1 уже прокручує воркбенч у вигляд — перевірити, що внутрішній скрол лишається єдиним у `lg`).

- [ ] **Step 1: Failing tests:** групи рендеряться з лейблами; `disabled` має `aria-disabled`; клік викликає `onSelect(id)`; липкий рядок показує лейбл активного; клік «Інструменти» викликає `scrollTo({ top: 0 })` (`scrollRoot.current.scrollTo = vi.fn()`).
- [ ] **Step 2–4:** реалізувати; підключити в обидва сайдбари, видалити внутрішній код; i18n-ключ `tools` («Інструменти») у `battleSetup.map` і `maps.editor`.
- [ ] **Step 5: Commit** `refactor(maps): shared MapToolTabs with slim sticky bar instead of a 300px sticky grid`.

## Task 5: Перегрупування секцій і селектів (H5, M1–M2, таблиця «Нелогічні селекти/перемикачі»)

**Files:**
- Modify: `lib/utils/battle/grid/map-sections.ts` (`BATTLE_MAP_SECTIONS`, `stateOf`) + `lib/utils/battle/grid/__tests__/map-sections.test.ts`
- Modify: `components/battle/setup/map/BattleMapSidebar.tsx` (`GROUPS`, `ICONS`, `SectionBody`)
- Modify: `components/battle/setup/map/sections/GridSizeSection.tsx` (прибрати `MapBiomeField`, додати `GridOpacityRow` і блок «Точне калібрування»)
- Create: `components/battle/setup/map/shared/GridOpacityRow.tsx` (виніс `RangeRow` прозорості)
- Modify: `components/battle/setup/map/shared/MapBackgroundImage.tsx` (без слайдера), `MapBackgroundSection.tsx` (для редактора: додає `GridOpacityRow`)
- Modify: `components/maps/editor/EditorSidebar.tsx`, `components/maps/editor/editor-icons.ts` (`panelsFor`, `firstPaint`)
- Modify: `components/maps/editor/art/ArtToolBar.tsx`, `ArtPanel.tsx`, `AmbientControls.tsx`
- Modify: `messages/{uk,en}/battleSetup.json` (`groups`, `panels`, `panelDescription`), `maps.json`
- Test: `BattleMapSidebar.test.tsx`, `map-sections.test.ts`, `ArtToolBar.test.tsx`, `ArtPanel.test.tsx`

**Цільова структура (setup):**
| Група | Секції |
|---|---|
| Карта (`map`) | `grid` («Сітка і розмір»: тип сітки, колонки/рядки, прозорість сітки, розкривний блок «Точне калібрування» = колишня `calibration`), `background`, `margins`, `mode` («Тип карти») |
| Малювання (`draw`) | `cells`, `edges` |
| Середовище (`environment`, ключ уже є в messages) | `look` («Вигляд»: підлога/стіни/лампи), `motion` («Рух води»), селект «Тип місцевості» (біом, з `GridSizeSection`) |
Група `special` видаляється; секція `calibration` зливається в `grid` (id прибрати з `BATTLE_MAP_SECTIONS`, з `ICONS`, з messages).

**Editor:** `cells` переїжджає з «Налаштування мапи» в групу малювання (`firstPaint` = `cells`); Арт-панель: **Атмосфера (тон + темрява) — угорі** (згорнута за замовчуванням, `aria-expanded`), далі «Інструменти арту» у підгрупах: *Малювати* (Підлога, Заливка, Кімната, Стіна, Двері й отвори, Завал), *Стерти* (Стерти підлогу, Стерти стіну), *Світло і декор* (Світло, Штамп); «Вибір штампа» стає вкладеним перемикачем усередині налаштувань «Штамп», не окремою кнопкою; «Розмір пензля» — сегментований ряд `HudToggleChip` 1·2·3 (замість `SelectField`) і показується лише для інструментів, що його використовують (`BRUSH_TOOLS`). Підказка у «Темрява»: «значення для нових боїв» лишається, але підпис — «Початкова темрява нових боїв» (L7).
**UVTT (D3):** `uvtt` проп не рендериться в секції `background` у setup (лишається у `MapQuickStart`/«Як почати»); у редакторі панель «Фон» без змін.

- [ ] **Step 1: Failing tests.**
  - `map-sections`: список секцій без `calibration`, `look` hidden при `modeActive`, `mode` enabled при `hasModes` (існуючі кейси оновити).
  - `BattleMapSidebar`: групи `map/draw/environment` у цьому порядку; біом (`getByLabelText` «Тип місцевості») знаходиться в секції `look`, а не `grid`; у `grid` є слайдер «Прозорість сітки» і розкривний «Точне калібрування»; у `background` слайдера і кнопки UVTT немає.
  - `ArtToolBar`: підгрупи з заголовками; `Розмір пензля` — `role="group"` з трьома кнопками; для інструмента без пензля ряд відсутній.
  - Крайній випадок з Review Focus: hex-карта → `objects` панель відсутня, решта на місці.
- [ ] **Step 2:** `pnpm test:related components/battle/setup/map lib/utils/battle/grid components/maps/editor` → FAIL.
- [ ] **Step 3: Реалізація** за таблицею; кожну секцію переносити так, щоб компонент-тіло лишалося тим самим (міняється тільки куди він вмонтований), щоб не зламати `BattleMapEditor`-хуки.
- [ ] **Step 4:** тести, `pnpm cycles`, eslint на торкнутих → PASS.
- [ ] **Step 5: Commit** (двома: `refactor(map-setup): regroup sections and move misplaced controls`, `refactor(art): group tools, atmosphere first, segmented brush size`).

---

## Task 6: Палітра підлоги/стін у setup: назви, категорії, пошук (M5, L6)

**Files:**
- Read first: `components/battle/map/look/{LookSection,LookPanel,TexturePalette}.tsx`, `components/maps/editor/art/{FloorMaterialPicker,WallMaterialPicker}.tsx` (картки з назвами і категоріями «Усі/Текстури/Ґрунт/Стіни» — **перевикористати**, як `MazeLookDialog`)
- Modify: `components/battle/map/look/LookSection.tsx`, `TexturePalette.tsx`
- Modify: `messages/{uk,en}/battleSetup.json` (підписи)
- Test: `components/battle/map/look/__tests__/*`

**Decisions:** вкладеність 4 рівні → 2: верхній сегмент **Підлога | Стіни | Лампи** (замість «Підлога|Лампи» + «Підлога|Стіни»), під ним сегмент області **Клітинка | Зона | Вся карта** (лише для підлоги), далі палітра з пошуком і категоріями; кожна плитка має підпис і `title`. Скидання («Скинути») — окремий вторинний пункт.

- [ ] **Step 1: Failing tests:** `LookSection` рендерить три верхні вкладки; плитка має доступну назву (`getByRole('button', {name: /Цегляна підлога/})`); пошук фільтрує; область видима лише в «Підлога».
- [ ] **Step 2–4:** реалізація через існуючі `FloorMaterialPicker`/`WallMaterialPicker` (адаптер пропсів, без копіювання).
- [ ] **Step 5: Commit** `feat(map-look): named, searchable floor/wall palette with a flatter tab structure`.

## Task 7: Крок «Карта» — потік вибору джерела й генератор (L1, L2, L3, M3, M4)

**Files:**
- Modify: `components/battle/setup/map/BattleMapStep.tsx`, `MapSourceChoice.tsx`, `MapQuickStart.tsx`
- Modify: `components/battle/setup/map/GeneratorWorkbench.tsx`, `components/battle/map/panels/generator/{GeneratorPanel,GeneratorFields}.tsx`
- Modify: `lib/hooks/battles/*` (де рахується `✓ cols×rows` у вкладці — знайти за ключем `Карта ✓`)
- Modify: `messages/{uk,en}/battleSetup.json`, `maps.json`
- Test: `components/battle/setup/map/__tests__/BattleMapStep.test.tsx`, `GeneratorWorkbench.test.tsx`

**Decisions:**
- Стан «Без мапи» не дублює кнопки «Своя / З бібліотеки» (вони вже вкладками) — лишити один спосіб; текст-пояснення лишається.
- «✓ 20×12» на вкладці «Карта» показується лише коли карта **осмислена** (є завантажений фон/намальовані клітинки/згенерована/з бібліотеки), а не одразу після вибору «Своя».
- Оверлей «Як почати» зникає після першої дії і не закриває карту з фоном (кнопка «×»/згорнути; відновлюється через «Як почати» в панелі).
- Генератор: ширина/висота за замовчуванням = поточний розмір карти (не 30×30); «Село» disabled → залишити видимою причину поряд (`aria-describedby` + один рядок під кнопкою «Село» зі словами «потрібна дорога й біом з поселеннями»), без сірого дрібного тексту; панель генератора лишає вгорі видимий рядок «Назад до інструментів».

- [ ] **Step 1: Failing tests:** після вибору «Своя» на порожній карті у вкладці немає `✓`; після завантаження фону — є; генератор відкривається з `cols/rows` поточної карти; кнопка «Село» має `aria-describedby`.
- [ ] **Step 2–4:** реалізація; не змінювати контракт `useBattleMapEditor`, лише похідний прапорець `isMeaningful`.
- [ ] **Step 5: Commit** `fix(map-step): no false 'done' tick, no duplicate source buttons, generator defaults to map size`.

## Task 8: Мініатюри в бібліотеці карт (M6) — рішення D2 прийнято

**Files:**
- Modify: `components/maps/MapLibraryList.tsx`, картка карти (знайти в `components/maps/`)
- Modify: `types/battle-maps.ts` (поле `thumbnailUrl?: string | null` у рядку списку, якщо ще немає)
- Modify: сервер списку (`app/api/campaigns/[id]/maps/route.ts` та хелпер) — повертати `bakedUrl` лише для карт з артом
- Test: тест картки (з/без мініатюри), тест маршруту

**Decisions:** `next/image` з `sizes="(max-width: 640px) 100vw, 320px"`, `loading="lazy"`, фіксований `aspect-ratio`; без картинки — поточний вигляд. Жодних додаткових опитувань; поле приїздить у вже наявному запиті списку.

- [ ] **Step 1–4:** TDD на картку (рендер `img` лише якщо `thumbnailUrl`); маршрут — тест, що `bakedUrl` не віддається для карт без арту.
- [ ] **Step 5: Commit** `feat(maps): baked-art thumbnails on library cards`.

---

## Task 9: Документи, live-перевірка, огляд (завершення гілки)

- [ ] **Step 1:** `docs/architecture/map-modes.md` — оновити розділи про setup-секції (групи `map/draw/environment`, злиття `calibration` у `grid`, спільний `MapToolTabs`) і Art-редактор (підгрупи, закріплений футер); `docs/STATUS.md` — рядок про цю гілку.
- [ ] **Step 2:** `lib/onboarding/whats-new.ts` + `messages/*/whatsNew.json` (`whatsNew.<id>`): «Нова структура панелі інструментів карти» (uk+en); у `help`-статтях, що згадують «Особливе»/«Калібрування» як окремі інструменти, оновити назви (grep `messages/*/help.json`).
- [ ] **Step 3:** `/simplify` по diff гілки (1–2 агенти); повний `pnpm test:run` один раз, `pnpm cycles`, ratchet-тести.
- [ ] **Step 4: Live (Sonnet-субагент, `next start` на prodcopy, Chrome залогінений як DM):** пройти чеклист: (a) setup→Карта→Своя: три групи інструментів, біом у «Середовище», прозорість у «Сітка», калібрування розкривається; (b) палітра: назви, пошук, 2 рівні; (c) генератор стартує з розміру карти; ✓ з'являється після дії; (d) бібліотека: діалог видалення з назвою, мініатюри; (e) редактор Арт: Атмосфера вгорі, футер «Застосувати до фону» видно без скролу, «Світло»/«Штамп» показують налаштування, «Відмінити/Повторити», розмір пензля сегментами; (f) один скрол на desktop і phone (setup). Тестову карту створити й видалити. Результат — короткий pass/fail з 3–5 скрінами (scale ≤ 0.6).
- [ ] **Step 5:** один Opus-огляд цілої гілки; після виправлень — мердж у локальний `main`, прибрати worktree; рядок у журналі S5 (зроблено/лишилось/коміт).

---

## Task 10: Розстановка учасників до початку бою (H6) — окрема епіка

Не входить до гілки `fix/map-art-ux-findings`: це нова можливість із зачепленням моделі й сервера. Тут — лише рамка для спеки.

**Спочатку прочитати (reuse-before-write):** `docs/architecture/battle.md` (розділ про мапу/розстановку, `withPlacement`), `components/battle/map/panels/palette/palette-groups.tsx` + `palette-tools.ts` (`place`, `scene.placement`), `lib/utils/battle/modes/maze/{placement,setup,start}.ts` (лабіринт уже має розстановку на старті — зразок), `lib/server/battles/` мутація старту бою, `components/battle/setup/form/BattleSetupForm.tsx` (вкладки `BATTLE_FORM_TAB`), `lib/hooks/battles/setup`.

**Питання для спеки (brainstorming):**
1. Де живе початкова розстановка: нова вкладка «Розстановка» між «Карта» і «План бою» чи блок у вкладці «Карта» після вибору карти (потрібен готовий список учасників і карта, тож не раніше за обидві)?
2. Модель даних: позиції в чернетці бою (`battles` до старту, у `map`/окреме поле) і перенесення в `battle_map_state` на старті; зміни схеми лише expand-only, RLS на нові таблиці.
3. Що робить авто-розстановка зараз і чи лишається вона як «Розставити автоматично» (сторони по протилежних краях/зонах), з ручним перетягуванням поверх.
4. Зони старту (опційно): прямокутники «партія / вороги» на карті.
5. Приватність (`participant-privacy-scope.md`): гравці не бачать позицій ворогів до старту/до видимості.
6. Той самий компонент розстановки для бою й для setup (одне джерело правди з `place`), без дублювання логіки.

**Мінімальний обсяг v1 (рекомендація):** вкладка «Розстановка» з мапою (read-only art/фон), список нерозміщених учасників, перетягування/клік-розміщення, «Розставити автоматично», збереження в чернетці, при старті бою позиції застосовуються без зміни правил руху/видимості; клавіатурний шлях для клітинки. Тести: чиста розстановка (`lib/utils/battle/…/placement`), хук чернетки, мутація старту (позиції перенесено, ворожі приховані для гравців), компонент вкладки.

- [ ] **Step 1:** `superpowers:brainstorming` → спека `docs/superpowers/specs/2026-12-1x-battle-pre-placement-design.md`.
- [ ] **Step 2:** `superpowers:writing-plans` → окремий план; виконання Sonnet, огляд Opus.

## Self-Review
- **Покриття знахідок:** H1→T4; H2→T3; H3→T2; H4→T1 (підписи) + T5 (undo/redo лише для арт-режиму); H5→T5; M1–M2→T5/D1 (вирівнювання, повне злиття поза планом); M3→T1+T7; M4→T7; M5→T6; M6→T8; M7→T1; L1–L3→T7, L3 (плейсхолдер)→T1; L4 (контраст підзаголовка)→поза планом, дрібне: додати в T4 як токен `text-hud-muted`→`text-hud-ink/80` для `panelDescription` (виконавцю — одна зміна класу в `MapToolTabs`/сайдбарах); L5 (заголовок секції повторює інструмент)→T5: прибрати внутрішній `<Label>` «Малювання клітинок/стін і грат» у `MapCellToolsSection`/`EdgesSection`; L6→T6; L7→T5. Таблиця «Нелогічні»: тип місцевості, прозорість сітки, UVTT, калібрування (T5), розмір (T1+T7), «Лабіринт»/«Режим»→«Тип карти» (T5), «Рух»→«Середовище» (T5), тон/атмосфера→угорі арт-панелі (T5), «Час доби»/«Тон» — термін «Атмосфера» в генераторі (T7: перейменувати підпис «Час доби» → «Атмосфера» і значення День/Сутінки/Ніч лишити), «Згенерувати місцевість» (лишається в обох місцях; T7 робить поведінку однаковою), «Розмір пензля»/«Вибір штампа»/«Клітинки» (T5), «Об'єкти/Арт» режими з підписаним збереженням (T1: «Зберегти об'єкти»).
- **H6** → Task 10 (окрема епіка, спека першою).
- **Плейсхолдери:** немає «TBD»; місця «знайти за ключем» вказують конкретний рядок пошуку.
- **Типи:** `ToolTabGroup`/`MapToolTabs` (T4) використовуються в T5 за тими ж іменами; `useScrollIntoViewOnChange` (T3) — лише в Art-компонентах.
- **Ризики:** T5 — найбільший (видалення секції `calibration`: перевірити всі `BattleMapSection` switch-і та збережені в localStorage активні секції → fallback на `grid`); T4 впливає на два екрани одночасно (обидва тести оновити в одному коміті).
