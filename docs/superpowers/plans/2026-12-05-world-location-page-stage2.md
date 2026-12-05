# World location page — stage 2 (Facts + Inside + gallery)

Spec: `docs/superpowers/specs/2026-12-05-world-location-page-design.md`. Stage 1: `docs/superpowers/plans/2026-12-05-world-location-page-stage1.md` (merged to local main, not pushed). Branch `feat/world-location-stage2`, worktree `dnd-tracker-loc2`.

Правила: Sonnet реалізує, одне фінальне Opus-рев'ю; агенти не ганяють повний набір — лише `pnpm test:related <files>` і `pnpm exec eslint --fix <files>`; повний `pnpm test:run` один раз перед merge. Чисті частини — тест першим. Коментарі англійською, без кирилиці в коді.

## Reuse

| Потреба | Що беремо | Чому / що нове |
| --- | --- | --- |
| Точка в зоні | `pointInPolygon`, `polygonCentroid`, `markerAnchor` (`lib/utils/world/geometry.ts`) | готове, нормалізовані координати як у `polygon` |
| Видимість маркерів гравцю | `visibleMarkerIds`, `isEmptyPlaceholder` (`lib/utils/world/player-view.ts`), `readViewerScope`, `listLayerInputs`, `readWorldMapDetail`, `activePlayerHeroes` | ті самі правила, що `buildWorldView` і `questVisibleMarkers`; стадія 1 рахувала їх для одного маркера в `markerVisibleToPlayer` — розширюємо до всієї карти (див. Task 2), нового фільтра не пишемо |
| Квести локації | `Quest.markerId` + `questScope(campaignId, isDM)` (`lib/server/quests/store.ts`, `visible: true` для гравця) | готове поле й правило видимості |
| Ворожі піни | `WorldEnemyPin` (`mapId`, `x`, `y`); вони вже лише для ДМа (`enemy-privacy.test.ts`) | лише ДМ, запит гравцю не робимо взагалі |
| Вкладена карта | `WorldMarker.childMapId` (`toWorldMarker`), `mapHref` (`lib/utils/world/map-href.ts`) | готове |
| Зворотні посилання зі сценарію | `scenario_page_index.facts` (`PageFacts.sections[].refs[]` з `type: 'marker'`, `extractPageFacts`) | кеш уже є; новий лише вузький SQL-запит по одному маркеру (повний `loadScenarioIndex` надто дорогий для egress) |
| Посилання на сцену | шаблон `graphNodeHref` (`/campaigns/[id]/dm/scenario/[pageId]`) | готове |
| Теги | `CommaListInput` (`components/ui/comma-list-input.tsx`) | готовий список рядків через кому |
| Ключ/значення | — | спільного редактора пар немає (`ChoiceListEditor`/`EffectListEditor` доменні); новий малий `LocationFieldsEditor` з `Input` + `HudIconButton` |
| Вибір шаблону | `SelectField` | готове |
| Rich text Facts/Inside | `LocationRichEditor`, `ScenarioRichText` (стадія 1) | той самий редактор, вставка картинок уже є |
| Галерея | `useLocationImageUpload(kind 'inline')`, `FileDropZone` (`components/common/fields`), `OptimizedImage`, `ImageZoomDialog`, `discardUnusedLocationFile` | нового — лише сітка `LocationGallery`; спільного компонента галереї немає (`RecipeGallery` доменний) |
| Вкладки | `HudChipTabs` у `LocationTabs` | розширюємо тип `LocationTab` |
| Порожні стани | `EmptyState` (`components/common/states`) | готове |
| Чернетка/автозбереження/409 | `useLocationPageDraft` | розширюємо `LocationDraftValues`, не дублюємо |

Нове, бо відсутнє: `lib/constants/world-location-templates.ts`, `lib/utils/world/location-inside.ts`, `lib/server/world/location-inside.ts` (завантажувач), UI вкладок Facts/Inside і галереї.

## Рішення

