# Редактор інтерфейсу: план реалізації

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** повноекранний редактор інтерфейсу бою й карти світу за макетом власника, з відступами, стилем і копіями блоків.

**Architecture:** геометрія (`lib/utils/common/hud-layout`) лишається єдиним джерелом для гри й редактора. Нові поля живуть у `HudPlace`; `resolveHud` віддає готові пікселі, відступ і стиль, `HudSlot` їх малює. Копія = ще один id у розширеному реєстрі, тому чинні функції працюють без окремих гілок.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Zod, TanStack Query, next-intl, Tailwind, Vitest.

**Spec:** [2026-12-29-interface-editor-redesign.md](../specs/2026-12-29-interface-editor-redesign.md). Макет: `docs/archive/superpowers/specs/assets/interface-editor/reference.webp`, відкрити перед задачами 2–4.

## Global Constraints

- Гілка `feat/interface-editor-redesign`. Без пушу. Коміт лише своїх шляхів.
- Колонка `campaigns.uiLayout`, `v: 1`, без міграції. Типові значення не записуються.
- Кампанія без нових полів малюється точно як до змін: жодних нових атрибутів у `HudSlot`.
- `m` 0–40 px, `p` 0–32 px, `bg` 40–100 кроком 10, `scale` 85 / 100 / 115 / 130, `frame` `ornate` / `thin` / `none`.
- Блоки ніколи не перекриваються; вільних X/Y немає.
- «Хід» і музика: лише `scale`.
- Панелі редактора непрозорі. Золото: вибране, головна дія, рамка сцени. Синій `--hud-select`: лише виділення.
- Тексти в `messages/{uk,en}`, кирилиці в коді немає. Компоненти не викликають `fetch` і `@/lib/api`. Нові коментарі англійською й лише про неочевидне.
- Тести пишемо в кожній задачі, **запускаємо один раз у задачі 8** (правило власника). Під час роботи: `pnpm exec eslint --fix <файли>`.

## Review Focus

1. `scale` 130% на блоці найменшого розміру: вміст не вилазить за слот (задача 5).
2. Обмін місцями із замкненим сусідом: відмова, замкнений не рухається (задача 5).
3. Порожнє або нечислове поле ширини: розмір не міняється, поле повертає попереднє число (задача 3).
4. Оригінал вимкнено, копія лишилась: копія видна, бій відкривається (задача 6).
5. Розкладка від новішої версії з невідомим полем у блоці: читається, поле пропущено (задача 5).

## Файли

| Файл | Відповідає за |
|---|---|
| `components/interface-editor/LayoutEditorPage.tsx` | збирає екран; телефонний вигляд лишається |
| `…/shell/EditorTopBar.tsx`, `EditorFooter.tsx` | верх і низ |
| `…/shell/LayersPanel.tsx`, `BackdropCard.tsx` | ліва панель (замість `BlockList`) |
| `…/properties/PropertiesPanel.tsx`, `GeneralTab.tsx`, `StyleTab.tsx`, `PlacementTab.tsx`, `ZoneMap.tsx` | права панель (замість `BlockPanel`) |
| `…/stage/*` | `HudStage`, `StageBlocks`, `StageResize`, `ZoneMarkers`, `stage-math` переїжджають сюди; нові `StageBackdrop`, `StageGuides` |
| `…/editor.css` | вигляд каркаса |
| `lib/hooks/battle-interface/useStageView.ts` | масштаб, сітка, напрямні, перегляд |
| `lib/hooks/battle-interface/useStageBackdrop.ts` | фон сцени |
| `lib/utils/common/hud-layout/{spacing,style,copies}.ts` | чисті правила нових полів |

---

## Хвиля 1. Каркас (дані не міняються)

### Task 1: Повний екран

**Files:** Modify `components/layout/game-shell-route.ts`, `components/layout/CampaignRailFrame.tsx`, `components/layout/header/HeaderGate.tsx`; Test `components/layout/__tests__/game-shell-route.test.ts`.

**Interfaces — Produces:** `isInterfaceEditorRoute(pathname: string | null | undefined): boolean`.

