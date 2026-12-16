# Структура екрана карти (M4, M5) — дизайн

_2026-12-16, гілка `feat/map-ux-structure`. Джерела: звіт S2 (`docs/superpowers/research/2026-12-14-art-ux-audit/report.md`, M4/M5/D1), план `docs/superpowers/plans/2026-12-14-map-art-ux-fixes-plan.md` (T5–T7 уже виконано), журнал `.superpowers/coord/2026-12-14-polish.md` (S7)._

**Межі.** Лише M4 і M5. D1 (злиття setup-«Вигляд» і редактора-«Арт» в одну систему) лишається окремою епікою: тут лише скорочуємо вкладеність і розводимо режими. Модель даних і сервер не змінюються, міграцій БД немає.

---

## 1. Поточний стан (по коду, main `b266e0fb5`)

### 1.1 M4: «Село» в генераторі

| Шар | Файл | Що є зараз |
|---|---|---|
| Правила | `lib/utils/battle/map-art/generate/validate.ts` | `availableSites({biome, road})`: село є, лише якщо `BIOMES[biome].sites` містить `village` **і** `road`. `normalizeGenParams` мовчки скидає `site` у `none`. `validateGenParams` має коди `villageNeedsRoad` і `siteNotAllowed` (з UI вони недосяжні, бо параметри нормалізовано). |
| Дані | `generate/biomes.ts`, `types.ts` | Село є лише в `meadow` і `snow`. `forest` і `swamp` мають тільки `camp`. За замовчуванням `biome: 'forest'`, `road: false`. |
| Хук | `lib/hooks/battle-maps/useMapGenerator.ts` | Редюсер `patch`: при `site: 'village'` без `road` у патчі сам вмикає `road: true` (**дорогу вже додано**). `sites` рахується як `availableSites({biome, road: true})`, тобто чип блокує **лише біом**. Вимкнення дороги чи зміна біому мовчки скидають село в `none`. |
| UI | `components/battle/map/panels/generator/GeneratorFields.tsx` | Чип «Село» `disabled`, якщо біом без сіл. Під чипами видимий рядок `villageHint` (`text-sm text-hud-ink`, а не дрібний сірий; це T7) і `aria-describedby`. Повідомлення «що змінилось» немає. |
| Споживачі | `GeneratorWorkbench` (setup), `useEditorGenerator` → `ArtPanel` (редактор, `fixedDims`) | Обидва працюють через `useMapGenerator`, тож зміна в хуку діє в обох місцях. |
| Тести | `generate/__tests__/validate.test.ts`, `lib/hooks/battle-maps/__tests__/useMapGenerator.test.tsx`, `components/battle/map/panels/generator/__tests__/GeneratorPanel.test.tsx` | Кейси `drops a village when the road is turned off`, `drops a village when the biome has none`, `links the disabled village chip to its visible reason`, `enables the village chip by biome only…` фіксують теперішню поведінку, і їх треба переписати. |

**Висновок.** Запис map-polish «чип «Село» вмикає дорогу» правдивий. Лишилося три речі: блокування за біомом (стартовий біом `forest`, тож при відкритті генератора «Село» неактивне), мовчазні скидання села і відсутність зворотного зв'язку.

### 1.2 M5: setup «Вигляд»

`BattleMapStep` → `BattleMapSidebar` (Radix `Tabs` з `components/ui/tabs`, сітка вкладок `MapToolTabs` має `role=tablist`, групи `map` / `draw` / `environment`).
- Секції: `BATTLE_MAP_SECTIONS` + `battleMapSections(flags)` у `lib/utils/battle/grid/map-sections.ts`. Активна секція — це `useState` у `lib/hooks/battles/setup/useBattleMapSections.ts`, за замовчуванням `'grid'`, **нікуди не зберігається**.
- `environment` = `look` («Вигляд») + `motion` («Рух»). `look` прихована, коли є `modeActive` (лабіринт). `motion` видна, коли є `editor.motionTool` (у setup він є завжди, бо `isDM: true`).
- Тіло `look`: `MapBiomeField` + `LookSection` → `LookPanel`:
  1. `HudSegmented` «Підлога | Стіни | Лампи» (`radiogroup`);
  2. лише для підлоги: `HudSegmented` «Клітинка | Зона | Вся карта» (`LookBrush`). Підпис групи там — `t('applyZone')`, тобто помилковий;
  3. `FloorMaterialPicker` (пошук + `GroupedPalette` за `TEXTURE_GROUPS`) / `WallMaterialPicker`;
  4. «Скинути».