1. **Авто-зібране — окреме поле відповіді**, не `page.inside` (там ручний RichDoc): `LocationPageResponse.collected: LocationCollected`. Лише в GET; PUT повертає `LocationPageSaveResponse = Omit<LocationPageResponse, 'collected'>`, хук при записі в кеш зберігає старе `collected` (`{ ...old, ...saved }`).
2. **ДМ-only розділи** (`enemies`, `scenes`) для гравця **відсутні як ключі**, не порожні масиви; відповідні запити для гравця не виконуються (egress + витоку нема фізично).
3. **Елементи без приватних полів:** `{ id, name, icon }` (+`kind` для маркерів, `status` для квестів). Ніколи `dmNote`, `description`, `notes`, `reward`, координати.
4. **Маркери всередині** рахуються лише для зони: точка (anchor) або центроїд іншої зони всередині `polygon`; без себе, без порожніх заглушок; гравцю — лише з `visibleIds`. Для точкового маркера запит маркерів карти не робиться. Ліміт `LOCATION_INSIDE_MAX = 50` на розділ.
5. **Вороги:** для зони — піни на тій самій карті всередині полігона; для маркера з вкладеною картою — піни вкладеної карти. Лише ДМ.
6. **Вкладена карта гравцю** — лише якщо `childMapId ∈ allowedMaps` (або demo/показана карта), як у `markerVisibleToPlayer`.
7. **Зворотні посилання** — лише ДМ (сценарій — інструмент ДМа). Джерело — кеш `scenario_page_index` (без перебудови в GET). Кеш оновлюється ліниво при завантаженні індексу сценарію → може відставати; приймаємо, фіксуємо в доці (див. питання 2).
8. **Шаблони:** `kind` у Zod стає `z.enum(LOCATION_TEMPLATE_KEYS).nullable()` (стадія 1 не запушена, даних із довільним `kind` у проді немає). Застосування шаблону додає відсутні ключі полів (перекладені на мову інтерфейсу ДМа в момент вставки — це вже контент ДМа) і не чіпає наявні значення. Підказка шаблону за іконкою маркера / `zone → region`.
9. **Факти (теги й поля) бачать гравці**, секретів там немає за специфікацією (секрет — лише мітка `secret` у `facts.text`). Підказка в UI для ДМа: «приховане — в тексті з міткою секрету» (див. питання 3).
10. **Галерея** — у вкладці «Лор» під текстом (гравцю — лише якщо не порожня). `gallery: string[]`, кожен URL — `ownedLocationPath`; прибрані з галереї файли видаляються через `discardUnusedLocationFile`, який тепер перевіряє і `bannerUrl`, і `gallery` (`array_contains`).
11. **Вкладки гравця:** Facts/Inside ховаються, якщо порожні (немає фактів / немає ручного тексту й `collected` порожнє). ДМ бачить усі три.
12. **Клік по маркеру в «Всередині»** відкриває його сторінку в тому ж діалозі (локальний стан `current` у `LocationPageDialog`, кнопка «Назад» до попереднього); вкладена карта — `mapHref(pathname, childMapId)`; квест — сторінка квестів; сцена — сторінка сценарію.
13. **whatsNew:** нового запису не додаємо — стадія 1 ще не в проді; розширюємо `body` запису `2026-12-05-location-page` (uk+en) і абзац довідки «Location page» у `help.json`.

## Task 1 — типи, константи, шаблони (тести першим)

- `types/world-location.ts`:
  ```ts
  interface LocationInsideItem { id: string; name: string; icon: string | null }
  interface LocationCollected {
      childMap: { id: string; name: string } | null;
      markers: (LocationInsideItem & { kind: MarkerKind })[];
      quests: { id: string; title: string; status: 'active' | 'completed' | 'failed' }[];
      enemies?: LocationInsideItem[];                                  // DM only
      scenes?: { pageId: string; title: string; sectionIds: string[] }[]; // DM only
  }
  ```
  `LocationPageResponse` + `collected`; `LocationPageSaveResponse`; `LocationPageUpdate` += `gallery`.
