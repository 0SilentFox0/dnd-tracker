# Інтерфейс карти світу (етап 5б) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ДМ розставляє блоки карти світу по зонах, міняє їхній розмір і склад; у всіх, хто дивиться карту, вигляд міняється одразу.

**Architecture:** геометрія 5а стає фабрикою від реєстру блоків; бій і карта світу — два її екземпляри. Розкладка лежить поруч із бойовою в `campaigns.uiLayout.world`, сервер міняє лише названий екран. Блоки карти стоять у дереві там, де й зараз, і потрапляють у слоти порталом (`InHudHost`); без розкладки портал не діє.

**Spec:** [2026-12-26-world-interface-stage5b-design.md](../specs/2026-12-26-world-interface-stage5b-design.md). Числа зон, розмірів і готових розкладок брати з розділів 3 і 9.

## Global Constraints

- **Старт лише після «так» власника на специфікацію.** Гілка й папка — за рішенням координатора; смуга В хвилі «2+».
- Без розкладки DOM карти світу не міняється: знімок у задачі 4 комітиться **до** правок. Винятки: посилання в параметрах карти (задача 7).
- Розкладки бою: ключі, формат `battle`, імена експорту `@/lib/utils/battle/hud-layout` і `useHudSlot` лишаються; тести 5а проходять без зміни очікувань (крім тіла `PUT`).
- Міграції, нової таблиці, залежностей і опитувань немає.
- `WorldMapView` не перемонтовується при зміні розкладки.
- Компоненти не імпортують `@/lib/api/*`. `components/common` не бере доменних типів: тексти й назви приходять пропсами. Коментарі мінімальні, англійською. Обидві мови в тому ж коміті.
- Фони суцільні, кожна кнопка-іконка має підказку.
- Виконавець запускає лише свої 1–3 тестові файли й eslint на змінених. `tsc`, ratchets, повний прогін, браузер — координатор, по одному. Коміт лише своїх шляхів, без push.

## Review Focus

1. Збереження бою не стирає `world`, збереження карти не стирає `battle`, також після відповіді «моє» на конфлікт (задача 2).
2. Перше ввімкнення сітки під час відкритої нотатки, форми параметрів чи малювання зони: введене лишається (задача 5).
3. Дзвінок: сітка не перемикається туди й назад, керування дзвінком завжди видно (задачі 3, 6).
4. Згорнута робоча панель: параметри відкриваються самі, подорож ні (задача 5).
5. Гравець і «очима героя» не отримують нових даних карти.

## Карта файлів

| Файл | Що |
|---|---|
| `lib/utils/common/hud-layout/{types,zones,rect,resolve,edit,validate,read,draft,index}.ts` | **нове місце** нейтральної геометрії 5а (`git mv` + параметр-реєстр) |
| `lib/utils/battle/hud-layout/index.ts`, `read.ts`, `draft.ts`, `fit.ts` | екземпляр бою, старі імена; `fit` і порядок дій лишаються |
| `types/battle/interface.ts`, `lib/constants/battle/hud.ts` | реекспорт спільних типів і зон; реєстр бою |
| `types/campaign/world-interface.ts`, `lib/constants/campaign/world-hud.ts`, `lib/utils/world/hud-layout/{index,screen}.ts` | **нові:** реєстр, пресети, екземпляр карти світу |
| `lib/schemas/battle/interface.ts`, `lib/server/campaigns/ui-layout.ts`, `lib/api/battle-interface.ts` | екран у записі, злиття, канал |
| `components/common/hud-grid/{HudGrid,HudSlot,FoldedPanels,SlotHost,InHudHost,hud-slot-context,hud-grid.css}` | **перенесено** з `components/battle/scene/layout/grid`; старі шляхи `HudGrid` і `hud-slot-context` — адаптери бою |
| `components/interface-editor/**` | **перенесено** спільну частину `components/battle-interface` |
| `lib/hooks/world/interface/{useWorldHudGrid,useWorldLists,index}.ts` | **нові** |
| `components/world/hud/{WorldHud,WorldCallBlock}.tsx`, `world-hud-grid.css` | **нові** |
| `components/world/interface/{WorldInterfaceEditor,world-preview}.tsx`, `app/(app)/campaigns/[id]/dm/world/interface/{layout,loading,page}.tsx` | **нові** |
| `messages/{uk,en}/worldInterface.json` | **нове:** `title`, `blocks`, `panels`, `warnOff`, `tabs` |