- [ ] Тести: `true` для `/campaigns/x/dm/interface`, `/campaigns/x/dm/world/interface` і з `/` в кінці; `false` для `/campaigns/x/dm/world`, `/campaigns/x/dm/interface/a`, `null`. `isRailHiddenRoute` для обох `true`, `isFullBleedRoute` `false` (її читає `DemoBanner`, поведінку банера не міняємо).
- [ ] Реалізація:
```ts
export function isInterfaceEditorRoute(pathname: string | null | undefined): boolean {
    return /^\/campaigns\/[^/]+\/dm\/(world\/)?interface$/.test(
        pathname?.replace(/\/$/, '') ?? ''
    );
}
```
- [ ] Додати її в умову `isRailHiddenRoute` і в `HeaderGate`.
- [ ] `loading.tsx` обох сторінок: темний повноекранний каркас без скелета хедера.
- [ ] Commit `feat(interface-editor): full screen route`.

### Task 2: Каркас, верх і сцена

**Files:** Create `shell/EditorTopBar.tsx`, `shell/EditorFooter.tsx`, `stage/StageBackdrop.tsx`, `stage/StageGuides.tsx`, `editor.css`, `useStageView.ts`, `useStageBackdrop.ts`; Move сцену в `stage/`; Modify `LayoutEditorPage.tsx`, `messages/{uk,en}/battleInterface.json`, `app/palettes.css`; Delete `StageControls.tsx`; Test `components/battle-interface/__tests__/editor.test.tsx`, `lib/hooks/battle-interface/__tests__/stage-view.test.tsx`.

**Interfaces — Produces:**
```ts
export function useStageView(): {
    zoom: number;                 // 0.5..2, 1 = fit
    zoomIn(): void; zoomOut(): void; fit(): void;   // step 0.25
    grid: boolean; setGrid(on: boolean): void;      // both on by default
    guides: boolean; setGuides(on: boolean): void;
    preview: boolean; setPreview(on: boolean): void;
};
export type Backdrop = { kind: 'standard' } | { kind: 'map'; id: string };
export function useStageBackdrop(campaignId: string): {
    url: string; choice: Backdrop | { kind: 'file' };
    maps: { id: string; name: string; url: string }[];
    pick(next: Backdrop): void; pickFile(file: File): void;
};
```

- [ ] Тести `useStageView`: межі 0.5 і 2; `fit` дає 1; `Escape` вимикає `preview`, але не коли відкрито діалог.
- [ ] Тести `useStageBackdrop`: вибір переживає перемонтування; карта, якої вже немає, дає стандартний фон; новий файл і розмонтування відкликають старий object URL; файл не картинка — ігнорується.
- [ ] Тести екрана: видно Бій / Карта світу, розкладки, ДМ / Гравець, розмір екрана, «Зберегти»; «Перегляд» ховає панелі, ручки й зони; «Очима гравця» = `viewer: 'player'` + перегляд, вимкнення повертає попереднього глядача.
- [ ] `useStageBackdrop`: `useBattleMaps(campaignId)` для списку; `createStorageValue('interface-editor-backdrop', {}, …)` зі словником `campaignId → Backdrop`; стандартна картинка `/bg/vey-strait-2k.webp`; URL карти через наявний помічник карт, показ через `next/image` (egress). На сервер нічого не пишемо.
- [ ] Каркас: CSS grid `auto 1fr auto` × `280px 1fr 280px`; до 1440 px панелі 240 px, низ лише з іконками. Рамка сцени `HUD_FRAME_PANEL`. Масштаб понад 1 прокручує сцену, множник іде в `scale` усередині `HudStage`, щоб ручки й зони не роз'їхались.
- [ ] `StageGuides`: сітка 32×18 через `repeating-linear-gradient` у межах `HUD_PADDING_PX`; напрямні = дві осі та чотири лінії країв вибраного блоку.
- [ ] Логотип веде на `/campaigns/{id}/dm/rules`; вихід із незбереженим питає вже наявний `useUnsavedChangesGuard`.
- [ ] Стан: `save.dirty` → «Є незбережені зміни», інакше «Збережено». `gridNote` і `notice` показуємо рядком під верхом.
- [ ] Токен `--hud-select` у кожній палітрі (темні `#3b9eff`, світлі `#0b63c5`).
- [ ] `useIsCompact` (менше 1024 px): нинішній `HudPage` з порядком дій і посиланням назад.
- [ ] Commit `feat(interface-editor): shell, top bar and stage backdrop`.

### Task 3: Шари й властивості

**Files:** Create `LayersPanel.tsx`, `BackdropCard.tsx`, `PropertiesPanel.tsx`, `GeneralTab.tsx`, `PlacementTab.tsx`, `ZoneMap.tsx`; Modify `InterfaceEditor.tsx`, `WorldInterfaceEditor.tsx`, `useLayoutEditor.ts`, `stage-math.ts`; Delete `BlockList.tsx`, `BlockPanel.tsx`; Test `editor.test.tsx`, `world-editor.test.tsx`, `stage-math.test.ts`.

