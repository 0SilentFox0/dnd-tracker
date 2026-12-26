# Інтерфейс бою (етап 5а) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ДМ розставляє блоки бою по зонах, міняє їхній розмір і склад; у всіх гравців вигляд міняється одразу, зокрема в розпочатому бою.

**Architecture:** чиста геометрія `lib/utils/battle/hud-layout` рахує прямокутники й для бою, і для редактора. Розкладка лежить у `campaigns.uiLayout`, їде в першому HTML бою й подією Pusher у канал бою. Без розкладки `DesktopBattleLayout` рендерить нинішню розмітку; з нею `HudGrid` ставить ті самі компоненти в іменовані слоти.

**Tech Stack:** Next.js 16, React 19, TypeScript strict, Zod, Prisma 6, Pusher, Vitest, next-intl.

**Spec:** [2026-12-26-battle-interface-stage5a-design.md](../specs/2026-12-26-battle-interface-stage5a-design.md). Числа зон і блоків брати з її розділів 4, 5 і 8.

## Global Constraints

- **Старт лише після «так» власника на специфікацію.** Гілка `feat/rules-interface` від `feat/rules-constructor` після коміту контрактів хвилі 0, окрема папка `../dnd-tracker-interface`.
- Без розкладки екран не міняється ні на піксель: знімок HTML знімається в задачі 4 **до** правок.
- Нових опитувань немає. Версію бою не чіпаємо.
- `useHudBlock` і ключі `tools`, `palette` не перейменовуємо.
- Ядро не називає систем. Компоненти не імпортують `@/lib/api/*`. Коментарі мінімальні, англійською.
- Тексти лише в новому просторі `battleInterface`, обидві мови в тому ж коміті.
- Виконавець запускає тільки свої 1–3 тестові файли й eslint на змінених. `tsc`, ratchets, повний прогін і браузер: координатор, по одному.
- Коміт лише своїх шляхів, без push.

## Review Focus

1. **ДМ зберіг під час чужого майстра дії:** введене не зникає (задача 4).
2. **Дві аудиторії:** інструменти ДМ і музика гравця на одному місці не вважаються перетином, а журнал із ними вважається (задача 1).
3. **Зіпсований JSON у базі:** бій відкривається (задача 2).
4. **Подія старша за кеш** або прийшла двічі: вигляд не відкочується (задача 3).
5. **Панель ДМ вимкнена:** бій усе одно можна завершити з меню (задача 6).
6. **Шторка журналу не закриває** «Завершити хід», де б не стояв «Хід» (задача 4).
7. **Музика гравця не рветься**, коли ДМ переносить блоки в межах сітки (задача 6).

## Смуги

| Смуга | Задачі | Файли лише цієї смуги |
|---|---|---|
| Контракти, один виконавець | 0 | усе з задачі 0 |
| **В1** Дані й редактор | 1, 2, 3, 7, 8 | `lib/utils/battle/hud-layout`, `lib/server/campaigns/ui-layout.ts`, `lib/hooks/battle-interface`, `components/battle-interface`, сторінка й роут |
| **В2** Екран бою | 4, 5, 6, 9 | `components/battle/{scene/layout,scene/drawers,scene/top,map,dm,participants,turn,hud}`, `lib/hooks/battle/scene` |
| Збірка, один виконавець | 10 | документи, онбординг |

В2 починає задачу 4 після задачі 1 (потрібна `resolveHud`); доти знімає знімки HTML. В1 починає задачу 8 після задачі 5.

## Перетин з етапом 1а

| Файл | Хто в 1а | Що робимо |
|---|---|---|
| `components/battle/scene/BattleScreen.tsx` | А4: вікно й банер перевірки | **не чіпаємо** |
| `lib/server/battles/**`, `lib/api/battle-ops.ts` | А2 | **не чіпаємо**: подію шле `lib/server/campaigns/ui-layout.ts` |
| `lib/hooks/battle/index.ts` | А4: рядок експорту | наш рядок окремо; конфлікт при злитті розв'язує координатор |
| `components/rules/builder/RulesDashboard.tsx` | теки `components/` за А4, але файлу в плані 1а немає | кнопка-посилання в задачі 10, після злиття 1а |
| `messages/*/battle.json` | А4 / координатор | два підписи (`tools`, `palette`) у задачі 10, після злиття 1а |
| `whats-new.ts`, `whatsNew.json`, `docs/architecture/battle.md`, `docs/STATUS.md` | задача 9 етапу 1 | лише в задачі 10, після злиття 1а |

