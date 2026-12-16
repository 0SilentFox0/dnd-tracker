# Хвости головної гравця: легкий лист і переклади лише гравцю

Гілка `fix/player-dashboard-tails` (від локального main `4860a9301`). Пункти 1–2 зі списку хвостів, решта (підскок після кидка, props-budget `FormPageSkeleton`, нестабільні тести, вирівнювання превʼю мапи) спеки не потребують.

## 1. Summary-варіант листа для картки героя

### Що читає картка (перевірено по коду)

`HeroSummaryBody`/`HeroHp`/`HeroResources`, `SheetRollProvider`/`SheetRollDialog`, d20 `StatsTab section="top"` + `QuickChecks`, wfrp `StatsTab` + `CorruptionBlock` читають: `system`, `viewer`, `review`, `identity`, `rest`, `progression`, `slots`, `pact`, `abilities`, `saves`, `skills`, `systemSlot`. У HOMM немає власного `ui/`, він іде через d20.

Не читають: `spells`, `items` (artifacts/attunement/grid), `story.chapters`, `personalSkill`, `sheetEffects`, `immunities`.

### Рішення

- `GET …/characters/[characterId]/sheet?view=summary` → `readCharacterSheet(…, { view })` → `buildSheetFor(…, { view: 'summary' })`. Цей варіант не викликає `loadBookSpellsByIds` і `loadStoryChapters`, а `sheetArtifacts`/`attunement` віддає порожніми. Форма відповіді — той самий `CharacterSheet`, тож ті самі компоненти працюють без розгалужень.
- `loadSheetChoices` лишається: d20 `SheetBlock` бере з `choices.skills/expertise` володіння навичками (`systems/d20/rules/sheet/block.ts`). Без нього бонуси навичок на картці були б неправильні.
- Кеш: окремий ключ `characterKeys.sheetSummary(c, id) = ['character-sheet', c, id, 'summary']`.
  - Повний лист (`sheet(c, id)`, засіяний через `PrefetchedQuery` на сторінці персонажа) ніколи не отримує неповних даних.
  - Інвалідації `sheet(c, id)` і `sheet(c)` префіксні (TanStack за замовчуванням), тож оновлюють і summary. Треба перевірити, що жоден виклик не передає `exact: true`.
  - Оптимістичний `useSlotToggle` (`withSlotsSpent`) застосовується до обох ключів.
- Новий хук `useCharacterSheetSummary` поруч із `useCharacterSheet`. `HeroSummary` використовує його.
- SSR-префетч не робимо: `buildCharacterParticipant` важкий і блокував би перший HTML головної, а виграш був би лише один round-trip.

### Перевикористання
`buildSheetFor`, `buildCharacterSheet`, `readCharacterSheet`, `campaignGet`, `characterKeys`, `ProfileProvider` — без нових типів.

### Тести
- `buildSheetFor` з `view: 'summary'` не викликає лоадери заклинань і глав, а `skills`/`saves`/`abilities` дорівнюють повному варіанту.
- Route парсить `view` (невідоме значення → повний лист).
- Ключ summary ≠ ключ повного листа, і інвалідація `sheet(c, id)` його зачіпає.

### Замір
Розмір відповіді (gzip/raw) повного листа і summary для героя гравця HOMM5 на локальній копії. Кількість запитів до БД — за Prisma query log або за кодом лоадерів.

## 2. Переклади картки — лише гравцю

### Рішення

- `ROUTE_SCOPES['[id]']` повертається до `['dashboard', 'rules']`. Прибираються `ROUTE_CORE_DROP['[id]']` і `ROUTE_SYSTEM_PAGE['[id]']`.
- Новий рольовий скоуп у `lib/i18n/route-scopes.ts`:
  - `ROLE_SCOPES: { '[id]': { player: { packs: ['characterSheet', 'abilityDisplay'], drop: HERO_CARD_DROP, systemPage: 'dashboard' } } }`;
  - `roleNamespaces(route, role, system)` — повертає namespaces ролі без тих, що вже є в `routeNamespaces(route, system)`.
- `lib/i18n/role-scope.tsx` — серверний `RoleScope({ route, role, campaignId, children })` на `ExtendLocaleScope`.
- `components/campaigns/dashboard/PlayerHeroSection.tsx` — серверна обгортка: `<RoleScope route="[id]" role="player">` → `SystemGate` → `PlayerHeroCard`. Сторінка рендерить її лише для гравця.

### Тестова інфраструктура
Файл із `<RoleScope route="…" role="…">` — це «рольовий корінь»:

- `routeGraph(page)` не заходить у рольовий корінь (через `reach(…, { skip })`) і повертає `roleRoots: { file, route, role }[]`.
- `roleGraph(root)` — окремий граф від кореня. Його `uses` і `systemReads` мають вкладатися у `ALWAYS + routes сторінки + roleNamespaces`. Перевірку `reads only namespaces in its scope` і системний тест додаємо для кожного рольового кореня, а не вимикаємо.
- Перевірка «no unused namespaces» охоплює й ролі: namespace ролі має читатися рольовим графом.
- `scope-size`: `[id]` для ДМ ≈ 30 KB (виміряне значення + запас за правилом файлу); новий `ROLE_BUDGETS_KB['[id]:player']` = route + role.
- Тест-самоперевірка: якщо прибрати `RoleScope` або namespace з ролі, тест гравця має падати.