- `lib/constants/world.ts`: `LOCATION_GALLERY_MAX = 24`, `LOCATION_INSIDE_MAX = 50`.
- `lib/constants/world-location-templates.ts`:
  ```ts
  export const LOCATION_TEMPLATE_KEYS = ['city','village','castle','dungeon','portal','camp','landmark','region','tavern','wilds'] as const;
  export type LocationTemplateKey = (typeof LOCATION_TEMPLATE_KEYS)[number];
  export const LOCATION_TEMPLATES: Record<LocationTemplateKey, { fields: readonly string[]; tags: readonly string[] }>;
  // fields/tags are i18n leaf ids under world.location.templates.<key>.{fields,tags}.<id>
  ```
- `lib/utils/world/location-template.ts` (логіка поза константами):
  ```ts
  export function suggestTemplate(m: Pick<WorldMarker,'kind'|'icon'>): LocationTemplateKey | null;
  export function applyTemplate(facts: LocationFacts, labels: string[]): LocationFacts; // adds missing keys, keeps values, respects LOCATION_FIELDS_MAX
  ```
  4–6 полів на шаблон (напр. city: population, ruler, faction, trade, danger), без дублікатів.
- Тести `lib/utils/world/__tests__/location-template.test.ts`: усі ключі мають i18n у uk і en; `applyTemplate` не дублює ключ (порівняння trim/case-insensitive), не перезаписує значення, не перевищує ліміт, не мутує вхід; `suggestTemplate` для кожної іконки з `WORLD_MARKER_ICON_KEYS` і для зони.

## Task 2 — чиста логіка «Всередині» + доступ (тести першим)

- `lib/utils/world/location-inside.ts`:
  ```ts
  export interface InsideInput {
      marker: WorldMarker;
      mapMarkers: WorldMarker[];          // [] for point markers
      childMap: { id: string; name: string } | null;
      quests: { id: string; title: string; status: string; visible: boolean }[];
      enemies: { id: string; name: string; icon: string | null; mapId: string; x: number; y: number }[] | null; // null for players
      scenes: LocationCollected['scenes'] | null;                                                              // null for players
      viewer: { isDM: true } | { isDM: false; visibleIds: Set<string>; allowedMaps: Set<string> };
  }
  export function collectInside(input: InsideInput): LocationCollected;
  ```
  Нормалізує статус квесту як `readQuests`; сортування за `sortOrder`, потім `name`.
- Тести `lib/utils/world/__tests__/location-inside.test.ts`: точка всередині/поза зоною; зона-центроїд усередині; сам маркер виключено; заглушка виключена; точковий маркер → `markers: []`; гравець: прихований (не у `visibleIds`) маркер відсутній, невидимий квест відсутній, `enemies`/`scenes` відсутні як ключі навіть якщо передані, вкладена карта поза `allowedMaps` → `null`; ДМ бачить усе; ліміт 50; JSON-walk: немає ключів `dmNote|description|notes|reward|x|y`.
- `lib/server/world/location-page-access.ts`: замінити `markerVisibleToPlayer` на
  ```ts
  export async function playerLocationScope(campaignId, row /* marker row with map + childMap */, viewer):
      Promise<{ visible: boolean; visibleIds: Set<string>; allowedMaps: Set<string> }>
  ```
  один набір запитів (heroes → scope/show → layers → маркери карти через `readWorldMapDetail`), `visibleIds` по всій карті. Існуючі тести `location-page-handlers.test.ts` (fog → 404) мають лишитися зеленими.

## Task 3 — сервер: збір, gallery, Zod