Дорожня карта віддає А4 всю теку `components/` і `lib/hooks/`. Тому 5а йде **у власній гілці й папці**, а не разом зі смугами 1а. Міграцію пише й потік 3а: номер бере той, хто зливається другим.

---

### Task 0: Контракти

**Files:**
- Create: `types/battle-interface.ts`, `lib/constants/battle-hud.ts`, `lib/schemas/battle-interface.ts`, `lib/api/battle-interface.ts`, `messages/{uk,en}/battleInterface.json`, `prisma/migrations/<дата>_campaign_ui_layout/migration.sql`
- Modify: `prisma/schema/core.prisma` (`uiLayout Json?`, `uiVersion Int @default(0)`), `lib/i18n/{core-namespaces,route-scopes}.ts` (`battleInterface` для `[id]/battles` і нового `[id]/dm/interface`), `lib/pusher/channels.ts` (`BATTLE_UI_EVENT = 'battle-ui'`), `lib/constants/api-errors.ts` (`UI_LAYOUT_CONFLICT`, `UI_LAYOUT_INVALID`)

```ts
export type HudZone = 'tl' | 'tl2' | /* … 20 зон */ 'br';
export type HudBlockId = 'hero' | 'dock' | 'initiative' | 'tools' | 'palette' | 'dm' | 'call'
    | 'topbar' | 'menu' | 'timer' | 'party' | 'log' | 'audio';
export interface HudPlace { z: HudZone; w: number; h: number }
export type HudBlocks = Partial<Record<HudBlockId, HudPlace | null>>;   // null = off, absent = unknown to this save
export interface UiLayout { v: 1; battle?: { blocks?: HudBlocks; actions?: string[] } } // no blocks = today's screen
export interface UiLayoutView { version: number; layout: UiLayout | null }

export interface HudBlockSpec {
    zones: readonly HudZone[];                       // перша = типова в редакторі
    min: Size; max: Size; default: HudPlace;
    px: { row: Size; col?: Size };
    audience: 'all' | 'dm' | 'player';
    required?: true; defaultOff?: true; warnOff?: true;
}
export const HUD_ZONES: Record<HudZone, { x: number; y: number; ax: 0 | .5 | 1; ay: 0 | .5 | 1 }>;
export const HUD_BLOCKS: Record<HudBlockId, HudBlockSpec>;
export const HUD_PRIORITY: readonly HudBlockId[];
export const HUD_PRESETS: Record<'moreMap' | 'video', HudBlocks>;        // «Стандарт» = null
export const ORDERABLE_ACTIONS: readonly string[];
```

**Рішення:** `HudBlockKey` у `useHudVisibility.ts` стає псевдонімом `HudBlockId` (робить задача 4), тож гравець може згортати й нові блоки. Сім старих ключів ті самі, запис у `localStorage` читається без змін.

- [ ] Типи, реєстр, схема структури (`uiLayoutBodySchema`: `baseVersion`, `layout`), заглушки сигнатур задач 1–3, тексти, міграція локально. Коміт.

### Task 1: Геометрія

**Files:** Create `lib/utils/battle/hud-layout/{rect,resolve,edit,index}.ts`; Test `__tests__/{rect,resolve,edit}.test.ts`