- Шлях до текстури: вкладка інструмента → 2 рівні сегментів → палітра з групами. Щоб пофарбувати підлогу, треба пройти 3 рівні перемикачів.
- `motion`: `MapMotionPanel` (`components/battle/map/panels/`) зі стилем оверлея на полотні (`bg-black/70`, `max-w-[calc(100%-1rem)]`). Це **рух фону** (прокрутка тайлів фону, `BattleMapConfig.motion`), не лише вода. Він сумісний з лабіринтом.
- Спільне використання `LookPanel`: у бою (`MapToolPalette` → `BrushSettingsCard`) і в лабіринті (`MazeSetupPanel`, через `TexturePalette`). Будь-яка зміна `LookPanel`/`useLook` зачіпає всі три місця.

### 1.3 M5: редактор, «Об'єкти» і «Арт»

`MapEditorScreen` → `EditorHeader` + `MapWorkbench(sidebar = EditorSidebar)`.
- `useMapEditorWorkspace`: `panel: EditorPanel = 'background'|'cells'|'edges'|'art'|'objects'` (`useState`, **не зберігається**). Початкова панель — `'art'`, якщо арт активний або фону немає, інакше `'background'`. `selectPanel` скидає інструменти. На hex-карті `objects` немає. Ctrl+Z/Y прив'язано до тайлів (`paintingTiles`) або арту (`paintingArt`).
- `panelsFor({hex, artActive})` (`editor-icons.ts`): без арту — background, cells, edges, art, objects; з артом — cells, art, objects (M2: «Фон» і «Стіни й двері» зникають). Групи в `EditorSidebar`: `map` (лише background) і `paint` («Малювання й деталі»: решта, разом з `art` і `objects`).
- Збереження (`EditorHeader`):
  - головна `SaveButton` «Зберегти» (`useSaveStatus`): при активному арті викликає `artSave.save()` (зберігає й чернетку: назву, розмір, клітинки), інакше `draft.save()`;
  - «Відмінити/Повторити» і `SaveButton` «Зберегти об'єкти» (`usePendingSaveStatus` + `useTileSave`) видно **лише на панелі `objects`**. Незбережені тайли поза цією панеллю ніде не видно, їх ловить лише `useUnsavedChangesGuard` при виході.
- `ArtPanel`: кнопка генератора, «Атмосфера» (`Disclosure`), інструменти, налаштування, липкий футер «Застосувати до фону». Якщо арт неактивний: вступ і кнопка «Почати арт».

### 1.4 Стан вкладок: localStorage і URL

Перевірено `git grep`: ні `useBattleMapSections`, ні `useMapEditorWorkspace` не пишуть у `localStorage`/`sessionStorage` і не читають `searchParams`. Глибоких посилань на панель редактора немає. Єдиний ключ поруч, `dm-tools-mode` (simple/advanced палітри бою), цю роботу не зачіпає. **Міграція збережених станів не потрібна.** Видалення id `'motion'` з `BattleMapSection` і додавання `EditorMode` безпечні для збережених станів. Посилання на `panels.motion` у хелпі й турах перевіряємо grep'ом (задача M5a-1).

---

## 2. Цільова структура

### 2.1 M4: «Село» завжди доступне