- `lib/server/world/location-inside.ts`: `loadLocationCollected(campaignId, row, access, scope | null)` — `Promise.all` з: маркери карти (лише зона; для гравця вже є з scope — не читати двічі), вкладена карта (`select id,name`), квести (`where: { markerId, ...questScope }`, `select id,title,status,visible`), лише ДМ: піни (`mapId` зони або `childMapId`), сцени — raw SQL:
  ```sql
  SELECT i."pageId", p.title, i.facts FROM scenario_page_index i JOIN scenario_pages p ON p.id = i."pageId"
  WHERE i."campaignId" = $1 AND jsonb_path_exists(i.facts, '$.sections[*].refs[*] ? (@.type == "marker" && @.id == $id)', jsonb_build_object('id', $2::text))
  ```
  `sectionIds` — секції з ref на маркер (через `pageFactsSchema.safeParse`). Далі `collectInside`.
- `getLocationPageHandler`: читає рядок маркера один раз, `playerLocationScope` для гравця, `collected` у відповідь; `putLocationPageHandler` повертає `LocationPageSaveResponse`.
- `location-page-schema.ts`: `gallery: z.array(urlField(2048)).max(LOCATION_GALLERY_MAX).optional()`, `kind` → enum (рішення 8). Handler: кожен URL галереї `ownedLocationPath`, інакше 400 `WORLD_IMAGE_FOREIGN`; після збереження — `discardUnusedLocationFile` для прибраних (як для баннера, помилка не ламає збереження).
- `location-page-store.ts`: `gallery` у `LocationPagePatch`/`toData`; `location-file-discard.ts`: `OR: [{ bannerUrl: url }, { gallery: { array_contains: url } }]`.
- `lib/api/world.ts`: типи відповіді PUT.
- Тести (`lib/server/world/__tests__/location-page-handlers.test.ts`, `location-page-schema.test.ts`):
  - **секрет-витік (гравець GET):** секрет у `facts.text` і `inside` вирізано; JSON-walk відповіді — жодної мітки `secret`, жодного ключа `battleIds|trackIds|rollTables|enemies|scenes|dmNote`; прихований/туманний/DM-only-шар маркер у зоні відсутній за `id` і `name`; невидимий квест відсутній; вкладена карта невідомої гравцю карти → `null`; `prisma.worldEnemyPin.findMany` і `$queryRaw` для гравця **не викликались**.
  - ДМ: `collected` має маркери, квести, ворогів, сцени.
  - PUT: gallery з чужим URL → 400; прибраний файл галереї → discard; 409 за застарілого `expectedVersion` досі працює і з `facts`/`inside`/`gallery` у тілі; відповідь PUT без `collected`.
  - Zod: `kind` поза переліком → 400; `gallery` > ліміту → 400; теги/поля понад ліміти → 400; `facts.text` з чужою картинкою → 400.

## Task 4 — хук

- `useLocationPageDraft`: `LocationDraftValues` += `facts`, `inside`, `gallery`; `pick` і запис у кеш зберігають `collected`. Повертати згруповано, як зараз (`values`, `edit`, `status`, `actions`).
- dom-тест (`lib/hooks/world/location-page/__tests__`): правка `facts` і `gallery` іде одним PUT після дебаунсу; після збереження `collected` у кеші не зникає; 409 → стан `conflict`.

## Task 5 — UI Facts + Inside + Tabs

- `LocationTabs`: `LocationTab = 'lore' | 'facts' | 'inside'`, проп `tabs: LocationTab[]` (обчислює `LocationPageBody` за рішенням 11).
- `components/world/location/facts/`: `LocationFactsTab` (ДМ: `LocationTemplatePicker` + `CommaListInput` тегів + `LocationFieldsEditor` + `LocationRichEditor` для `facts.text`; гравець: `HudPill tone="meta"` для тегів, `<dl>` для полів, `ScenarioRichText`), `LocationTemplatePicker` (`SelectField`; «Застосувати» → `applyTemplate` з перекладеними мітками; запропонований — `suggestTemplate`), `LocationFieldsEditor` (`value: LocationField[]`, `onChange`; рядок = два `Input` + `HudIconButton` видалення; «Додати» до ліміту).
- `components/world/location/inside/`: `LocationInsideTab` (розділи + ручний `inside` через `LocationRichEditor`/`ScenarioRichText`; `EmptyState`, коли все порожнє), `LocationCollectedList` (один список на розділ: заголовок `.hud-label`, рядки `ds-interactive`; дії згруповано `actions={{ onOpenMarker }}`).
- `LocationPageDialog`: стан поточного маркера + «Назад» (рішення 12). `LocationPageBody` має лишитися ≤ ~7 пропсів на дочірніх; якщо перевищує file-size — винести вибір вкладки в `LocationTabPanel`.
- dom-тести (`components/world/location/__tests__`): ДМ бачить три вкладки, гравець без фактів — без «Facts»; застосування шаблону додає поля; гравець не бачить контролів редагування; клік по маркеру «Всередині» перемикає сторінку.