```ts
export interface Rect { x: number; y: number; w: number; h: number }
export type HudViewer = 'dm' | 'player';
export function zoneRect(p: HudPlace): Rect;                             // у клітинках, завжди в межах 32×18
export function sharesScreen(a: HudBlockId, b: HudBlockId): boolean;     // аудиторії перетинаються
export function overlapsOf(blocks: HudBlocks): [HudBlockId, HudBlockId][];
export function resolveHud(blocks: HudBlocks, viewer: HudViewer, box: Size): ResolvedHud | null; // null = нинішній екран
export interface ResolvedHud {
    placed: Partial<Record<HudBlockId, { zone: HudZone; cells: Rect; px: Rect }>>;
    folded: HudBlockId[];
    openShare: number;                                                   // 0..100
}
// edit.ts, для редактора
export function planMove(blocks: HudBlocks, id: HudBlockId, z: HudZone):
    { blocks: HudBlocks; swap?: HudBlockId } | null;
export function resizeBlock(blocks: HudBlocks, id: HudBlockId, size: Size): HudBlocks; // зупиняється біля сусіда
export function toggleBlock(blocks: HudBlocks, id: HudBlockId, on: boolean): HudBlocks | null;
```

**Рішення:**
- Поле 12 px, проміжок 4 px; константи поруч із `resolveHud`.
- Два проходи: спершу всі найменші за `HUD_PRIORITY`, потім ріст у тому ж порядку. Один прохід згортав масштаб карти вже на 1440 px.
- Ріст: перебір `w`, `h` від бажаного вниз, береться найбільша площа без перетину.
- Мінімум у пікселях береться зі `col`, коли `h > w` і `col` описано.
- Обов'язковий без місця пробує інші свої зони за порядком у `zones`.

**Тести:**
- [ ] типові розміри й обидва пресети не мають `overlapsOf` і вкладаються в межі блоків;
- [ ] типові на 1366×640 нічого не згортають; на 1024×700 згортається лише `tools`;
- [ ] `palette` і `audio` в одній зоні допустимі, `palette` і `log` ні;
- [ ] усі поєднання зон трьох обов'язкових, мін і макс, на п'яти вікнах від 1024×500: ніколи `null`;
- [ ] 500 випадкових розкладок із зерном: перетинів 0 на чотирьох вікнах;
- [ ] вікно 200×100 → `null`;
- [ ] `planMove`: вільна зона; обмін з одним; двоє заважають → `null`; чужа зона → `null`;
- [ ] `resizeBlock` біля сусіда зупиняється; `toggleBlock` не вимикає обов'язковий.

### Task 2: Читання й перевірка

**Files:** Create `lib/utils/battle/hud-layout/{read,validate}.ts`; Test `__tests__/{read,validate}.test.ts`

```ts
export function readUiLayout(raw: unknown): UiLayout | null;             // ніколи не кидає
export function layoutIssues(blocks: HudBlocks): { path: string; code: 'zone' | 'size' | 'required' | 'overlap' }[];
export function orderTiles<T extends { id: string }>(tiles: T[], order?: readonly string[]): T[];
```

- `readUiLayout` порядок: структура → зона й розмір → перетини за `HUD_PRIORITY` → блоки, яких немає в збереженому.
- `orderTiles`: плитки поза `order` (зокрема `gate`) лишаються після впорядкованих у своєму порядку.
- [ ] тести: по одному на рядок розділу 14 специфікації; `layoutIssues` ловить кожен код; `orderTiles` без порядку повертає той самий масив, невідомий id ігнорує.

### Task 3: Сервер і доставка

**Files:**
- Create: `lib/server/campaigns/ui-layout.ts`, `app/api/campaigns/[id]/interface/route.ts`, `lib/hooks/battle-interface/{keys,useUiLayout,useUiLayoutSync,index}.ts`
- Modify: `app/(app)/campaigns/[id]/battles/[battleId]/page.tsx` (ще один `PrefetchedQuery`), `lib/server/demo/seed/build.ts:31` (стерти `uiLayout`)
- Test: `lib/server/campaigns/__tests__/ui-layout.test.ts`, `lib/hooks/battle-interface/__tests__/sync.test.tsx`

```ts
export function readCampaignUi(campaignId: string): Promise<UiLayoutView>;
export function saveCampaignUi(campaignId: string,
    body: { baseVersion: number; layout: UiLayout | null }): Promise<UiLayoutView>; // 400 | 409
export function useUiLayout(campaignId: string): UiLayoutView;           // нема даних = { version: 0, layout: null }
export function useUiLayoutSync(campaignId: string, battleId: string): void;
```

