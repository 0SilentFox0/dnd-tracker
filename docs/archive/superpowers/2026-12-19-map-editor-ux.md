# План: редактор карт — нова IA і візуальні пікери

Спека: `docs/archive/superpowers/2026-12-19-map-editor-ux-design.md`. Макет: `docs/research/map-editor-ux/mockup.html`.
Виконавці — Sonnet, по 2–3 задачі на диспатч; одне фінальне ревʼю Opus. Тести — лише `pnpm test:related <файли>` під час роботи, повний `pnpm test:run` один раз наприкінці. Лінт — `pnpm exec eslint --fix <файли>`.

## Передумови і конфлікти

- **Чекає злиття C.** Власник зливає `feat/terrain-c` у `feat/terrain-painter` найближчим часом. Задачі, що чіпають `components/terrain/editor/{TerrainEditor,mount}.tsx`, `components/terrain/location/**`, `lib/hooks/terrain-location/**`, `messages/*/terrain.json` (секція `location`), стартують **після** злиття (C змінює ці файли: `coreHotkeys`, `onKey`, `overlay.scale`, нові `Settlement*`). Позначка: **[після C]**.
- **Незакомічений рестайл `components/world/**`** (`ToolButton → hud-tool-cell`, `TOOL_BAR`, `world-atlas.css`) — не наш; жодна задача цих файлів не редагує. Перед стартом власник комітить або відкидає його. Позначка: **[після рестайлу]** — задачі, що вирівнюють вигляд із ним (T2), читають актуальний стан.
- `messages/{uk,en}/terrain.json` — спільний гарячий файл: нові ключі лише додавати, групою в кінці відповідних секцій.
- Нові клавіші сторінкових листенерів не потрібні; ізоляція `isTerrainEditorOpen` лишається.

## Задачі

### T1. Контракт mount: `toolPanel`, `stylePanel`, `group`, `hint` **[після C]**
- Файли: `components/terrain/editor/mount.ts`, `lib/hooks/terrain/useTerrainEditor.ts` (тип `TerrainToolDef`), `docs/architecture/terrain.md` (розділ «Контракт монтування»).
- Рішення: `panels` перейменувати на `toolPanel` (вміст лівої панелі для `api.tool`), додати `stylePanel?: WithEditorApi`; `TerrainToolDef.group: ToolGroup` (`'terrain'|'objects'|'lines'|'atmosphere'|'text'|'erase'`), `hintKey?: string`. `toolbarExtras` лишити в типі, але світ/поселення його більше не використовують. Бойовий редактор мігрує механічно (`panels` → `toolPanel`).
- Тести: оновити `components/terrain/editor/__tests__/TerrainEditor.test.tsx` (рендерить `toolPanel`, `stylePanel` лише при відкритій панелі).

### T2. `MapEditorShell`: шапка, стрічка, дві панелі **[після C] [після рестайлу]**
- Файли: `components/terrain/editor/TerrainEditor.tsx` (розкладка винести в новий `MapEditorShell.tsx`), `TerrainToolbar.tsx`, нові `ToolPanelHeader.tsx`, `StylePanel.tsx`; `PanelSection.tsx` видалити, якщо читачів не лишиться.
- Рішення: шапка = ✕ + назва + чип режиму · `HudToolbar framed` з `HudToolTile variant="compact"` по групах (волосяна лінія між групами, порядок груп — константа) · undo/redo · кнопка «Стиль карти» (`Palette`, `Y`, `aria-expanded`) · Скасувати/Зберегти. Ліва панель `w-[300px] bg-hud-panel` без акордеонів: `ToolPanelHeader` (іконка, назва, kbd, hint) + `toolPanel`. Права — `stylePanel` 320px (≥1280 у потоці, інакше `SideSheet`). Відкритість — `createStorageValue('terrain-style-panel')`.
- Хоткеї: `Y` — панель стилю; `?` — `HotkeyPopover` (дані з `tools` + core-клавіш).
- Тести: `TerrainEditor.test.tsx` — `Y` перемикає панель; хоткей-кутик у кожної плитки; групи мають роздільник.

