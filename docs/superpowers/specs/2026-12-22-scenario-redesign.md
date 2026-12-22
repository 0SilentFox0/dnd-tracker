# Сценарій: редизайн читання і редагування («Рукопис за пультом», 2026-12-22)

Повний редизайн сторінки сцени `/dm/scenario/[pageId]` (читання DM, гра, редактор) і читання гравця (розділи героя в профілі). Прототип: `scratchpad/scenario-redesign/prototype.html` (поза репо, див. звіт).

**Будується на** [D-C](../../archive/superpowers/specs/2026-11-26-show-and-scenario-wide-redesign.md), частина 2 (не реалізована; частина 1 «Показ» — так, `components/show/stage/rail/*`). Рішення власника з D-C лишаються в силі: (3) від 1600 px панель показу — права колонка за замовчуванням, нижче — нижня панель; (4) активний стан у книзі — золото; (5) на 2560 кегль ~21 px. Рішення «Прив'язки рядка над текстом рядка» (Scenario play UI) теж не переглядаємо. Ця спека **замінює** розділ 2.2 D-C (сторінка сцени); 2.3 (індекс) і 2.4 (граф) D-C лишаються як є і в обсяг не входять.

**Не змінюються:** модель і API сценарію, `useScenarioPlay`/`useScenarioEditSession`/`useScenarioDraft`, `ShowCommand`/Pusher, рендер rich-text (вузли/марки), секрети (стрип на сервері, `lib/utils/scenario/doc.ts`), «Зіграно»/розкриття (`reveal.ts`), версії, AI-пропозиції, конспекти, граф. Лише компонування, стилі, кілька презентаційних компонентів і один хук налаштувань читання.

## 1. Що беремо з референсів

Власник (2026-12-22): візуальна атмосфера референсів важливіша за правила «без декоративних фонів» і «золото лише для змісту». **На цьому екрані обидва правила не діють.** Беремо майже все з обох референсів:

| «Echoes…» (щільний пульт) | «Ashenwood» (книга) |
|---|---|
| ліва зона: розділи сцени `5.1…5.6` з іконками й статусами (✓ зіграно, ● на екрані); кольорові блоки з підписом («Відчуття Айвен» — іржавий, «Діалог героїв» — синій); інлайн-згадки підкресленим посиланням; нотатки DM колонкою поруч (≥1560) або карткою під рядком; рядок статусів («Пішли · зіграно», «Бій завершено»); права зона з вкладками **Медіа / Бій / Локація** і «Швидкими діями»; темний фон-силует (гори, замок, ліс) | банер-ілюстрація сцени (зі слайда сцени) з затемненням донизу й vignette; бейдж «Глава 5 · Розділ 1» у гранованій рамці поверх краю банера; великий серифний заголовок з орнаментною лінією й зіркою; велика буквиця в подвійній золотій рамці; врізка-підказка з компасом; список сцен із мініатюрами, «Глава n · хв» і золотою рамкою активної; слайди з великим прев'ю, стрічкою мініатюр і «Змінити слайд»; плеєр з обкладинкою, керуванням і списком треків; кнопки Aa / тема / на весь екран на банері; «Швидкі дії: Наступний розділ / Нотатка / Кидок» і «● Сесія триває 00:12:34» (у правому сайдбарі) |

Відкидаємо (рішення власника 2026-12-22): **нижній док повністю** — усе його керування переїжджає в правий сайдбар; червону кнопку звуку (стає нейтральною іконкою); дублювання керування музикою й слайдом у центрі; «End Session» на сторінці сцени (сесія керується з дашборда, тут лише статус).

**Чому таке поєднання.** Центр — книга з атмосферою Ashenwood (банер, бейдж, буквиця, серифний текст ≤68ch). Краї — щільний пульт Echoes. Обидві частини в одній глибокій темній теплій палітрі з золотом.

## 2. Візуальна мова