**Рішення:**
- Запис: `updateMany({ where: { id, uiVersion: baseVersion }, data: { uiLayout, uiVersion: { increment: 1 } } })`; `count === 0` → 409. `null` пишеться як `Prisma.DbNull`.
- Після запису `after()`: `findMany` незавершених боїв (лише `id`), кожному `safePusherTrigger(battleChannelName(id), BATTLE_UI_EVENT, view)`. Канал учасників бою годиться й для підготовленого: у події лише розкладка.
- `GET` = `requireCampaignAccess`, `PUT` = `requireDM`; заголовок `PRIVATE_NO_STORE_HEADERS`.
- Сторінка бою бере `campaign` з уже викликаного `requireCampaignMember`, без нового запиту.
- `staleTime: Infinity`. `useUiLayoutSync` приймає лише `version` більшу за кеш; `GET` робить після `usePusherConnection.onReconnect` і повернення у вкладку після 15 с (`RESYNC_AFTER_HIDDEN_MS`). Перша підписка `GET` не викликає.
- `route-guards.json`, якщо тест попросить рядок, оновлює координатор.

**Тести:**
- [ ] гравець `GET` 200, `PUT` 403; чужий 403;
- [ ] перетин і вимкнений `dock` → 400; стара версія → 409, запису й події немає;
- [ ] два незавершені бої = дві події, завершений = жодної;
- [ ] старша подія не міняє кеш; новіша міняє без мережі; перше відкриття = 0 запитів.

### Task 4: Сітка в екрані бою

**Files:**
- Create: `components/battle/scene/layout/grid/{HudGrid,HudSlot,hud-slot-context,FoldedPanels}.tsx`, `lib/hooks/battle/scene/useHudGrid.ts`, `components/battle/hud/hud-grid.css`
- Modify: `components/battle/scene/layout/{DesktopBattleLayout,HudBlock}.tsx`, `components/battle/scene/drawers/BattleDrawer.tsx`, `lib/hooks/battle/scene/hud/useHudVisibility.ts:10`, `lib/hooks/battle/index.ts`
- Test: `components/battle/scene/__tests__/{hud-legacy-snapshot,hud-grid}.test.tsx`

```ts
export interface HudSlotValue { side: 'left' | 'right' | 'top' | 'bottom'; flow: 'row' | 'col'; px: Size }
export const useHudSlot: () => HudSlotValue | null;                      // null поза сіткою
export function useHudGrid(campaignId: string, viewer: HudViewer, active: boolean):
    { rootRef: Ref<HTMLDivElement>; hud: ResolvedHud | null };
```

**Рішення:**
- **Спершу знімок:** `hud-legacy-snapshot` для ДМ, гравця, гравця без героя та вигляду гравця комітиться окремо, до правок.
- `BattleMapPanel`, `TurnDock`, `ActionResultCard`, `SceneDrawers`, `SceneProviders` стоять у дереві на тих самих місцях в обох режимах; міняється лише частина з блоками.
- Блоки йдуть у DOM у сталому порядку реєстру з `key = id`. Нова зона = нові `left/top/width/height`, вузол не рухається.
- `HudSlot`: `position:absolute`, `pointer-events:none`, `container: hud-slot / size`, `z-20`; `z-40`, поки всередині відкрите підменю.
- `HudBlock` отримує необов'язкові `name` і `edge` зі слота; без них поведінка стара.
- Шторка: `top-[var(--hud-sheet-top,3.5rem)] bottom-[var(--hud-sheet-bottom,0.75rem)]`. Сітка рахує змінні з прямокутників `topbar`, `menu`, `dock`, що заходять на праві 352 px.
- `FoldedPanels`: одна плитка «Панелі» для згорнутих і вимкнених `dm`, `log`, `call`; блок відкривається поверх карти, закривається Esc.
- Сітка діє, коли `battle.map && viewMode === 'map'` і `resolveHud` не `null`.

**Тести:**
- [ ] знімки збігаються, коли `layout = null` і коли збережено лише `actions`;
- [ ] кожен видимий блок має свій слот із пікселями з `resolveHud`;
- [ ] зміна зони зберігає той самий DOM-вузол; зміна `null → layout` не скидає стан відкритого `MyTurnControls`;
- [ ] колонки й бій без карти рендерять нинішню розмітку;
- [ ] `H` ховає всі блоки, лишається кнопка-око; `dock` ліворуч не змінює низ шторки, праворуч піднімає.