## Task 6 — галерея + i18n + whatsNew

- `components/world/location/LocationGallery.tsx`: сітка `OptimizedImage`, клік → `ImageZoomDialog`; ДМ: `FileDropZone` + `useLocationImageUpload(campaignId)` (`'inline'`), видалення `HudIconButton`, ліміт `LOCATION_GALLERY_MAX`. Вставляється в `LocationLoreTab`.
- `messages/{uk,en}/world.json`: `world.location.tabs.{facts,inside}`, `world.location.facts.*`, `world.location.inside.*` (назви розділів, порожні стани, «Назад»), `world.location.gallery.*`, `world.location.templates.<key>.{name,fields.*,tags.*}`.
- **Бюджет i18n:** `ROUTE_BUDGETS_KB['[id]/world']` і `['[id]/dm/world']` = 41.8 KB. Шаблони додадуть ~1–1.5 KB gzip. Імплементер **не піднімає бюджет сам**: якщо `route-budgets` тест падає — зупинитись і передати контролеру цифри; підняття — лише зі згоди власника (див. питання 1).
- `whatsNew.2026-12-05-location-page.body` (uk+en) — згадати факти, «всередині», галерею; абзац «Location page» у `messages/*/help.json`.

## Task 7 — завершення

- `docs/architecture/world-map.md` (розділ «Сторінка локації»: `collected`, правила видимості, шаблони, галерея, відставання кешу посилань), `docs/STATUS.md`.
- `pnpm cycles`, `pnpm test:ratchets` (i18n parity, file-size, props-budget, raw-controls, ui-scale, cyrillic-comments), `eslint --fix` по теках; повний `pnpm test:run` один раз; `/simplify` (1 агент); одне Opus-рев'ю.

## Перевірка (стадія 2)

Preview гілки: ДМ створює зону з двома маркерами (один на прихованому шарі), квестом (один невидимий), ворожим піном, згадкою в сцені; заповнює факти з шаблону, секрет у `facts.text` і `inside`, галерею. Гравець: у мережевій відповіді GET немає секретного тексту, прихованого маркера, невидимого квесту, `enemies`, `scenes`; конфлікт 409 у двох вкладках ДМа. Якщо preview не розгорнуто — так і сказати, не «готово».

## Вартість

Tasks 1–3 — один Sonnet-диспатч, 4–6 — один-два, 7 + рев'ю — Opus. Перед стартом глянути `/usage`.

## Рішення власника (2026-12-05)

1. Бюджети `[id]/world` і `[id]/dm/world` піднімаємо на ~1.5 KB (мінімально потрібне, кроком 0.1 KB; імплементер піднімає лише за цим рішенням і повідомляє цифри).
2. Індекс `scenario_page_index` оновлюється при збереженні сцени (**Task 3b**: знайти шлях збереження сторінки сценарію і місце, де будується індекс; після збереження оновити рядок цієї сторінки тим самим кодом, що будує індекс; без нового механізму; тест). Рішення 7 про відставання кешу знімається: у доках — «оновлюється при збереженні сцени».
3. Перемикача «секретне поле» немає; у UI підказка ДМу: приховане — в тексті з міткою секрету.