- **Шрифти:** читання й заголовки — `--font-scenario-serif` (Alegreya, вже self-hosted). UI зон і тегів блоків — `--font-scenario-sans`. Нових шрифтів немає.
- **Кегль читання** — налаштування «Aa»: S 17 / M 19 (дефолт) / L 21 / XL 23 px; ≥2200 px дефолт L (рішення 5). Інтерліньяж 1.68; заголовок розділу 40 px (≤640 — 27 px).
- **Палітра:** глибока темна тепла (сторінка `#0a0807`, панелі з градієнтом `#1e1812 → #100c0a` і золотою рамкою 1 px `rgba(214,178,110,.2)`), золото `#d6b26e / #f0cf85` для рамок, активних станів, бейджа, буквиці й іконок. Світла тема — пергамент (`#e7dcc6`, панелі `#faf5ea`, золото `#8a6420`). Значення лягають у нові змінні `.scenario-desk` (`--sd-*`) у `scenario-book.css` з мапінгом на `--hud-*` палітри, щоб працювали tavern/parchment та інші палітри. Контраст тексту ≥ 4.5:1 обов'язковий.
- **Атмосфера:** фон сторінки — статичний SVG-силует (гори й замок зверху, ліс знизу, прозорість 0.85 / 0.45 у світлій), один на екран, без зображень-файлів. Банер сцени ніколи не порожній — див. §2.1.
- **Орнаменти** (прості inline-SVG у `components/scenario/desk/ornaments.tsx`): рамка бейджа (гранована, подвійний контур), рамка буквиці (подвійна з кутами), роздільник «лінія — зірка — лінія», компас врізки-підказки.
- **Червоного акценту немає.** «Читати вголос» — золота мітка ◆; «зараз на екрані» — золота крапка. Червоне — лише для помилок і деструктивних дій. **Секрет** — `--shade` (фіолет), фон-підсвітка, штрихове підкреслення, замок і tooltip «Лише для DM».
- **Поверхні:** панелі з градієнтом, золотою рамкою 1 px, радіус 14 px і глибокою тінню. Банерні кнопки — скло (`backdrop-filter: blur(6px)`, лише поверх банера).
- **Рух:** зміна вкладки — fade 150 ms; шухляди — slide 200 ms; активна сцена — м'яке золоте світіння без анімації; `prefers-reduced-motion` — без анімацій.

### 2.1 Банер сцени і дефолтний банер

**Фолбек (чиста функція `sceneCover(page, deck)` у `lib/utils/scenario/cover.ts` + тест):** обкладинка сцени (`content.cover`, див. питання 1) → перше зображення першого рядка зі слайдом (`row.slide`) → дефолтний банер `public/scenario/default-banner.webp`. Порожнього стану немає.

- **Файли (вже в репо, від власника):** `public/scenario/default-banner.webp` — 2400×800, 95 КБ (темний ліс і гори на заході, замок із селом праворуч ≈62–68 % ширини, туман унизу по центру, ялини по краях); `public/scenario/default-thumb.webp` — 480×480, 12 КБ, кроп по замку, для списку сцен. Обкладинки зі слайдів у списку — `next/image` `sizes="66px"`, `object-fit: cover`, `object-position: center 60%`.
- **Рендер:** `SceneBanner` через `next/image` (`fill`, `sizes="(max-width: 860px) 100vw, 60vw"`, `object-fit: cover`); `priority` лише на сторінці сцени (читання/редагування), у списках — lazy. `object-position`: для дефолтного банера `62% 42%` (на вузьких кропах лишається замок), для слайдів і власної обкладинки — `center 40%`. Плейсхолдера немає: дефолтний файл є завжди.
- **Safe-zone:** центр унизу (середні 50 % ширини, нижні 45 % висоти) — під бейдж глави й заголовок; у дефолтному кадрі там туман і луг, тож нічого не перекривається. Замок і село (≈55–70 % ширини, 30–60 % висоти) лишаються видимими над заголовком на ≥1100; на phone кроп `62% 42%` тримає замок у кадрі. Ліва третина — крони й стовбури, можуть обрізатися. Верхній правий кут — під скляні кнопки Aa / тема / весь екран (там небо, контраст кнопкам дає скляна підкладка). Для власних обкладинок діє те саме правило: важливе — у верхніх 55 %, без тексту.
- **Оверлеї:** знизу градієнт у колір панелі (темна: 0 → 100 % від 45 % висоти; світла: той самий банер, градієнт у пергамент і на 30 % слабше затемнення) + radial vignette 0.55 (світла 0.35); зверху 25 % легке затемнення під кнопки. Контраст заголовка ≥ 4.5:1 забезпечує градієнт, а не сам банер.
- **A11y:** дефолтний банер і банер зі слайда — декоративні (`alt=""`, `aria-hidden`), бо назва сцени є в `h1`; власна обкладинка сцени — `alt` = назва сцени (i18n `scenarioDesk.banner.alt` з `{title}`).

## 3. Лейаут: три зони (без нижньої панелі)