### T3. Світ: розділити стиль і інструменти
- Файли: `components/terrain/world/WorldToolPanels.tsx` (лише інструменти), новий `WorldStylePanel.tsx`, `WorldTerrainEditor.tsx` (передати `stylePanel`), `WorldTools.ts`/`WorldStampTools.ts`/`LabelTool.ts`/`PathTool.ts` (`group`, `hintKey`).
- Рішення: `WorldStylePanel` = Вигляд, Палітра, Тон (вимкнений + пояснення, коли не painted+color), Масштаб символів; кожна зміна — `updateScene(patch)` з кроком undo. Підписи: «Штампи суші/моря» → «Об'єкти суші/моря», «Ефекти» → «Погода» (ключі нові, старі видалити).
- Може йти до злиття C, якщо T1/T2 ще не почато: тоді `WorldStylePanel` тимчасово рендериться першим блоком у `panels` під заголовком «Стиль карти» — **не робимо**, чекаємо T1, щоб не переробляти.
- Тести: `components/terrain/world/__tests__/WorldToolPanels.test.tsx` (немає стильових контролів), новий `WorldStylePanel.test.tsx` (тон disabled для ink/schematic; масштаб пише `worldScale`).

### T4. Превʼю стилю: рендер і хук
- Файли: нові `lib/utils/canvas/terrain/world/style-previews.ts`, `lib/hooks/terrain/useStylePreviews.ts`; `lib/utils/canvas/terrain/world/swatches.ts` (винести спільний рендер-пакет, якщо треба).
- Рішення: фіксована міні-сцена (суша з берегом, 6 дерев, 2 гори, ріка, підпис), розмір 280×176 backing, WebP data URL; ключ кешу `style|look|tone|scale`; рендер у `requestIdleCallback`, один GL-контекст на пакет; повертає `Map`, поки рендериться — порожньо.
- Тести: unit на ключі кешу і на `stylePreviewScene` (детермінований, розмір); рендер — мок рендерера, як у тестах `swatches`.

### T5. Візуальні пікери світу (замість тексту)
- Файли: `components/terrain/editor/SwatchTile.tsx` (`variant: 'tile'|'card'`, `description`, `toggle` → `aria-pressed` + сірий стан, `cols`), `WorldStylePanel.tsx` (картки з T4), `WorldLabelPanel.tsx` (вид/розмір — плитки з текстом шрифтом підпису), `WorldPathPanel.tsx` (тракт/стежка/ріка — свотчі; нові `WorldSwatchId` `road-tract`, `road-trail`, `river` у `swatches.ts`), `WorldPanelParts.tsx` (`EraseSwitch` → `BrushBlock` з іконковим `HudSegmented` Малювати/Стирати + Alt), гумка — плитки-перемикачі.
- `components/hud/HudSegmented.tsx`: опція `icon?: ReactNode`, при ньому `label` іде в `aria-label` + `title`.
- Alt-стирання: у `WorldTools.ts` фаза `down` читає `e.altKey` (треба протягнути `altKey` у `TerrainPoint` або в `onPointer` — перевірити, що Alt+клік у PathTool не ламається).
- Тести: `SwatchTile.test.tsx` (card/toggle), `HudSegmented.test.tsx` (icon-опція має доступну назву), `WorldLabelPanel.test.tsx`, `WorldPathPanel.test.tsx`.

### T6. Поселення: Ґрунт з реальними текстурами **[після C]**
- Файли: `lib/utils/canvas/terrain/swatches.ts` (`renderMaterialSwatches` для `mode: 'location'`: сцена-швочка без бази/поселення, лише шар матеріалу), `components/terrain/editor/MaterialPalette.tsx`.
- Діагностика спершу: чому всі 12 плиток однаково зелені (UX-10) — ймовірно, база поселення або `style` перекриває шар матеріалу; підтвердити в браузері до правки.
- Тести: unit — сцена свотча містить лише один матеріал і без `settlement`; в браузері — 12 різних плиток.