**Interfaces — Produces:** `cellsOfPx(px: number, cell: number): number` у `stage-math`; `edit.resetBlock(id: Id): void`; `PropertiesPanel` приймає `extra?: Partial<Record<Id, ReactNode>>` (бій дає `{ dock: <ActionOrder/> }`).

- [ ] Тести `cellsOfPx`: 320 px за клітинки 59.25 → 5; 0 → 1. Поле: ввід застосовується на `Enter` і `blur`; порожнє й `abc` нічого не міняють і повертають число; за межами `max` лишається `max`.
- [ ] Тести шарів: око вимикає й вмикає; в обов'язкового неактивне з поясненням; «+» показує лише вимкнені й не дає ввімкнути те, чому немає місця.
- [ ] Тест `resetBlock`: типове місце вільне → типове; зайняте → типовий розмір у поточній зоні, а якщо не стає, без змін.
- [ ] `ZoneMap`: 20 кнопок за `HUD_ZONES`, стани з `view.zones`, підпис обміну з `view.swaps`; виклик `edit.move`. Клавіатура: `Tab` і `Enter`.
- [ ] `PropertiesPanel` без вибору: підказка й `StageNotes`. Вкладки `HudSegmented`; «Стиль» з'явиться в задачі 5.
- [ ] Commit `feat(interface-editor): layers and properties panels`.

### Task 4: Виділення за макетом

**Files:** Modify `stage/StageBlocks.tsx`, `stage/StageResize.tsx`, `stage/ZoneMarkers.tsx`; Test `editor.test.tsx`.

- [ ] Тести: у `bl` активні верхня, права ручки й їхній кут; у `tc` ліва, права й нижні; ліва ручка центрованого блоку збільшує його в обидва боки; напис показує px слота.
- [ ] Вісім ручок малюємо завжди. **Рухаються лише вільні від якоря краї**, решта без курсора зміни розміру: блок росте від зони.
- [ ] `grownBy` бере знак від сторони ручки: `grownBy(delta, cell, anchor, edge: -1 | 1)`. Центрований якір множить на 2.
- [ ] `ZoneMarkers` видно лише під час перетягування; вибір зони без миші робить `ZoneMap`.
- [ ] Рамка `outline` 2 px `--hud-select`, поділена на масштаб сцени. Блоки-рамки (`BlockFrame`) пунктирні.
- [ ] Перевірка очима: порівняти з макетом на 1920×1080, бій і карта світу.
- [ ] Commit `feat(interface-editor): selection frame and handles`.

**Зупинка: показати власнику знімки хвилі 1.**

---

## Хвиля 2. Відступи, стиль, замок

### Task 5: Правила, гра й вкладка «Стиль»

**Files:** Create `spacing.ts`, `style.ts` з тестами, `properties/StyleTab.tsx`; Modify `types.ts`, `read.ts`, `resolve.ts`, `validate.ts`, `edit.ts`, `lib/constants/battle/hud.ts`, `lib/constants/campaign/world-hud.ts`, `lib/schemas/battle/interface.ts`, `components/common/hud-grid/HudSlot.tsx`, `HudGrid.tsx`, `hud-grid.css`, `components/hud/tool/hud-tool.css`, `useLayoutEditor.ts`, `GeneralTab.tsx`, `LayersPanel.tsx`, `BlockPreview.tsx`, `world-preview.tsx`.

**Interfaces — Produces:**
```ts
export type HudMargin = number | [top: number, right: number, bottom: number, left: number];
export interface HudStyle { frame?: 'ornate' | 'thin' | 'none'; bg?: number; scale?: 85 | 115 | 130 }
export interface HudPlace extends HudSize { z: HudZone; m?: HudMargin; p?: number; s?: HudStyle; lock?: true }
// HudBlockSpec: style?: 'scale' (dock, audio, world call); bare?: true (initiative, timer)
// spacing.ts
export function fitSpacing(box: Rect, floor: HudSize, place: Pick<HudPlace, 'm' | 'p'>): { px: Rect; pad: number };
// style.ts
export const styleIssue = (spec: HudBlockSpec, s: HudStyle | undefined): boolean;
export function cleanPlace(spec: HudBlockSpec, raw: Record<string, unknown>): Pick<HudPlace, 'm' | 'p' | 's' | 'lock'>; // drops bad fields and defaults
// resolveHud: placed[id] gains pad?: number; style?: HudStyle
// edit: space(id, { m?, p? }), style(id, HudStyle), lock(id, on)
```