## Смуги

| Смуга | Задачі | Файли лише цієї смуги |
|---|---|---|
| Контракти, один виконавець | 0, 1 | усе з них |
| **К1** Дані й редактор | 2, 7 | `lib/server/campaigns`, `lib/schemas/battle/interface.ts`, `lib/hooks/battle-interface`, `components/{battle-interface,interface-editor,world/interface}`, сторінка редактора |
| **К2** Екран карти | 3, 4, 5, 6 | `components/common/hud-grid`, `components/battle/scene/layout/grid`, `components/world/{editor,play,nav,map,hud}`, `lib/hooks/world` |
| Збірка, один виконавець | 8 | документи, онбординг, посилання |

К2 потребує лише типів задачі 0, доставку з задачі 2 під'єднує в задачі 5. Посилання в `WorldMapSettings.tsx` додає збірка. Етапи 4 і 3б спільних файлів майже не мають: `HeroCluster` бере `useHudSlot` за старим шляхом. `messages`, `ratchets`, `route-scopes.ts` — координатор або задача 0.

---

### Task 0: Геометрія від реєстру

```ts
// lib/utils/common/hud-layout/types.ts: HudZone, HudSize, HudPlace, HudViewer, HudBlockSpec як у 5а
export type HudBlocksOf<Id extends string> = Partial<Record<Id, HudPlace | null>>;
export interface HudRegistry<Id extends string> {
    blocks: Record<Id, HudBlockSpec>;
    priority: readonly Id[];                 // усі ключі, важливі першими
}
export interface ResolvedHudOf<Id extends string> { /* placed, folded: Id[], openShare */ }

export function createHudLayout<Id extends string>(registry: HudRegistry<Id>): {
    registry: HudRegistry<Id>;
    defaults: HudBlocksOf<Id>;               // defaultOff -> null
    overlapsOf; resolveHud; planMove; resizeBlock; toggleBlock; zoneStates; layoutIssues;
    readBlocks(raw: Record<string, unknown>): HudBlocksOf<Id>;
};
```

- Функції отримують реєстр першим параметром, фабрика його підставляє. Алгоритми не міняти.
- `readBlocks` не логує: логер лишається в серверному `read.ts`, поза барелем (бойовий чанк без логера й zod).
- `lib/utils/battle/hud-layout/index.ts` експортує ті самі імена з `battleHud = createHudLayout(...)`.
- [ ] тести 5а (`rect`, `resolve`, `edit`, `validate`, `read`) зелені без змін; новий тест: реєстр із двох вигаданих блоків проходить `resolveHud`, `planMove`, `readBlocks`. Коміт.

### Task 1: Реєстр карти світу

```ts
export type WorldBlockId = 'view' | 'tools' | 'crumbs' | 'places' | 'work' | 'zoom' | 'call' | 'filters' | 'legend';
export type WorldBlocks = HudBlocksOf<WorldBlockId>;
export const WORLD_HUD: HudRegistry<WorldBlockId>;      // priority = порядок union
export const WORLD_PRESETS: { moreMap: WorldBlocks };   // «Стандарт» = null
export const worldHud = createHudLayout(WORLD_HUD);
// UiLayout: { v: 1; battle?: …; world?: { blocks?: WorldBlocks } }
```

`required`: `view`, `tools`, `crumbs`. `warnOff`: `places`, `zoom`. `defaultOff`: `call`. Тексти `worldInterface`, пакет у `route-scopes.ts`.

- [ ] типові й `moreMap` без `overlapsOf`, розміри в межах;
- [ ] область 952×719, 1294×590, 1368×851, 1848×900: ДМ і гравець нічого не згортають; 800×719: у ДМ лише `work`;
- [ ] усі поєднання зон трьох обов'язкових, рядком і стовпцем, на 10 областях зі специфікації: ніколи `null`;
- [ ] 500 випадкових розкладок із зерном: 0 перетинів; `openShare` на 1368×851 = 51/57 і 70/75. Коміт.

### Task 2: Запис по екранах і доставка

```ts
export type UiScreen = 'battle' | 'world';
export type UiLayoutSave = { baseVersion: number } & (
    | { screen: 'battle'; layout: NonNullable<UiLayout['battle']> | null }
    | { screen: 'world'; layout: NonNullable<UiLayout['world']> | null });
export function saveCampaignUi(campaignId: string, body: UiLayoutSave): Promise<UiLayoutView>;
export function useUiLayoutSync(campaignId: string, channel: string): void;
```