### T7. Поселення: Build/Demolish/Стиль **[після C]**
- Файли: `components/terrain/location/SettlementEditor.tsx` (`coreTools: []` — core Eraser прибрати після відповіді власника; інструмент «Ґрунт» = core `material` з `G`), `SettlementPalettePanel.tsx` (лише коли `api.tool === PLACE_TOOL_ID`; групи через `GroupedPalette`), `SettlementParamsPanel.tsx` (дах/форма/дорога — плитки зі свотчами; режим — іконки; двори — іконки; «R/V» — рядок kbd), новий `SettlementStylePanel.tsx` (Вигляд з превʼю, «Очистити всю забудову…» з `useConfirm`), `lib/hooks/terrain-location/useSettlementSwatches.ts` (ключі `roof:<id>`, `shape:<id>`, `road:<id>`), новий `lib/utils/canvas/terrain/settlement/style-preview.ts`.
- Згортання груп: `createKeyedStorage('terrain-palette-groups')`, ключ `settlement-build`; типово відкрита група вибраного пензля; вибір пензля відкриває його групу; мульти-відкриття.
- Привид: не показувати статус відмови, коли курсор поза полотном (`settlementTools.ts`, `computeGhost`).
- Тести: `SettlementPanels.test.tsx` (палітра лише в Build; групи згортаються й памʼятаються; дах — плитки), `settlementTools.test.ts` (поза полотном — без статусу).

### T8. Вузькі екрани
- Файли: `MapEditorShell.tsx`, новий `ToolSheet.tsx` (нижній лист для <640, «підгляд» = перший ряд плиток + розмір).
- Рішення: брейкпоінти з спеки §7; стрічка — горизонтальний скрол без переносу; на <640 — нижній док.
- Тести: dom-тест на `matchMedia` (лист замість aside).

### T9. i18n, документація, what's new
- `messages/{uk,en}/terrain.json`: нові ключі (`editor.style.*`, `editor.toolGroups.*`, `editor.hotkeys.*`, хінти інструментів, підписи плиток), видалити `editor.panels` і невживані.
- `lib/onboarding/whats-new.ts` + `whatsNew.<id>` в обох мовах.
- `docs/architecture/terrain.md` (оболонка, контракт, мініатюри), `docs/STATUS.md`.

## Порядок і пакети диспатчу

1. (до C) **T4 + T5-частина `SwatchTile`/`HudSegmented`** — не чіпають файлів C.
2. (після C і рестайлу) **T1 + T2**.
3. **T3 + T5-решта** (світ).
4. **T6 + T7** (поселення).
5. **T8 + T9**, потім `/simplify` (1 агент), повний `pnpm test:run`, фінальне ревʼю Opus.

## Приймання в браузері (обовʼязково, `next start`)

Світ (`/dm/world`, карта не «Ашан» або Ашан без генератора; Save не натискати):
1. Будь-який інструмент → у лівій панелі немає Color/Parchment/Look/Tone/Scale; заголовок = назва інструмента.
2. `Y` і кнопка «Стиль карти» відкривають праву панель; зміна «Вигляду» видна на полотні; Ctrl+Z повертає.
3. Усі пікери — картинки: вигляд/палітра/тон/масштаб, вид і розмір підпису, тракт/стежка, гумка.
4. Підказка кожної плитки: назва, опис, kbd; групи розділені.
5. Alt у Ґрунті/Воді стирає; Alt+клік по дорозі видаляє її.

Поселення (вкладена карта міста → Намалювати):
6. Ґрунт: 12 різних текстур.
7. Build: групи згортаються, після перезапуску редактора стан той самий; палітри немає в Ґрунті і Знести.
8. Дах/форма/дорога — плитки з мініатюрами; «Очистити забудову» лише в «Стилі карти», з підтвердженням.
9. Вікно 1100px і 390px: стиль — лист; на 390 — нижній док і лист опцій.

Скріни — у `~/Work/terrain-src/audit-2026-12-18/steps/UX-after-*.jpg`, порівняти з `UX-01…10`.