- [ ] Тести `fitSpacing`: `m: 20` зменшує 300×200 до 260×160; `[0,40,0,0]` лише праворуч; за браку місця відступи стискаються пропорційно, вміст не менший за `floor`; без полів прямокутник той самий.
- [ ] Тести `resolveHud`: `scale: 130` множить мінімум px на 1.3; відступ сам не згортає блок; 500 випадкових розкладок із фіксованим зерном і чотирма розмірами вікна: 0 перетинів, кожен `px` усередині своїх клітинок.
- [ ] Тести читання: хибні `m`, `p`, `s` і невідоме поле пропущено, блок лишається; `scale: 100`, `m: 0` не зберігаються. Наявні знімки `read.test.ts` і `resolve.test.ts` не міняються.
- [ ] Тести сервера: 400 для `bg: 30`, `m: 41`, `frame` у `dock`. Zod перевіряє форму, `layoutIssues` додає код `'style'`.
- [ ] Тести замка: `move`, `resize`, `toggle`, `resetBlock` замкненого нічого не міняють; `planMove` повертає `null`, якщо сусід замкнений; `space` і `style` дозволені.
- [ ] Тести `HudSlot`: без стилю розмітка дорівнює знімку до змін (знімок зняти **до** правок); `useHudSlot().px` = `(px − 2·pad) / scale`.
- [ ] `HudSlot`: `data-frame`, `--slot-bg`, внутрішня обгортка з `padding` і `zoom` лише коли поля є. `container` лишається зовні `zoom`.
- [ ] CSS: під `[data-frame]` або `[data-bg]` класи `.hud-frame-panel`, `.hud-glass`, `.world-glass` беруть `border-image` без `fill` і тло `color-mix(in srgb, var(--palette-panel) var(--slot-bg), transparent)`; `thin` = рамка 1 px `--hud-line`; `none` = без рамки. За `bg` < 100 `text-shadow: 0 1px 2px var(--palette-page)`. Виключити `.hud-frame-dock`, випадні вікна `[data-flyout-open]` і вміст `[role=dialog]`.
- [ ] `bare`: `HudSlot` малює підкладку `aria-hidden` на весь слот, коли `frame` `thin` або `ornate`.
- [ ] `StyleTab`: три поля `HudSegmented` і повзунок `hud-range`; недоступні неактивні з поясненням. `GeneralTab`: відступи з кнопкою-ланцюжком, замок. Замок також у `LayersPanel`.
- [ ] Наживо: перетягування в ініціативі й випадні меню інструментів за `scale` 115 і 130, бо `zoom` зсуває координати.
- [ ] Commit `feat(interface): block spacing, style and lock`.

---

## Хвиля 3. Копії

### Task 6: Копії в геометрії й грі

**Files:** Create `copies.ts` з тестом; Modify `types.ts`, `index.ts`, `rect.ts`, `resolve.ts`, `read.ts`, `validate.ts`, `edit.ts`, `interface.ts` (schema), `useHudVisibility` (файл з `useHudBlock`), `HudBlock.tsx`, `ScrollBlock.tsx`, `DesktopHudGrid.tsx`, `battle/…/grid/HudGrid.tsx`, `common/hud-grid/HudGrid.tsx`, `InHudHost.tsx`, `WorldHud.tsx`, `WorldJourneyHud.tsx`, `PlayMapStage.tsx`, `EditorViewport.tsx`, `EditorHeroEyesMap.tsx`, `EditorBuildHud.tsx`; Test `hud-grid.test.tsx`, `world-hud.test.tsx`, `ui-layout.test.ts`.

**Interfaces — Produces:**
```ts
export type HudKey<Id extends string> = Id | `${Id}~2`;
export const baseOf: <Id extends string>(key: HudKey<Id>) => Id;
export const isCopy: (key: string) => boolean;
/** The registry plus the copies present in `blocks`, last in priority, never required */
export function withCopies<Id extends string>(registry: HudRegistry<Id>, blocks: object): HudRegistry<HudKey<Id>>;
export function duplicateBlock<Id extends string>(registry: HudRegistry<Id>, blocks: HudBlocksOf<HudKey<Id>>, id: Id): HudBlocksOf<HudKey<Id>> | null; // null = no room or not allowed
export const audienceOf: (registry, blocks, key) => 'all' | 'dm' | 'player'; // place.see ?? spec.audience
// HudBlockSpec: copy?: true (initiative, timer, party, log; crumbs, legend). HudPlace: see?: 'dm' | 'player'
// sharesScreen(registry, blocks, a, b) — now needs blocks
```