**Рішення:**
- Схема — `z.discriminatedUnion('screen', …)`, обидва варіанти `strictObject`.
- Запис: прочитати `uiLayout, uiVersion`; версія інша → 409. Далі **сирий** збережений об'єкт (якщо `isRecord` і `v === 1`) з заміненим ключем екрана; порожній → `DbNull`. Потім той самий `updateMany` з `uiVersion: baseVersion`. Другу частину через `readUiLayout` не проганяти: читання її «лагодить».
- `layoutIssues` бере реєстр названого екрана.
- `announce`: `battle` → канали незавершених боїв; `world` → один `showChannelName(campaignId)`. Подія та сама, `BATTLE_UI_EVENT`, з повним виглядом.
- `readUiLayout` читає обидві частини незалежно.
- `useUiLayoutSync` отримує назву каналу; виклики бою передають `battleChannelName(battleId)`. Сторінка ДМ на канал показу підписується сама; `usePusherChannel` рахує підписників.
- `useLayoutSave`, `useLayoutDraft` тримають лише частину свого екрана; `holds` порівнює її ж.

**Тести:**
- [ ] запис `battle` лишає `world` байт у байт, і навпаки; `null` одного екрана не чіпає другий; обидва порожні → `DbNull`;
- [ ] битий `world` не заважає прочитати й зберегти `battle`;
- [ ] вимкнений `crumbs`, перетин, ключ чужого екрана → 400; стара версія → 409 без запису й події;
- [ ] `world` = рівно одна подія в канал показу й нуль запитів боїв; `battle` = як раніше;
- [ ] гравець `PUT` 403; «моє» після конфлікту зберігає чужий екран. Коміт.

### Task 3: Спільні слоти

```ts
export function HudGrid<Id extends string>(p: {
    ids: readonly Id[];
    placed: ResolvedHudOf<Id>['placed'];
    blocks: Partial<Record<Id, ReactNode>>;
    panels: { listed: readonly Id[]; host: Id; overlay: Rect; nameOf(id: Id): string;
              labels: { button: string; close: string };
              demand?: { id: Id; close(): void } | null };   // opened by the screen, no place for it
    hide?: { all: boolean; keepLaidOut?: Id };
    children?: ReactNode;                                    // battle: the check host
}): ReactNode;
export function InHudHost(p: { id: string; children: ReactNode }): ReactNode; // inline when no targets
```

- `git mv`, далі узагальнити. Бойовий `grid/HudGrid.tsx` — тонкий адаптер (`host: 'menu'`, `keepLaidOut: 'dock'`, місце кидка). `hud-slot-context` бою реекспортує `useHudSlot`, `HudSlotContext`: понад 20 імпортів не чіпати.
- У `common` ідуть лише правила `[data-hud-grid]`, `.hud-slot-cell`, `[data-hud-call]`; правила «Ходу», героя, ініціативи лишаються в бою.
- `demand` показує блок поверх карти, якщо його немає в `placed`; Esc і «Закрити» кличуть `demand.close`.
- Панель, відкрита поверх, лишає свій вузол змонтованим, як у 5а.
- [ ] `hud-grid`, `main-blocks`, `edge-blocks`, `hud-legacy-snapshot` зелені без нових знімків; `demand` без місця відкриває, з місцем нічого не міняє. Коміт.

### Task 4: Блоки карти в слотах

**Files:** Modify `editor/page/{EditorViewport,EditorBody,EditorBuildHud,EditorHeroEyesMap}.tsx`, `editor/{CornerControl,WorldToolbar}.tsx`, `editor/page/EditorViewControls.tsx`, `play/{PlayMapStage,WorldPlayScene}.tsx`, `nav/{WorldJourneyHud,WorldFilterLegend}.tsx`, `map/view/{ZoomControls,MapOverlay}.tsx`; Test `components/world/hud/__tests__/{world-legacy-snapshot,world-hud}.test.tsx`