Правило: **останній явний вибір виграє, залежні поля підлаштовуються, і кожне підлаштування видно.**
- Чип «Село» ніколи не `disabled`. Якщо вибрати його, коли біом без сіл, біом стає першим з `GEN_BIOMES`, де є село (`meadow`). Це дані, без хардкоду. Дорога вмикається.
- Вимкнули дорогу при вибраному селі: `site → 'none'`, з повідомленням.
- Вибрали біом без сіл при вибраному селі: `site → 'none'`, з повідомленням.
- Під групою «Поселення» з'являється один рядок `role="status"` (`aria-live="polite"`), наприклад «Для села увімкнено дорогу й змінено місцевість на «Поле»». Змінений чип або перемикач один раз отримує `.motion-pop` (`app/motion.css`). Рядок зникає при наступній зміні параметрів (`patch`/`seed`/`dims`).
- `villageHint` видаляємо. `validateGenParams` лишається без змін як захист рушія.

Сигнатури (`generate/validate.ts`, експорт через `generate/index.ts`):
```ts
type GenAdjustment =
  | { field: 'road'; to: true }
  | { field: 'biome'; to: GenBiome }
  | { field: 'site'; to: 'none'; reason: 'road' | 'biome' };
function villageBiomeFor(biome: GenBiome): GenBiome;
function resolveGenPatch(prev: GenParams, patch: Partial<Omit<GenParams,'seed'>>):
  { params: GenParams; adjusted: GenAdjustment[] };
```
`normalizeGenParams` і `availableSites` видаляємо, якщо після заміни в них не лишиться споживачів (перевірити grep). Хук: `State.adjusted: GenAdjustment[]`. Повернення: `sites` прибрати, додати `adjusted`. Порожній патч і далі повертає той самий `state`.

### 2.2 M5a: setup «Вигляд» (рівень вкладеності 3 → 1)

- **«Рух» зливається у «Вигляд».** `'motion'` видаляємо з `BATTLE_MAP_SECTIONS`, `ICONS`, `GROUPS` і messages. Статус `look`: `enabled`, якщо `!modeActive || hasMotion`, інакше `hidden`, щоб у лабіринті рух лишився доступним. Тіло `look`:
  1. `MapBiomeField` і `LookPanel` — лише без режиму карти;
  2. `Disclosure` «Рух фону» з `MapMotionPanel`. Згорнутий, якщо руху немає, і розгорнутий, якщо `map.motion` заданий. У лабіринті він єдиний вміст.
- `MapMotionPanel` отримує проп `surface?: 'overlay' | 'panel'` (за замовчуванням `'overlay'`, тож бій не змінюється). `'panel'` прибирає `bg-black/70`/`max-w` і бере `ds-inset`.
- **Підлога без окремого рівня «Область».** `LookPanel`: верхній сегмент «Підлога | Стіни | Лампи» лишається єдиним перемикачем навігації. «Вся карта» перестає бути пензлем і стає дією: кнопка «Залити всю карту» поруч зі «Скинути», неактивна, поки не вибрано текстуру. «Клітинка | Зона» — це налаштування інструмента, а не рівень навігації. Це компактний `HudSegmented` з правильним підписом «Пензель», у рядку над палітрою.
- `useLook`: додати `fillAll(): void` (`setLook({...current, floor: paint.floor, paint: undefined, zones: []})`). `LookBrush` звузити до `'cell' | 'zone'`, а гілку `brush === 'all'` у `pickFloor` прибрати.
- Зміна діє в усіх трьох споживачах `LookPanel` (setup, бій, лабіринт), і так задумано: один вигляд скрізь.

### 2.3 M5b: режими редактора з підписаним збереженням

- `EditorMode = 'map' | 'art' | 'objects'` (`useMapEditorWorkspace`). Панелі режимів:
  - `map`: без арту background, cells, edges; з артом лише cells;
  - `art`: art, одна панель, без сітки вкладок;
  - `objects`: objects. На hex режиму немає.