Оболонка `.scenario-desk`: рейка кампанії 60 px | сцени | центр | контекст, атмосферний фон. **Нижньої панелі немає** (рішення власника 2026-12-22). **Відхилення від D-C (рішення 3):** права зона видима вже від 1100 px, а не від 1600, як в обох референсах.

```
desktop ≥1100 (1280 — опорна; ≥1560 нотатки DM — колонкою 300 поруч із текстом)
┌rail┬ хлібні крихти: Кампанія › Сценарій › Прикордоння Іроллану                     ✎ 🎁 🔔 ? ◯ ┐
│ ⚔  ├ СЦЕНИ 248 ─────┬ ЦЕНТР ──────────────────────────────┬ КОНТЕКСТ 300 ──────────────┤
│ 📖 │ ← До кампанії   │ ▓▓▓ банер сцени ▓▓▓      [Aa][☀][⛶] │ ● Сесія 00:12:34       👥4  │
│ 🗺 │ ▣ 4. Застава ✓  │   ⟨ Глава 5 · Розділ 1 ⟩            │ [→ Далі: 5.2] [⚔ Почати бій]│
│ ♪  │ ▣ 5. Прикордоння│   Кордон Іроллану: ліс, що пам'ятає │ [🎲 Кидок]    [✎ Нотатка]   │
│    │   5.1 Кордон ◂  │   ───── ✦ ─────                     │ [Медіа][Бій][Локація]       │
│    │   5.2 … ✓ …     │   [✓ Зіграно]                       │ Слайди: прев'ю, ‹ 1/5 ›,    │
│    │ ▣ 6. Столиця    │   [К] буквиця · текст вголос        │   стрічка, [Змінити][+]     │
│    │ ▣ 7. Табір      │   блоки, нотатки DM, підказка       │ Музика: гучність, плеєр,    │
│    │                 │                                     │   [🔇]━━━ гучність, треки   │
└────┴─────────────────┴─────────────────────────────────────┴─────────────────────────────┘
tablet 861–1099: сцени | центр; контекст — шухляда справа (кнопка ▯ у шапці)
phone ≤860 / 390: лише центр (банер 190 px); сцени — шухляда зліва (☰); контекст — шухляда (▯ у шапці);
  навігація розділами ‹ 5.1 / 5.6 › — у шапці сцени поруч із «Зіграно»; рейка кампанії прихована
```

- **Ліва зона «Сцени»** (`SceneChapters`, еволюція `ScenarioToc`): «← До кампанії», заголовок «Сцени» і арка, картки сцен (мініатюра 66×50 з банера сцени, назва серифом, «Глава n · m розділів/хв», статус ✓ зіграно / «чернетка»). Активна сцена — золота рамка зі світінням, під нею розділи `5.1…` з `SectionIcon`, назвою, ✓ (закреслено приглушено) і золотою крапкою «зараз на екрані». У редакторі — ручки `⋮⋮`, «+ Розділ», «Додати главу».
- **Центр:** банер (280 px; 320 на ≥1560; 190 на phone) з градієнтом донизу, на ньому скляні кнопки Aa / тема / на весь екран. Бейдж глави в рамці накладається на низ банера, далі заголовок 40 px, роздільник із зіркою, «Зіграно» (і `‹ 5.1 / 5.6 ›` на ≤860). Текст: мітка «◆ Читати вголос», буквиця в рамці, курсив; блоки (`hero` → «Відчуття», `choice` → «Діалог»), нотатки DM, врізка-підказка (`goal`) з компасом, рядок статусів (зіграно, бій, маркер). Прив'язки рядка (`RowPlayControls`) лишаються над текстом — це прив'язки, а не дубль транспорту.
- **Правий сайдбар «Контекст»** (`SceneContextPanel`, лише DM) — єдине місце керування грою:
  - **Шапка:** «● Сесія триває hh:mm:ss» (`useActiveSession`, без кнопки завершення), гравці онлайн.
  - **Швидкі дії** (сітка 2×2): «Далі: 5.2» (`J`), «Почати бій» (бій поточного рядка/розділу), «Кидок» (`components/dice`), «Нотатка» (нотатка до сесії).
  - **Вкладки `HudTabs`:** **Медіа** — «Слайди»: велике прев'ю, `‹ n/m ›`, стрічка мініатюр колоди сцени, «Змінити слайд», «+» (дані й команди з `ShowControlRail`/`ShowDeckStrip`, хоткеї `← → B N`); «Музика»: зліва від повзунка гучності — іконка **звук / без звуку для гравців** (`useShowAudioHost`, нейтральна, `aria-pressed`, tooltip «Звук для гравців · M»), далі обкладинка, керування, список треків і вибір музики (`AudioDock`). **Бій** — бої сцени (`useScenarioIndex`), стан і склад, «Відкрити бій». **Локація** — маркер сцени з мініатюрою мапи, «Показати гравцям» (`ShowWorldControls`).
  - Сутності сцени, конспект і AI — у меню «⋯» шапки сторінки як шухляда.
  - <1100 px сайдбар цілком стає шухлядою (`SideSheet` справа; на phone — на всю ширину), нижнього дока немає ніде.