- **Спершу знімок:** ДМ «Будувати», «Грати», дерево + шари + параметри, «очима героя»; гравець із фільтрами й нотатками; усе на десктопі та телефоні. Окремий коміт до правок.
- Кожен блок загорнути в `InHudHost`: `tools`, `view`, `crumbs`, `places` («Куди далі», дерево, шари), `work` (параметри, подорож, нотатки), `zoom`, `legend`, `filters`. На телефоні контексту сітки немає, тож усе на місці.
- `CornerControl` і `ZoomControls`, коли `useHudSlot()` не `null`: без `absolute`, напрям зі `slot.flow` (`hud-tool-col-h` / `-v`), `CornerControl` без стрілки й завжди відкритий, `WorldToolbar` без кнопки батьківської карти.
- `world-hud-grid.css`, усе під `[data-hud-grid]`: скинути `position`, `inset`, `width`, `max-height` у `.world-journey`, `.world-scene-heading`, `.world-map-legend`, `.world-game-side-panel`; шлях в один рядок із прокруткою; `@container hud-slot (max-height: 65px)` для рядка й `(max-height: 205px)` для стовпця масштабу → `--hud-cell: 40px`.
- Панелі прокручуються всередині слота, `overflow` рамки `OrnatePanel` не обрізає кути.
- [ ] знімок без змін; із контекстом кожен блок у своєму слоті, а вузол карти той самий після ввімкнення сітки. Коміт.

### Task 5: Сітка й поведінка

```ts
export function useWorldHudGrid(p: {
    campaignId: string;
    viewer: HudViewer;
    active: boolean;                          // desktop only
    open: { lists: boolean; work: 'details' | 'travel' | null; filters: boolean };
}): { areaRef: Ref<HTMLDivElement>; grid: WorldGrid | null };
export interface WorldGrid {
    placed: ResolvedHudOf<WorldBlockId>['placed'];
    listed: WorldBlockId[];                   // folded + off places/work, only those with content
    demand: 'places' | 'work' | null;         // lists, details or notes with no place; never travel
    lift: number;                             // px kept free for the floating call
}
/** In the grid one list at a time */
export function useWorldLists(editor: WorldEditorPage, single: boolean):
    { tree: OpenState; layers: OpenState };
```

- `areaRef` на `.world-game-viewport` (обидва екрани): його розмір уже враховує рейку, шапку й повний екран.
- `WorldHud` малює `HudGrid` із `SlotHost` у кожному слоті й дає контекст цілям; контекст обгортає і карту, і `children` області. `data-left-panels` у сітці не ставити.
- Панелі тулити до `crumbs`. `call` у `listed` не потрапляє ніколи. Накладка: `min(464, w − 24)` × `min(560, h − 120)`.
- Гарячі клавіші `T`, `L` ходять через `useWorldLists`; драбина Esc без змін.
- Вміст `places`: шари → дерево → «Куди далі» (останнє лише для `select`/`move`, як нині).
- Обидві сторінки світу: `PrefetchedQuery` з `uiLayoutKeys.view(id)` і `uiViewOf(campaign)`; `useUiLayoutSync(campaignId, showChannelName(campaignId))` в обох клієнтах, також коли розкладки ще немає.
- Чернетка нотатки, вибір подорожі, форми параметрів і точки зони мають пережити перехід «нинішній екран ↔ сітка». `useWorldEditorPage` і `heroSelection` уже вище за панелі. Для `WorldNotesPanel`, `WorldMapSettings`, `useTravelPanel` перевірити; стан, що губиться, підняти в хук екрана.

**Тести:**
- [ ] без розкладки `grid === null`, запитів 0; 1023 px → `null` і зі збереженою;
- [ ] `L` при відкритому дереві лишає лише шари; без сітки відкриті обидва;
- [ ] `work` не вміщується: параметри дають `demand`, подорож лише `listed`; закриття накладки закриває параметри;
- [ ] подія з новішою версією міняє місця без мережі, старша ні; вибраний маркер, масштаб і чернетка нотатки лишаються;
- [ ] гравець не має `view`/`tools`; «очима героя» лишає `viewer: 'dm'`. Коміт.

### Task 6: Дзвінок (можна зняти)

Без неї `call` прибрати з реєстру в задачі 1, а `lift` лишити: плаваючий дзвінок є завжди.

```ts
// lib/utils/world/hud-layout/screen.ts
export function resolveWorldHud(blocks: WorldBlocks, viewer: HudViewer, box: HudSize, dockH: number) {
    const full = worldHud.resolveHud(blocks, viewer, box);

    if (full?.placed.call || (!dockH && full)) return { hud: full, lift: 0 };

    const lifted = { ...box, h: box.h - dockH };

    return { hud: worldHud.resolveHud({ ...blocks, call: null }, viewer, lifted), lift: dockH };
}
```