- Хук повертає `mode`, `modes: EditorMode[]`, `selectMode(mode)` і далі `panel`/`selectPanel`. Остання панель запам'ятовується окремо для кожного режиму (`Record<EditorMode, EditorPanel>`). Якщо запам'ятована панель зникла (почали арт → у `map` немає background/edges), береться перша доступна. Початковий режим: `art`, якщо арт активний або фону немає, інакше `map`.
- **Перемикач режимів** (`components/maps/editor/EditorModeTabs.tsx`, новий) стоїть угорі сайдбару, над `MapToolTabs`: «Карта | Арт | Об'єкти». Збоку від режиму, де є незбережені зміни, — крапка з `sr-only` «незбережені зміни». Під перемикачем — рядок режиму:
  - `objects`: «Відмінити», «Повторити», `SaveButton` «Зберегти об'єкти» і підказка «Об'єкти зберігаються окремо від карти». Ці елементи переносимо з `EditorHeader`;
  - `art`: «Відмінити» і «Повторити», перенесені з `EditorHeader`;
  - `map`: нічого.
- **Шапка**: назва, розмір і головна `SaveButton` з підписом «Зберегти карту». Вона зберігає назву, розмір, клітинки, стіни й арт, тобто ту саму дію, що зараз. Так дві кнопки збереження більше не мають однакового «Зберегти».
- `EditorSidebar`: групи `map`/`paint` прибираємо. `MapToolTabs` отримує одну групу поточного режиму з підписом режиму. Якщо в режимі одна панель, сітку вкладок не рендеримо.
- `panelsFor` → `panelsForMode({hex, artActive, mode})` в `editor-icons.ts`. Старий `panelsFor` видаляємо.

---

## 3. Reuse

| Що | Звідки | Навіщо |
|---|---|---|
| `SaveButton`, `useSaveStatus`, `usePendingSaveStatus` | `components/ui/save-button.tsx`, `lib/hooks/common` | Підписане збереження режиму `objects` і шапки; станів збереження не дублюємо. |
| Radix `Tabs`/`TabsList`/`TabsTrigger` | `components/ui/tabs` | Перемикач режимів (той самий примітив, що в `MapToolTabs`): roving, стрілки, `aria-controls`. |
| `HUD_CHIP_CLASS`/`HUD_CHIP_ACTIVE_CLASS` | `components/hud/page/chip-class.ts` | Вигляд тригерів режимів без нових класів. |
| `MapToolTabs` | `components/battle/setup/map/shared` | Вкладки інструментів у межах режиму, без змін API. |
| `HudSegmented` | `components/hud` | «Підлога \| Стіни \| Лампи» і «Пензель». |
| `Disclosure` | `components/ui/disclosure` | «Рух фону» в «Вигляд», як «Атмосфера» в `ArtPanel`. |
| `MapMotionPanel`, `useMapMotionTool` | `components/battle/map/panels`, `lib/hooks/battle` | Тіло руху: лише проп `surface`, без копії. |
| `FloorMaterialPicker`/`WallMaterialPicker`, `GroupedPalette`, `useGroupedItems`, `TEXTURE_GROUPS` | `components/maps/editor/art`, `components/common`, `lib/constants/map-art/texture-groups` | Палітри без змін. Пошук і групи вже є. |
| `.motion-pop` | `app/motion.css` | Підсвітка поля, яке змінив генератор. |
| `useUnsavedChangesGuard`, `chordBlocked` | `lib/hooks/common` | Без змін. |

`ActionsMenu` (`components/common/entity`) не підходить: дії режиму видимі й контекстні, а не меню «⋯».

**Нове й чому:**
- `resolveGenPatch`/`villageBiomeFor`: замінюють мовчазну нормалізацію на нормалізацію зі звітом. Такого примітиву немає.
- `EditorModeTabs`: доменний компонент редактора, бо `HudChipTabs` — це `nav` з `aria-pressed`, а не tablist, і панелей він не керує.
- `useLook.fillAll`: дія замість режиму пензля.

---

## 4. A11y і клавіатура: ризики