- [ ] Тести `copies`: копія стає в першу вільну зону типовим, тоді найменшим розміром; місця немає або `copy` немає → `null`; друга копія → `null`; нова копія має `see: 'dm'` і стиль оригіналу; вимкнення копії видаляє ключ і `see` оригіналу.
- [ ] Тести геометрії: блоки `see: 'dm'` і `see: 'player'` ділять одне місце, з `all` не ділять; копія згортається першою; випадкові розкладки з копіями: 0 перетинів для обох глядачів.
- [ ] Тести сервера: 400 для `hero~2`, `see` без копії, `see` у `crumbs`; читання такого запису прибирає хибне й не падає.
- [ ] Тести гри: гравець не бачить `see: 'dm'`; оригінал вимкнено, а копія видна; згорнута копія не згортає оригінал; копія ініціативи не перетягується; `data-tour` і `h1` лише в оригіналу.
- [ ] `createHudLayout`: кожен метод спершу будує `withCopies(registry, blocks)`. Без копій повертається той самий об'єкт реєстру.
- [ ] Згорнута копія потрапляє в «Панелі» з назвою «Загін (копія)».
- [ ] Бій: `blocks` отримує `party~2` тощо з окремим екземпляром; таймер під героєм ховається, якщо видно оригінал або копію.
- [ ] Карта світу: `InHudHost` отримує `copy?: ReactNode` і малює другий портал у `targets[`${id}~2`]`. «Панелі» й `WorldCallPill` лише в оригіналі.
- [ ] Commit `feat(interface): copies of the blocks that only show data`.

### Task 7: Копії в редакторі

**Files:** Modify `useLayoutEditor.ts`, `LayersPanel.tsx`, `EditorFooter.tsx`, `PlacementTab.tsx`, `BlockPreview.tsx`, `world-preview.tsx`, `messages`; Test `editor.test.tsx`, `use-layout-editor.test.tsx`.

**Interfaces — Consumes:** `duplicateBlock`, `baseOf`, `isCopy`. **Produces:** `edit.duplicate(id): boolean`, `edit.remove(key)`, `edit.see(key, 'all' | 'dm' | 'player')`.

- [ ] Тести: «Дублювати» вибирає копію; неактивна з поясненням для недозволених і за наявної копії; без місця показує повідомлення й не міняє чернетку; `Delete` видаляє лише копію, не працює в полі вводу й на замкненій; крок назад повертає.
- [ ] «Хто бачить» видно в копії та оригіналу, поки копія є; у `crumbs` лише в копії. Вибір, що спричинив би перетин, неактивний.
- [ ] Commit `feat(interface-editor): duplicate a block`.

---

### Task 8: Довідка й перевірка

**Files:** Modify `lib/onboarding/whats-new.ts`, `messages/*/{whatsNew,help}.json`, `lib/onboarding/help/areas/{battle,world}.ts`, `scripts/help/shot-defs/{battle,world}.ts`, `docs/STATUS.md`, документ архітектури бою.

- [ ] Запис «Що нового» `2026-12-29-interface-editor` (аудиторія `dm`), оновлені статті `dm-battle-interface` і `dm-world-interface`.
- [ ] `/simplify` на diff гілки (1–2 агенти), потім одне рев'ю Opus.
- [ ] `pnpm typecheck`, `pnpm lint:dirs --changed main`, `pnpm cycles`, повний `pnpm test:run` один раз, по черзі.
- [ ] Збірка `VERCEL=1 NEXT_DIST_DIR=.next-gate`, старт на 3100, база `docker start dnd-tracker-db-1`; після збірки повернути `tsconfig.json`.
- [ ] Наживо в новій кампанії (локальний Pusher = прод), ДМ і гравець: зберегти відступ, стиль, копію й побачити їх у гравця без перезавантаження; 1366, 1920, 2560 px; темна й світла тема; бій і карта світу.
- [ ] `pnpm help:shots` для знімків обох статей.
- [ ] Commit; показати власнику; злиття в локальний main лише за його «так».