- `dockH` = висота плаваючого дзвінка: хук читає `--call-dock-h` через спостереження за нижнім відступом допоміжного елемента (`bottom: var(--call-dock-h, 0px)`, `useElementSize`), без нового глобального стану.
- `WorldCallBlock`: `useCallDockSlot('battle')`, лише коли `placed.call` і дзвінок триває; інакше слот порожній. Вхід у дзвінок лишається там, де зараз.
- [ ] `call` стоїть → `lift` 0 за будь-якого `dockH`; не вміщується → дзвінок плаває, рішення не залежить від попереднього; вимкнено → нижні блоки вищі на `dockH`. Коміт.

### Task 7: Редактор

```ts
export interface LayoutScreen<Id extends string> {
    key: UiScreen;
    hud: ReturnType<typeof createHudLayout<Id>>;
    presets: Record<string, HudBlocksOf<Id>>;
    icons: Record<Id, LucideIcon>;
    frame: HudSize;                                          // px the page takes from the window
}
export function useLayoutEditor<Id extends string>(campaignId: string, screen: LayoutScreen<Id>): LayoutEditorOf<Id>;
```

- `git mv` у `components/interface-editor`: `BlockList`, `BlockPanel`, `HudStage`, `StageBlocks`, `StageResize`, `ZoneMarkers`, `stage-math`, керування сценою, примітки. Назви блоків, `warnOff` і `preview(id, zone, size)` — пропсами. `HudStage` не імпортує `BattleSceneProvider`: його дає бойова обгортка.
- `ActionOrder`, `usePreviewScene`, `preview-content` лишаються бою.
- `frame`: бій `{ 0, 0 }`, карта світу `{ w: 72, h: 49 }`.
- Перемикач «Бій / Карта світу» — посилання, тож `useUnsavedChangesGuard` питає про незбережене.
- Приклад карти: `WorldCrumbs`, `WorldMapLegend`, `ZoomControls`, `JourneyPlaces` на сталих даних у `HudSlot`, `inert`, без картинок; решта — рамка.
- Сторінка: `requireCampaignDM`, `PrefetchedQuery`, власний `RouteScope` `[id]/dm/world/interface` (`battleInterface`, `worldInterface`).
- [ ] тести редактора бою зелені; карта: перенесення, обмін, межа сусіда, вимкнути `crumbs` не можна, вигляд гравця без `view`/`tools`, `PUT` із `screen: 'world'`, приклад без мережі, телефон показує лише пояснення. Коміт.

### Task 8: Збірка

- [ ] Кнопка в `RulesDashboard.tsx` — «Інтерфейс»; посилання в низу `WorldMapSettings.tsx`; оновити знімок задачі 4 лише цим рядком.
- [ ] `whats-new.ts` + `whatsNew.json`, стаття довідки `dm-world-interface`, підказка `dm.world-interface`, uk і en.
- [ ] Документи: `world-map.md` (розділ «Розкладка»), `battle.md` (нове місце геометрії, запис по екранах), `ui-layers.md` (`common/hud-grid`), `STATUS.md`.
- [ ] Координатор: `tsc`, `pnpm cycles`, ratchets без росту, бюджети маршрутів, повний прогін один раз, `/simplify`, одне рев'ю Opus.
- [ ] **Наживо**, нова кампанія, збірка `next start`, ДМ і гравець:
  1. без розкладки 390, 768, 1024, 1440: як до гілки;
  2. «Стандарт» після дрібної зміни й «Більше карти» на 1024, 1366, 1440, 1920, рейка згорнута й розгорнута, повний екран: нічого не перекривається, панелі прокручуються;
  3. `tools`, `view`, `zoom` рядком і стовпцем з усіх боків, підказки й фільтри не виходять за екран;
  4. дерево, шари, параметри, подорож, малювання зони, очі героя; те саме зі згорнутою робочою панеллю;
  5. ДМ зберігає, поки гравець пише нотатку; вкладка у фоні понад 15 с;
  6. розкладка бою до й після збереження карти світу однакова;
  7. дзвінок із блоком і без нього; сторінка локації поверх блоків; обидві палітри, uk і en.