1. **Вкладені tablist.** Режими — це `tablist` (`aria-label` «Режим редактора»). Сайдбар режиму — `tabpanel` з власним `tablist` інструментів. Такий патерн за ARIA допустимий. Значення тригерів не мають перетинатися: режими `mode-*`, панелі як зараз. Radix: стрілки ←/→, Home/End, автоматична активація. Активація без втрати даних (стан кожного режиму живе в хуках), тож `activationMode="manual"` не потрібен.
2. **Сітка інструментів 2 колонки.** Radix рухає фокус лише ←/→ по порядку DOM, ↑/↓ не працюють. Так уже зараз, регресії немає (зафіксувати тестом, що ←/→ проходить усі тригери).
3. **Фокус при зміні режиму** лишається на тригері режиму. Якщо режим зникає (hex або арт від'єднано під час `objects` — неможливо, але захист є), активним стає перший доступний режим, і фокус не губиться (тест).
4. **Ctrl+Z** прив'язано до режиму (`art`/`objects`), а не до панелі. Поза цими режимами хоткей не перехоплюється, як і зараз.
5. **Крапка «незбережені зміни»** — `aria-hidden` значок плюс `sr-only` текст у назві тригера, щоб назва вкладки звучала «Об'єкти, незбережені зміни».
6. **Генератор:** рядок змін має `role="status"`, без `aria-live="assertive"`. Чип «Село» без `aria-describedby`, бо причини блокування більше немає. `.motion-pop` поважає `prefers-reduced-motion` (`app/motion.css`; перевірити).
7. **«Залити всю карту»** — разова дія без підтвердження. Скасування: Ctrl+Z у редакторі; у setup undo немає, тож на кнопці потрібна `title`-підказка «Замінить усю підлогу». Див. питання 5.

---

## 5. i18n (uk/en; кирилиця лише в `messages/*`)

| Частина | Файл/ключ | uk | en | Дія |
|---|---|---|---|---|
| M4 | `maps.json` `generator.villageHint` | — | — | видалити |
| M4 | `generator.adjusted.road` | Для села увімкнено дорогу. | Road switched on for the village. | додати |
| M4 | `generator.adjusted.biome` | Для села місцевість змінено на «{biome}». | Terrain switched to “{biome}” for the village. | додати |
| M4 | `generator.adjusted.siteRoad` | Село прибрано: без дороги його не буде. | Village removed: it needs a road. | додати |
| M4 | `generator.adjusted.siteBiome` | Село прибрано: у місцевості «{biome}» сіл немає. | Village removed: “{biome}” has no villages. | додати |
| M5a | `battleSetup.json` `map.panels.motion`, `map.panelDescription.motion` | — | — | видалити |
| M5a | `map.panelDescription.look` | Тип місцевості, текстури підлоги й стін, лампи, рух фону. | Terrain type, floor and wall textures, lamps, background motion. | змінити |
| M5a | `map.lookMotion` | Рух фону | Background motion | додати |
| M5a | `battleDm.json` `look.applyAll` | — | — | видалити |
| M5a | `look.brush` | Пензель | Brush | додати |
| M5a | `look.fillAll` / `look.fillAllHint` | Залити всю карту / Замінить усю підлогу вибраною текстурою | Fill the whole map / Replaces all floor with the selected texture | додати |
| M5b | `maps.json` `editor.modes.label` | Режим редактора | Editor mode | додати |
| M5b | `editor.modes.map` | Карта | Map | додати (`art`/`objects` беремо з `editor.panels.*`) |
| M5b | `editor.modes.unsaved` | незбережені зміни | unsaved changes | додати |
| M5b | `editor.modes.objectsHint` | Об'єкти зберігаються окремо від карти. | Objects are saved separately from the map. | додати |
| M5b | `editor.saveMap` | Зберегти карту | Save map | додати (`editor.save` видалити, якщо після заміни він не використовується) |
| M5b | `editor.groups.map`, `editor.groups.paint` | — | — | видалити |

Ключі `issues.*` генератора лишаються. Тест ключів, що порівнює uk і en, має пройти для кожної частини.

## 6. Що нового (onboarding)

Кожна частина додає свій рядок у `lib/onboarding/whats-new.ts` (`audience: 'dm'`) і `whatsNew.<id>.{title, body}` в обидва `messages/*/whatsNew.json`:
- M4 `2026-12-xx-map-gen-village`: «Село в генераторі завжди доступне. Дорогу й місцевість генератор підбирає сам і показує, що змінив».
- M5a `2026-12-xx-map-look-flat`: «Вигляд: менше перемикачів, «Залити всю карту» — окрема кнопка, рух фону тепер у «Вигляд»».
- M5b `2026-12-xx-map-editor-modes`: «Редактор карт: режими «Карта», «Арт», «Об'єкти», у кожного своє підписане збереження».

Дату ставимо в день мерджу. Якщо дві частини мерджаться в один день, їх можна злити в один запис.

---

## 7. Частини (кожна мерджиться окремо)

**Чому M5 поділено саме так.** M5a — це екран setup і спільний `LookPanel`/`useLook` (бій, лабіринт, setup), M5b — екран редактора (`useMapEditorWorkspace`, `EditorHeader`/`EditorSidebar`). Спільних файлів, крім `messages`, немає, а ключі в різних namespace (`battleSetup`/`battleDm` проти `maps.editor`). Ризики різні: M5a змінює взаємодію з малюванням (дія замість пензля) у трьох місцях, M5b змінює потік збереження. Окремі гілки — це окремі огляди й відкати. Порядок довільний; рекомендую M4 → M5a → M5b (від меншого ризику до більшого).

### M4: «Село»

**Тести (TDD, спершу червоні):**
- `lib/utils/battle/map-art/generate/__tests__/validate.test.ts` (розділ `resolveGenPatch`):
  - `picks village in forest → meadow + road, two adjustments`;
  - `picks village in snow without road → road only`;
  - `road off with village → site none, reason road`;
  - `biome swamp with village → site none, reason biome`;
  - `no-op patch → same params reference, no adjustments`;
  - `villageBiomeFor keeps a village biome and falls back to the first one in GEN_BIOMES`.
- `lib/hooks/battle-maps/__tests__/useMapGenerator.test.tsx`:
  - переписати `drops a village when…` на перевірку `adjusted`;
  - нові: `exposes adjustments of the last patch`, `clears adjustments on the next patch / seed / dims`, `village in forest yields a valid scene`.
- `components/battle/map/panels/generator/__tests__/GeneratorPanel.test.tsx`:
  - `village chip is enabled for every biome`;
  - `shows a status line with what changed` (`getByRole('status')`, ключі `adjusted.*`);
  - `status line disappears after the next change`;
  - кейс `links the disabled village chip…` видалити.

**Задачі Sonnet (одна відправка):**
1. `resolveGenPatch` + `villageBiomeFor` + тести; заміна в редюсері `useMapGenerator`, поле `adjusted`, прибрати `sites`/`normalizeGenParams`/`availableSites`, якщо їх ніхто більше не використовує.
2. `GeneratorFields`: чип без `disabled`, рядок `role=status`, `.motion-pop` на зміненому полі; i18n-ключі uk/en; видалити `villageHint`.
3. Запис «Що нового», `docs/architecture/map-modes.md` (розділ генератора), `docs/STATUS.md`; `pnpm test:related` по торкнутих файлах і eslint по них.

**Live-перевірка (окремо, `next start`):**
- (a) setup → «Карта» → «Своя» → «Згенерувати»: стартовий біом «Ліс», чип «Село» активний; клік → біом «Поле», дорога увімкнена, рядок змін видно, NVDA/VoiceOver читає його один раз; «Прийняти» → на карті є село.
- (b) При вибраному селі вимкнути дорогу → «Немає» з рядком; вибрати «Болото» → те саме.
- (c) Генератор у редакторі (фіксований розмір) поводиться так само; hex-карта показує `gridNotSquare`, як раніше.
- (d) Рядок не зсуває кнопки «Прийняти/Скасувати» за межі видимої області на 1280×800 і на телефоні.

### M5a: «Вигляд» у setup

**Тести:**
- `lib/utils/battle/grid/__tests__/map-sections.test.ts`:
  - `no motion section`;
  - `look enabled in a mode when motion is available`;
  - `look hidden in a mode without motion`.
- `components/battle/setup/map/__tests__/BattleMapSidebar.test.tsx`:
  - група `environment` має лише «Вигляд»;
  - у «Вигляд» є `Disclosure` «Рух фону», розгорнутий, коли `map.motion` задано;
  - у режимі лабіринту «Вигляд» показує лише рух.
- `components/battle/map/look/__tests__/LookPanel.test.tsx`:
  - один `radiogroup` верхнього рівня;
  - «Пензель» має 2 опції з правильною назвою групи;
  - «Залити всю карту» викликає `fillAll` і неактивна без текстури;
  - у «Стіни» і «Лампи» пензля немає.
- `lib/hooks/battle/look/__tests__/useLook.test.ts`:
  - `fillAll replaces floor and clears paint and zones`;
  - `pickFloor never fills the map`.
- `components/battle/map/panels/__tests__/MapMotionPanel.test.tsx`: `surface="panel"` без overlay-класів, за замовчуванням без змін.
- Регресія в бою: наявні тести `BrushSettingsCard`/`map-tool-palette` проходять (`pnpm test:related components/battle/map/look lib/hooks/battle/look`).

**Задачі Sonnet:**
1. `map-sections` + `useBattleMapSections` + `BattleMapSidebar` (злиття руху, `Disclosure`, `MapMotionPanel surface`); grep `panels.motion`/`'motion'` у `messages/*/help.json`, `lib/onboarding`, демо-турах і заміна посилань на «Вигляд».
2. `useLook.fillAll`, звуження `LookBrush`, `LookPanel` (сегмент «Пензель», кнопка заливки); оновлення `useMazeLook`/`MazeSetupPanel` за потреби типів.
3. i18n, «Що нового», `docs/architecture/map-modes.md` (рядок таблиці `look` і розділ «Map motion»), `STATUS.md`; тести й eslint по торкнутих файлах.

**Live-перевірка:**
- (a) setup «Середовище» → одна вкладка «Вигляд»; підлога фарбується за 1 перемикач («Підлога» вже вибрана); «Залити всю карту» працює.
- (b) «Рух фону» розгортається, рух видно на полотні.
- (c) Лабіринт: «Вигляд» показує лише рух.
- (d) У бою палітра «Підлога» має той самий вигляд, заливка працює через мутацію.

### M5b: режими редактора

**Тести:**
- `lib/hooks/battle-maps/__tests__/useMapEditorWorkspace.test.tsx` (новий):
  - початковий режим `art`/`map`;
  - `selectMode` відновлює останню панель режиму;
  - старт арту при запам'ятованій `background` → у `map` береться `cells`;
  - hex без `objects`;
  - Ctrl+Z діє лише в `art`/`objects`.
- `components/maps/editor/__tests__/editor-icons.test.ts`: `panelsForMode` для 3 режимів × hex × artActive.
- `components/maps/editor/__tests__/EditorModeTabs.test.tsx`:
  - `tablist` з `aria-label`, ←/→ і Home/End змінюють режим;
  - на hex 2 вкладки;
  - крапка «незбережені зміни» в доступній назві, коли тайли брудні, навіть з режиму `art`.
- `components/maps/editor/__tests__/EditorSidebar.test.tsx` (новий):
  - у `objects` є «Зберегти об'єкти», «Відмінити», «Повторити» і підказка;
  - в `art` немає сітки вкладок інструментів;
  - у `map` при активному арті лише «Клітинки».
- `components/maps/editor/__tests__/EditorHeader.test.tsx`: головна кнопка має підпис «Зберегти карту»; кнопок тайлів у шапці немає (наявні кейси про тайли перенести в `EditorSidebar.test.tsx`).

**Задачі Sonnet:**
1. `useMapEditorWorkspace` (`EditorMode`, `selectMode`, пам'ять панелей) + `panelsForMode` + тести.
2. `EditorModeTabs` + рядок режиму (перенесення undo/redo/«Зберегти об'єкти» з `EditorHeader`), `EditorSidebar` без груп, `MapEditorScreen`-проводка, підпис «Зберегти карту».
3. i18n, «Що нового», `docs/architecture/map-modes.md` (редактор) і `ui-layers.md` (якщо з'явиться новий примітив, але `EditorModeTabs` доменний, тож, найімовірніше, без змін), `STATUS.md`; тести й eslint по торкнутих файлах; `pnpm cycles`.

**Live-перевірка:**
- (a) Карта з фоном без арту → режим «Карта» (Фон/Клітинки/Стіни й двері); «Арт» → «Почати арт» → режим «Карта» лишає лише «Клітинки».
- (b) Намалювати тайли в «Об'єкти», перейти в «Арт» → крапка на «Об'єкти»; «Зберегти об'єкти» → крапка зникає, статус «Збережено».
- (c) «Зберегти карту» зберігає назву, розмір і арт (перезавантаження показує зміни).
- (d) Hex-карта: 2 режими.
- (e) Клавіатура: Tab до режимів, ←/→, далі Tab у вкладки інструментів; Ctrl+Z в «Об'єкти» відміняє тайл, у «Карта» не перехоплюється.
- (f) Вихід з незбереженими тайлами показує попередження.

Повний `pnpm test:run` — один раз перед мерджем кожної частини. Тест-ратчети (кирилиця в коментарях, ui-layers, i18n) входять до нього.

---

## 8. Питання власнику

1. **Біом для села, коли поточний без сіл.** Рекомендація: «Поле» (перший у `GEN_BIOMES`, де є село). Альтернативи:
   - «Сніг», якщо поточний біом «Болото»;
   - не міняти біом, а показати вибір «Поле / Сніг» у рядку змін.
2. **Вимкнення дороги чи зміна біому при вибраному селі.** Рекомендація: прибрати село з повідомленням. Альтернативи:
   - блокувати перемикач «Дорога», поки вибрано село (з підказкою);
   - при зміні біому без сіл ставити «Табір» замість «Немає».
3. **Режими редактора.** Рекомендація: три («Карта | Арт | Об'єкти»), бо «Фон», «Клітинки» і «Стіни» інакше нікуди дівати. Альтернатива: два («Арт | Об'єкти»), а «Фон/Клітинки/Стіни» — вкладки всередині «Арт».
4. **Розміщення збережень.** Рекомендація: «Зберегти карту» в шапці, «Зберегти об'єкти» в рядку режиму «Об'єкти», крапка незбережених змін на вкладці режиму. Альтернатива: одна кнопка «Зберегти все», яка послідовно зберігає карту й тайли (простіше для користувача, але є часткові помилки й дві версії, які треба розрулити).
5. **«Вся карта»** як дія «Залити всю карту» без підтвердження (рекомендація; у setup undo немає, тож на кнопці лише `title`-попередження). Альтернативи:
   - через `useConfirm`;
   - лишити третім варіантом пензля.
6. **«Рух» у палітрі бою** (блок `map`): у межах цієї роботи не чіпаємо (рекомендація; інший екран і D1). Альтернатива: теж перенести в групу «Середовище» палітри бою.
7. **Запам'ятовувати останній режим редактора** для кожної карти в `localStorage`? Рекомендація: ні (зараз нічого не зберігається, а початковий режим і так виводиться зі стану карти). Альтернатива: ключ `map-editor-mode:<mapId>`, що читається в `try/catch`.