### Task 5: Блоки верху й країв

**Files:** Modify `BattleTopBar.tsx`, `SceneShared.tsx`, `BattleSettingsButton.tsx`, `InitiativeTrack.tsx`, `MapCameraControls.tsx`, `MapMinimap.tsx`, `BattleMap.tsx`, `MapFogControls.tsx`, `MapToolsContext.tsx`, `MapToolPalette.tsx`, `palette/PaletteFlyout.tsx`, `BrushSettingsCard.tsx`, `BrushHud.tsx`, `hud-grid.css`; Test `components/battle/scene/layout/grid/__tests__/edge-blocks.test.tsx`

- Усередині карти живуть масштаб, мінікарта, інструменти й туман. У режимі сітки вони порталяться у свій слот; поза сіткою портала немає. Слоти роздає контекст `HudSlotTargets` з `HudGrid`.
- `InitiativeTrack`: `vertical` і `compact` зі `useHudSlot`, якщо пропи не передано.
- Мінікарта: у блоці `tools` від висоти 214 px, інакше кнопка з випадним вікном.
- Позначки туману в сітці показує меню налаштувань (`MapToolsContext` віддає ще `fogView`).
- Підменю інструментів відкриваються у бік, протилежний `side`; картка пензля стає поруч за тим самим правилом.
- «Наступний хід» до 365 px бере короткий підпис (`nextTurnShort`, вже є).
- [ ] тести: стовпець ініціативи при `h > w`; інструменти праворуч відкривають підменю ліворуч; мінікарта поза слотом не рендериться; туман є в меню; вузька верхня панель має короткий підпис і робочу кнопку.

### Task 6: Герой, «Хід», панель ДМ, дзвінок, нові блоки

**Files:** Modify `HeroCluster.tsx`, `ActionDock.tsx`, `DockPlate.tsx`, `DockWaiting.tsx`, `DmToolsDrawer.tsx`, `DmReopenButton.tsx`, `BattleCallBlock.tsx`, `BattleLogButton.tsx`, `components/call/room/{CallTiles,CallTile}.tsx`, `hud-grid.css`; Create `grid/{TimerBlock,PartyBlock,LogBlock,AudioBlock}.tsx`; Test `grid/__tests__/main-blocks.test.tsx`

- `HeroCluster`: пороги 160, 500 і 700 px; `TurnTimerBar` зникає, коли блок `timer` поставлено. Стрічка в сітці не залежить від `@media`.
- `ActionDock`: ширина обирає вигляд; кнопка кінця ходу є і в компактному. Поля кидка й картка результату ростуть угору поверх сусідів.
- `DmToolsDrawer`: 392 px замінює ширина слота; згорнута чи вимкнена панель відкривається короною як шторка.
- `BattleCallBlock`: у сітці не порталиться в інструменти; від 220×120 px показує кімнату в блоці, менше = кнопка. `CallTile` отримує гнучку ширину лише там.
- `PartyBlock` = `ParticipantList side=ally`; `LogBlock` = `BattleLog`, клавіша L тоді згортає блок замість шторки; `AudioBlock` = `AudioDock placement="corner"`, вимкнений = `standby`.
- [ ] тести: таймер рівно один; `dock` 306 px має «Завершити хід»; вимкнена `dm` відкривається з меню й містить завершення бою; дзвінок міняє вигляд за розміром; плеєр гравця зберігає вузол після переносу блоку; у гравця немає текстів ДМ (`player-view-guarantee` із розкладкою).

### Task 7: Логіка редактора

**Files:** Create `lib/hooks/battle-interface/useLayoutEditor.ts`; Test `__tests__/use-layout-editor.test.tsx`