## 4. Режим ЧИТАННЯ

### 4.1 DM (підготовка і гра)
- Без гри (герой/нотатка, або сцена без прив'язок і показу): права зона показує лише «Сцена»/«AI»; якщо вони порожні або AI вимкнено — зона ховається, центр розширюється до `текст + нотатки 420`.
- **На весь екран** (`F`, кнопка ⛶ на банері): ховає ліву й праву зони, центр — до 1000 px; `F`/`Esc` — назад.
- **Aa** (`ReaderSettings`, Popover): кегль S/M/L/XL, ширина 60/68ch, тема Авто/Світла/Темна (наявний `theme`), «Ховати нотатки» (наявний `hideNotes`). Зберігається в `localStorage` на пристрій (`useReaderPrefs`, через `storage-value`).
- Зіграні розділи згортаються як зараз (`useSectionCollapse`), у лівій зоні — приглушені з ✓.

### 4.2 Гравець
Гравці не бачать сторінок сцен; їхнє читання — розділи героя (`StoryChapters` у профілі, вже з вирізаними секретами). Отримують ту саму типографіку: бейдж розділу, орнамент, буквицю, кегль «Aa» (без нотаток, без панелей, без секретів). Окрема повноекранна «Хроніка» з лівим списком — питання 2.

## 5. Режим РЕДАГУВАННЯ (DM)

```
wide ≥1600
┌ ScenarioBar (режим редагування): Назва · ● Збережено · [Версії][Властивості][Готово] ┐
├ Тулбар (sticky, іконки 36 px + tooltip з хоткеєм) ───────────────────────────────────┤
│ B I ‖ 🔒Секрет ‖ ¶Вголос “Мова ‖ ◫Врізка▾ ▦Таблиця 🖼 @Згадка ‖ ↶ ↷                    │
├────────────┬───────────────────────────────────────────┬────────────────────────────┤
│ СТРУКТУРА  │ клітинка story (активна — золота обвідка) │ ІНСПЕКТОР                  │
│ ⋮⋮ 5.1 …   │ │ клітинка notes                           │ Розділ 5.2: назва, іконка, │
│ ⋮⋮ 5.2 ◂   │ [слайд][бій][маркер] + ↑↓ (RowBindings)   │ трек, маркер, розкриття    │
│ + Розділ   │ + рядок                                   │ Сторінка: тип, арка, легенда│
└────────────┴───────────────────────────────────────────┴────────────────────────────┘
<1600: інспектор — SideSheet за кнопкою «Налаштування розділу» в шапці розділу; <1200 — структура в шухляді
```

- **Структура** (ліва зона): ті самі пункти, що «Розділи», з ручкою `⋮⋮` — перестановка `@dnd-kit/sortable` (вже в залежностях після show P4) + `Alt+↑/↓` на сфокусованому пункті; `OrderButtons` лишаються в шапці розділу як запасний шлях (і на дотику).
- **Тулбар** (`ScenarioToolbar`): кожен інструмент — `HudToolTile variant="compact"` з tooltip (назва, підказка, `<kbd>`); групи розділені тонкою лінією; на phone — горизонтальний скрол, «Врізка» — меню. Хоткеї Tiptap: `Ctrl/⌘+B/I`, `Ctrl+Shift+X` секрет, `Ctrl+Alt+R` вголос, `Ctrl+Alt+Q` мова, `@` згадка (наявний suggestion), `Ctrl+Z/Shift+Z`.
- **Інспектор** (`SectionInspector`, нове): назва й іконка розділу (`SectionHeaderEditor` переїжджає сюди з центру, у центрі лишається лише заголовок-інпут), трек (`SectionTrackDialog` → інлайн), маркер, `RevealSettings` (герої), далі «Сторінка» — властивості (`PagePropertiesDialog` вміст), легенда (`LegendColorPicker`). Прив'язки **рядка** лишаються в рядку (`RowBindings`), як вирішено.
- Автозбереження і `SaveStatus` без змін; `Ctrl/⌘+S` — примусове збереження, `Esc` поза клітинкою — «Готово».

## 6. Стани

| Стан | Читання | Редактор |
|---|---|---|
| завантаження | `ScenarioPageSkeleton` у трьох зонах (ліва — 6 рядків, центр — заголовок + 3 абзаци, права — картка + сітка) через `LoadingState` | те саме + тулбар-скелет |
| порожньо | `EmptyState` у центрі: «Сцена ще порожня» + «Почати писати» (DM) | перший розділ створюється автоматично, курсор у першій клітинці |
| помилка | `ErrorState` з повтором (через `QueryState`) | помилка збереження: тост + `SaveStatus` «Не збережено», чернетка лишається |
| секрет | `--shade`, штрихове підкреслення, замок, tooltip; у «Сцена» — сутності з замком | марка підсвічена так само, кнопка «Секрет» `aria-pressed` |
| зіграно | розділ згорнутий у рядок `✓ іконка назва ▸`; у лівій зоні приглушено; «Зіграно ✓» — золота пілюля | статус не показується (редактор не знає прогресу) |
| розкрито героєві | око-бейдж у лівій зоні; кнопка «Розкрито / Розкрити» | `RevealSettings` в інспекторі |
| показ не запущено | панель «Показ»: «Колода не відкрита» + вибір колоди (`ShowDeckStrip` як зараз) | — |
| демо (`readOnly`) | транспорт вимкнений, як зараз | — |

## 7. Хоткеї (читання; ігноруються в полях через `shortcut-guard`)

`← →` слайд, `B` шторка, `N` наступний рядок зі слайдом (наявні, `useShowKeys`) · `J/K` наступний/попередній розділ · `[` / `]` попередня/наступна сцена · `T` розділи (шухляда на вузьких) · `H` сховати/показати правий сайдбар (як на `/show`) · `M` звук для гравців · `F` фокус · `E` редагувати · `?` шпаргалка (`ResponsiveDialog`). Редактор: див. §5. Кожна іконка в шапці/доці має tooltip з `<kbd>`.

## 8. Компоненти

| Компонент | Шлях | Що | Пропси (≤7) |
|---|---|---|---|
| `ScenarioDesk` | `components/scenario/desk/ScenarioDesk.tsx` | **нове** — grid-оболонка зон, фокус, `--sb-*` висоти; замінює `ScenarioLayout` | `zones: {chapters, context?}`, `focus`, `children` |
| `SceneChapters` | `components/scenario/desk/SceneChapters.tsx` | **зміна** `ScenarioToc` (картки сцен із мініатюрами, вкладені розділи, статуси, режим `edit` з dnd) | `items`, `scene`, `mode`, `drawer`, `onPick`, `reorder?` |
| `SceneContextPanel` | `components/scenario/desk/SceneContextPanel.tsx` | **нове** — шапка сесії, «Швидкі дії», вкладки Медіа/Бій/Локація; перемикач звуку для гравців — у блоці «Музика» біля гучності; `layout: 'rail' \| 'sheet'` | `campaignId`, `page`, `play?`, `ai?`, `layout` |
| `SceneBanner` | `components/scenario/desk/SceneBanner.tsx` | **нове** — банер (обкладинка сцени), градієнт, скляні Aa/тема/весь екран, бейдж глави | `cover`, `badge`, `reader`, `actions` |
| `ornaments.tsx` | `components/scenario/desk/` | **нове** — SVG-рамки бейджа й буквиці, роздільник, компас, фон-силует | — |
| `SceneEntities` | `components/scenario/desk/SceneEntities.tsx` | **нове** — сутності сцени з індексу (у sheet «⋯») | `campaignId`, `pageId`, `onLocate` |
| `ReaderSettings` | `components/scenario/book/ReaderSettings.tsx` | **нове** — поповер Aa | `prefs`, `onChange`, `notes` |
| `SectionInspector` | `components/scenario/editor/chrome/SectionInspector.tsx` | **нове** — розділ + сторінка | `campaignId`, `page`, `section`, `actions` |
| `ScenarioBar` | book | **зміна** — хлібні крихти, редагувати, панель; Aa/тема/весь екран переїжджають на банер (`SceneBanner`) | як зараз + `reader` |
| `ScenarioPageView` | page | **зміна** — бейдж `n.m`, поточний рядок, секрет-стиль | без нових пропсів |
| `ScenarioShowDock` | play | **видаляється** — вміст (`OnScreen`, `ShowTransport`, `AudioDock`, `SoundboardPanel`, `useShowKeys`, `N`) переїжджає в `SceneContextPanel` | — |
| `ScenarioToolbar` | editor/chrome | **зміна** — `HudToolTile compact` + tooltip/хоткей | як зараз |
| `ScenarioEditor` | editor | **зміна** — у `ScenarioDesk`, інспектор у правій зоні | як зараз |
| `ScenarioAiPanel` | page | **зміна** — `variant: 'panel' \| 'fixed'` | + `variant` |
| `ScenarioPageSkeleton` | skeleton | **зміна** — три зони | — |
| `StoryChapters` | `components/character-profile/story` | **зміна** — бейдж, буквиця, кегль з `useReaderPrefs` | як зараз |
| `scenario-book.css` | book | **зміна** — `.scenario-desk`, змінні `--sd-*`, `--sb-size`, блоки, секрет, прибрати 1800/2400-костилі | — |

Хуки/утиліти: `useReaderPrefs` (**нове**, `lib/hooks/scenario`, на `storage-value`); `sectionNumbers(pages, page)` (**нове**, `lib/utils/scenario/index-groups.ts`, чиста + тест; номер сцени = позиція в `groupIndex`, розділу — індекс); `useDeskKeys` (**нове**, тонка обгортка над `shortcut-guard`, J/K/[ ]/T/H/F/E/?).

**Reused (без змін):** `ShowControlRail`, `ShowNowCard`, `ShowTransport`, `ShowDeckStrip`, `ShowWorldControls`, `AudioDock`, `AudioPlayerProvider`, `components/dice`, `SoundboardPanel`, `SlideThumb`; `RowPlayControls`/`MarkerPlay`, `SectionTrackChip`, `SectionIcon`, `ScenePlayedToggle`, `ScenarioRichText`, `ScenarioLegend`, `ScenarioSummaryPanel`, `RowBindings`, `RevealSettings`, `SectionHeaderEditor`, `LegendColorPicker`, `SaveStatus`, `OrderButtons`, `VersionsDialog`, `ScenarioPageActions`; kit — `HudToolTile`, `HudTabs`, `HudSegmented`, `HudIconButton`, `HudPill`, `HudToggleChip`, `Popover`, `Tooltip`, `SideSheet`, `ResponsiveDialog`, `ActionsMenu`, `QueryState`/`EmptyState`/`ErrorState`/`LoadingState`; хуки — `useMediaQuery`, `useCssVarHeight`, `useShowKeys`, `useShowAudioHost`, `useActiveSection`, `useSectionCollapse`, `useSectionProgress`, `useSceneNeighbours`, `useScenarioIndex`, `useScenarioPages`, `useScenarioPageAi`, `useActiveSession`, `useReducedMotion`; `@dnd-kit/sortable` (вже в deps). Нових ендпоїнтів, запитів, міграцій немає.

**Чому нове:** `ScenarioDesk` — `ScenarioLayout` (16 рядків, flex) не має трьох зон і фокусу; `SceneContextPanel` — ні рейка показу, ні AI-панель не вміють бути вкладками однієї зони; `SceneEntities` — індекс досі показується лише в графі; `ReaderSettings`/`useReaderPrefs` — кегля в застосунку немає; `SectionInspector` — налаштування розділу зараз розкидані по діалогах.

## 9. i18n

Новий namespace **`scenarioDesk`** (≈ 40 ключів: `zones.*`, `chapters.*`, `context.tabs.*`, `entities.*`, `reader.*` (size, width, theme, notes), `side.*` (session, players, quickActions, panel), `media.sound*` (soundOn, soundOff, soundHint), `inspector.*`, `keys.*` (шпаргалка), `states.empty*`), обидві локалі. Підключається пакетом лише в `'[id]/dm/scenario'` у `lib/i18n/route-scopes.ts`; реєстрація в `global.d.ts` `AppConfig` і `PackKey` (інакше tsc падає — урок `showEditor`). `scenario` не росте (запас ~0.5 KB gzip у `scope-size`), бюджет маршруту `[id]/dm/scenario` у `lib/test/route-budgets.ts` піднімається на виміряні ~1.2 KB. Гравецький `StoryChapters` бере 4 ключі `reader.*` з `characterProfile.story` (без нового пакета на маршруті профілю). Тексти тулбара/тултипів — наявні `scenario.toolbar.*` + `hint`/`hotkey`. Запис у `lib/onboarding/whats-new.ts` + `whatsNew.scenarioDesk` в обох локалях.

## 10. A11y і адаптив

Зони — `nav aria-label` (розділи), `main`, `aside aria-label` (контекст); вкладки — `role=tablist` з `HudTabs`; фокус-кільце `--gold`; цілі ≥ 40 px на дотику; контраст ≥ 4.5:1 для тексту на панелях і банері (градієнт під заголовком) в обох темах; `aria-current="location"` для активного розділу; `aria-live="polite"` у «зараз на екрані». Перевірки: 390/540/1280/1920/2560 × tavern/parchment (+ ручна тема книги).

## 11. Ризики

1. **Висоти sticky** (`--app-header-h`, `--sb-bar-h`, `--sb-toolbar-h`, `--app-footer-h`): `--sb-dock-h` прибирається разом із доком; перевірити всі місця, що його читають.
2. **AI-панель** зараз `fixed` + `padding-right` книги; перенос у вкладку прибирає `sb-with-ai`. Тести `page-client-ai.test.tsx` переписуються.
3. **Тури** `data-tour="scenario.{section,bindings,notes,dock}"` — зберегти на нових місцях (`dock` → шапка сайдбара), перевірити `demoTours`.
4. **Дві теми панелі показу** (tavern на `/show`, книга тут) — лише через `--show-*`, як блок показу в книзі сьогодні.
5. **Секрет `--shade`** міняє звичний червоний — ризик «не помітив секрет»; пом'якшення — замок + підкреслення (питання 3).
6. **Dnd у структурі** конфліктує з `scrollIntoView` активного розділу під час тягання — вимикати `useActiveSection` на час drag.
7. Друк: зони й сайдбар — `display:none`, сітка в 1 стовпець + нотатки (як зараз).

## 12. План (кожен етап мерджиться окремо)

| # | Етап | Файли | Складність |
|---|---|---|---|
| 1 | **Візуальна мова:** змінні `--sd-*` (темна/світла, мапінг на палітри), фон-силует, `ornaments.tsx`, `SceneBanner` + `sceneCover` (фолбек §2.1 на наявні `default-banner.webp`/`default-thumb.webp`), бейдж глави, буквиця в рамці, блоки, підказка, секрет-стиль, `useReaderPrefs` + Aa, `StoryChapters` гравця; namespace `scenarioDesk` | `scenario-book.css`, `scenario/desk/*`, `ScenarioPageView`, `lib/hooks/scenario`, `lib/utils/scenario`, `character-profile/story`, i18n | M |
| 2 | **Desk-сітка:** `ScenarioDesk`, `SceneChapters` (статуси, перемикач сцени), фокус `F`, `useDeskKeys` + шпаргалка, скелет | `scenario/desk/*`, `book/ScenarioToc`→desk, `[pageId]/page-client.tsx`, skeleton | M |
| 3 | **Правий сайдбар:** `SceneContextPanel` (шапка сесії, «Швидкі дії», вкладки Медіа/Бій/Локація на `ShowControlRail`/`AudioDock`/`ShowWorldControls`), видалення `ScenarioShowDock` і `useShowDockExpanded`, шухляда <1100 | `scenario/desk/*`, `play/*`, `lib/hooks/scenario`, `[pageId]/page-client.tsx` | L |
| 4 | **Редактор:** тулбар на `HudToolTile` + хоткеї, `SectionInspector`, структура з dnd | `editor/chrome/*`, `editor/ScenarioEditor`, `desk/SceneChapters` | L |
| 5 | **Телефон/планшет:** шухляди сцен і сайдбара, навігація розділами в шапці сцени, нотатки під рядком, тулбар-скрол; друк | css, `SceneBanner`, `ScenarioPageView` | M |
| 6 | **Закриття:** живий прогін (браузер, підагент; 390/1280/1920 × 2 палітри, гра з показом у вікні гравця, редактор), `/simplify`, `docs/architecture/show.md` (розділ сценарію), `STATUS.md`, whats-new | docs, whats-new | S |

Етапи 1→2→3 послідовні (сітка потрібна панелі); 4 можна після 2 паралельно з 3 (без перетину файлів, крім `SceneChapters` — він у 2). Тести: `sectionNumbers`, `useReaderPrefs` (дефолт/збереження), `SceneContextPanel` (вкладки за наявністю гри/AI), `SectionInspector` (зміна іконки/реверсу викликає `onChange`), dnd-перестановка (клавіатурна `Alt+↑/↓`), наявні `scenario/__tests__/page*.test.tsx`.

## 13. Рішення, що потребують відповіді власника

1. **Власна обкладинка сцени.** Фолбек §2.1 (слайд → наявний дефолтний банер) працює і без неї. Чи додавати поле `content.cover` (без міграції, як `section.icon`) з кнопкою «Змінити банер» у редакторі, чи обмежитися слайдом + дефолтом? **Рекомендація:** додати — ілюстрація глави часто не збігається з першим слайдом.
2. **Повноекранна «Хроніка» для гравця** (ліва колонка розділів + текст, маршрут у профілі героя) чи лишити розділи вбудованими в вкладку «Історія»? **Рекомендація:** поки вбудовано з новою типографікою (етап 1); окремий маршрут — коли розділів у героїв стане >5.
3. **Колір секрету:** перейти з червоного на `--shade` (фіолет) + замок + штрихове підкреслення? **Рекомендація:** так — червоне в продукті означає небезпеку/HP, а секрет — «лише для DM».
4. **Три зони від 1100 px** замість рішення D-C «права колонка лише від 1600». На 1280 центр ~600 px, нотатки DM переходять під рядок. **Рекомендація:** прийняти, як у референсах; ліву зону на 1280 можна згорнути кнопкою ☰.

## 14. Промпт для генерації дефолтного банера

Банер уже згенеровано й додано (`public/scenario/default-*.webp`). Промпт лишається для перегенерації або варіантів.

**Основний (Midjourney v6 / FLUX):**

```
Wide cinematic dark fantasy landscape at dusk, painterly digital matte painting, moody and atmospheric. A distant valley seen from a forested ridge: layered silhouettes of jagged mountains, and far away on a hill the slender spires of an old castle and a small village with a few faintly glowing windows. Warm amber and ember-orange light glowing low on the horizon behind the mountains, cool deep blue-grey sky with heavy soft clouds above. Thick drifting mist fills the valley floor. Dark pine and old oak silhouettes frame the far left and far right edges. The lower center of the image is calm and low in detail — soft fog and dark ground — leaving clean empty space for a title. Subtle film grain, soft volumetric light, rich but restrained palette of charcoal, deep umber, muted teal and warm gold. Style of classic fantasy book illustration, high quality, no people.
--ar 3:1 --style raw --stylize 200 --no text, letters, logo, watermark, signature, people, characters, creatures, frame, border, UI
```

Негативний промпт (FLUX/SD): `text, letters, typography, logo, watermark, signature, people, person, character, creature, animals, frame, border, UI elements, oversaturated, neon, cartoon, anime, 3d render, lowres, blurry, jpeg artifacts, busy detail in the lower center`. FLUX: 2400×800 (або 2048×688 і апскейл), guidance 3–3.5, 28–40 кроків.

**Запасний A — темний ліс:**

```
Painterly dark fantasy forest at dawn, enormous ancient trees with mossy trunks receding into fog, shafts of warm amber light breaking through the canopy from the upper center, dark roots and ferns framing the left and right edges, soft mist on the forest floor, the lower center calm, dark and nearly empty for a title. Moody, atmospheric, muted greens, deep umber and warm gold, subtle grain, fantasy book illustration, no people. --ar 3:1 --style raw --stylize 200 --no text, logo, watermark, people, creatures, frame
```

**Запасний B — руїни й село в тумані:**

```
Painterly dark fantasy ruins of a stone chapel and a half-abandoned village in heavy fog at twilight, broken arches and a tall bell tower spire on the horizon, faint warm candlelight in two distant windows, cold blue-grey mist rolling over the ground, distant mountain silhouettes under a dim amber sky line, dark trees framing both edges, lower center soft and empty for a title. Moody, restrained palette, subtle grain, fantasy book illustration, no people. --ar 3:1 --style raw --stylize 200 --no text, logo, watermark, people, creatures, frame
```

**Куди і як перевірити:** згенерувати 4–8 варіантів, вибрати з найспокійнішим центром унизу; кроп 2400×800, експорт WebP q≈78 (`cwebp -q 78 in.png -o default-banner.webp`, ≤ 250 КБ), квадрат 480×480 із центральної третини → `default-thumb.webp`; покласти в `public/scenario/`. Перевірка: сторінка сцени без слайдів на 390 / 1280 / 1920 × темна/світла — заголовок і бейдж читаються (контраст ≥ 4.5:1 за devtools), у лівій/правій третині нічого не обрізано, кнопки Aa / тема / ⛶ не губляться; у Network файл ≤ 250 КБ і віддається через `/_next/image`.