```ts
export function useLayoutEditor(campaignId: string): {
    draft: { blocks: HudBlocks; actions: readonly string[]; standard: boolean };
    view: { viewer: HudViewer; screen: Size; resolved: ResolvedHud | null; zones: Record<HudZone, 'free' | 'swap' | 'busy' | 'foreign'> };
    selected: { id: HudBlockId | null; select(id: HudBlockId | null): void };
    edit: { move(z: HudZone): void; resize(s: Size): void; toggle(id: HudBlockId, on: boolean): void;
        preset(p: 'standard' | 'moreMap' | 'video'): void; order(ids: string[]): void; undo(): void; redo(): void };
    save: { run(): Promise<void>; dirty: boolean; pending: boolean };
}
```

- `standard: true` без правок зберігає `null`; якщо змінено лише порядок дій, зберігається `battle` з `actions` і без `blocks`, тобто екран лишається нинішнім.
- 409 → `useConflictChoice`: «моє» повторює з новою версією, «збережене» замінює чернетку. Незбережене захищає `useUnsavedChangesGuard`.
- [ ] тести: перша правка зі «Стандарту» вмикає сітку; скасування повертає; «Стандарт» → `null`; лише порядок дій не вмикає сітку; обидві гілки 409.

### Task 8: Сторінка редактора

**Files:** Create `app/(app)/campaigns/[id]/dm/interface/{layout,page,loading}.tsx`, `components/battle-interface/{InterfaceEditor,HudStage,BlockPreview,BlockPanel,BlockList,ActionOrder}.tsx`; Test `components/battle-interface/__tests__/editor.test.tsx`

- `HudStage` малює екран обраного розміру через `transform: scale`; прямокутники з `resolveHud`. Перетягування й ручки = `usePointerDrag`; поріг 7 px відрізняє клік від перетягування.
- `BlockPreview`: `BattleSceneProvider` на учасниках `buildMockParticipants`, усе `inert`. Список блоків зі справжнім вмістом у розділі 16 специфікації; решта рамка.
- Під макетом: «Карту видно на N%», попередження до 50%, список згорнутого на цьому розмірі.
- До 1024 px сторінка показує лише `ActionOrder`.
- Сторінка: `requireCampaignDM`, перші дані через `PrefetchedQuery`.
- [ ] тести: вибір зони й розмір із клавіатури; зайнята зона недоступна; вигляд гравця не має `dm` і `palette`; превью не робить жодного `fetch`; обов'язкові мають замок замість перемикача; порожні підписи відсутні в `en`.

### Task 9: Порядок дій

**Files:** Modify `components/battle/turn/ActionGrid.tsx`; Test `components/battle/turn/__tests__/action-order.test.tsx`

- `orderTiles(actionTiles(model, t), useUiLayout(campaignId).layout?.battle?.actions)`; `campaignId` зі сцени.
- [ ] тести: без порядку плитки й цифри старі; з порядком цифра 1 запускає першу плитку; працює і в телефонній розмітці.

### Task 10: Збірка, документи, жива перевірка

Після злиття 1а у `feat/rules-constructor` і злиття цієї гілки в неї.

- [ ] Кнопка «Інтерфейс бою» на `RulesDashboard`, пункт для ДМ у `BattleSettingsButton`; підписи `tools` і `palette` у `battle.json`.
- [ ] «Що нового», стаття довідки `dm-battle-interface`, підказка `dm.battle-interface`; `docs/architecture/{battle,ui-layers}.md`, `docs/STATUS.md`.
- [ ] `/simplify` на діффі, `tsc`, ratchets, повний `pnpm test:run` один раз, одне рев'ю на гілку.
- [ ] **Наживо, у новій кампанії** (локальний Pusher спільний із prod), `next start`: дві вкладки, ДМ і гравець; кожна готова розкладка на 1366, 1920 і 2560 px; збереження під час відкритого майстра дії; дзвінок у двох розмірах; журнал при «Ході» праворуч; телефон із новим порядком дій; кампанія без розкладки поруч зі старим знімком екрана.
- [ ] Перевірка на превью-стенді потребує пушу гілки: спитати власника. До неї етап не називати готовим.

## Обсяг

11 задач. Після контрактів дві смуги йдуть паралельно; найважчі 4, 5 і 6, бо зачіпають живий екран бою. Відкотити можна в будь-який момент: порожнє `uiLayout` повертає нинішній екран.
