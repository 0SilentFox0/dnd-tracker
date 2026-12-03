# Трекер: хвости епіку аудиту 2026-11-28

Джерело: `docs/superpowers/plans/2026-11-28-audit-fixes.md` — розділи «Хвости Q0»…«Хвости Q6», «Рішення Q5», «Хвости поза планом», «Питання власнику».
Статус: тріаж (крок 0) виконано 2026-12-02 на локальному `main` 408a29e94 (Q0–Q7 у main, НЕ запушено). Коду не змінено.
Правила виконання: `docs/superpowers/plans/2026-12-02-audit-tails-prompt.md` (одна смуга на сесію, worktree `../dnd-tracker-t<N>`, гілка `fix/tails-t<N>-<slug>`, SDD Sonnet-виконавцями, одне фінальне Opus-ревʼю, гейти, live-run для UI/бою, мердж — за «так» власника) плюс «Загальні правила» плану аудиту (функція ≤120, оркестратор ≤80, файл ≤500, хук ≤300, компонент ≤250; ratchet лише зменшується; поведінка не змінюється, якщо пункт не клас **fix**).

Класи: **fix** — дефект/недоробка; **refactor** — борг за цілями плану; **prod** — потребує деплою/прод-даних; **won't fix** — свідомо лишено, закрито з причиною; **owner** — рішення власника; **закрито** — уже виконано/прийнято в плані.
Колонка «Акт.»: актуальність на `main` 408a29e94 (grep-перевірка 2026-12-02 виконана): «так» / «вже на main: …» / «змінилось: …» / «не перевіряється grep-ом» (потрібен live-run/UI/прод).

## 1. Усі пункти

### Q0

| | Id | Опис | Клас | Смуга | Акт. |
|---|---|---|---|---|---|
| [x] | Q0-1 | `useBattleViewMode`, `useFogMemory` → `createStorageValue` (врахувати відмінну семантику; міжвкладкова синхронізація — як у `useHudVisibility`) | refactor | T7 | так: `useBattleViewMode.ts:19,43` і `useFogMemory.ts:35,100-104` читають/пишуть `window.localStorage` напряму; `createStorageValue` вже є в `lib/hooks/common/storage-value.ts` (4 споживачі) → **виконано T7** cb1809ef8: обидва на `createKeyedStorage`+`createStorageValue` (null → removeItem); ключі/формати ті самі; view-mode тепер синхронізується між вкладками |
| [x] | Q0-2 | ~24 ручні Escape-слухачі → `useEscape` (спершу опція window-цілі без `preventDefault`) | refactor | T7 | так: 32 `addEventListener("keydown")` поза тестами, у 20 файлах є `Escape`; `useEscape` використовують лише 5 файлів → **виконано T7** 9bf6dc67f: `useEscape` з опціями target/capture/preventDefault/skipHandled, 17 слухачів перенесено; ratchet `escape-listeners.test.ts` із залишком 2 (`usePinGesture` — слухач живе в жесті, `MapWorkbench` — спільний обробник клавіш зі stopPropagation); `onKeyDown` елементів — поза обсягом |
| [x] | Q0-3 | Локальний `signed` у `TablesSection.tsx`, `damage-breakdown.ts` — won't fix: інша семантика знаку | won't fix | — | — |
| [x] | Q0-4 | Інші локальні `clamp` (діапазон/округлення) — won't fix: інша семантика, механічна заміна змінить поведінку | won't fix | — | — |
| [x] | Q0-5 | `TurnCountdown` має власний інтервал → `useNow` (якщо крок/вирівнювання сумісні; інакше won't fix) | refactor | T7 | так: `TurnCountdown.tsx:28` свій `setInterval(…, 250)` зі стартом `started`; `useNow(stepMs, active)` існує (`lib/hooks/common/useNow.ts`) — кроки сумісні, але лічильник рахує від `started`, не від `Date.now()` кожного кроку → **виконано T7** cb1809ef8, c42ebc358: `useNow(250, !expired)`, повторний старт через `key={seconds}` |
| [x] | Q0-6 | Inline-clamp: 130 файлів у `ratchets/clamp-inline-exempt.json` (після Q2 — 128) → канонічний `clamp`, де семантика тотожна; ціль — baseline ≤60 | refactor | T8 | змінилось: `ratchets/clamp-inline-exempt.json` = 124 файли (було 130/128); ціль ≤60 лишається → **виконано T8** b8221bc16: 82 файли на `clamp` (тотожні форми; `max(lo,min(hi,x))` лише з літеральними lo≤hi), 2 повернуто як було (читалися навпаки) — baseline 124 → 43 |
| [x] | Q0-7 | `lib/utils/api/api-auth.ts` імпортує `@/lib/db` — won't fix: перенос зачіпає 159 імпортерів, лишається в ratchet `utils-no-server-imports` | won't fix | — | — |
| [x] | Q0-N1 | `clearFallenEffects` через `removeEffects` повертає maxHp при знятті виснаження — прийнята зміна поведінки (примітка) | закрито | — | — |
| [x] | Q0-N2 | `useHudVisibility` отримав синхронізацію між вкладками — примітка | закрито | — | — |
| [x] | Q0-M4 | Ріст `ratchets/*.json` ручною правкою не ловиться — порівняння з `main` (`git show main:ratchets/…`) у ratchet-тестах/pre-push | refactor | T8 | так: `scripts/shared/ratchet-growth.ts` `growthOf` порівнює з попереднім станом файлу на диску (`readCountsFile`), `git show main:` ніде не використовується; pre-push лише `pnpm test:ratchets` → **виконано T8** 1ba93f428, 47d178828: `pnpm ratchets:vs-main` (також у pre-push зі stdin-рефами, база — remote sha / merge-base з `origin/main`), ріст лише з трейлером `Ratchet-growth:`; новий ratchet-файл — не ріст |
| [x] | Q0-M5 | `counterOutcome` мовчки губить рядок відповіді без `label.result`; opportunity посилається на ключ `retaliationLog.result` (модульний namespace) — **зроблено `ad5258091`**: core-ключ `battleLog.offTurn.counterResult`, opportunity на ньому | fix | T1 | так: `lib/utils/battle/view/counter-outcome.ts:~35-46` повертає `undefined`, якщо у модуля нема `label.result`; `systems/opportunity/meta.ts:19` і `systems/retaliation/meta.ts:15,30` досі `retaliationLog.result` |
| [x] | Q0-M6 | `noLair.toggleRef` пише оманливий рядок у лог для прямого PATCH без модуля lair → 4xx — **зроблено `ad5258091`/`789eb44c1`**: 422 `BATTLE_PARTICIPANT_FEATURE_UNAVAILABLE` до перемикання, лог не пишеться | fix | T1 | так: `patch-participant-mutation.ts:58` без перевірки `present`; `noLair.toggleRef` (`lib/utils/battle/actions/none.ts:45`) пише `REJECT.noSuchAbility` у лог |
| [x] | Q0-M12 | cycles-ratchet рахує ріст лише за входженням файлів у SCC (не ловить ріст ребер/розміру SCC) | refactor | T8 | так: `scripts/shared/cycles.ts` `diffBaseline`/`cycleFileCounts` рахують файли в SCC (`f -> 1`), ріст ребер/розміру SCC не ловиться; `ratchets/import-cycles-baseline.json` зараз `[]` → **виконано T8** 1ba93f428, 47d178828: записи SCC `… #<ребра>`, ріст файлів/ребер — помилка; старі записи порівнюються за складом |

### Q1

| | Id | Опис | Клас | Смуга | Акт. |
|---|---|---|---|---|---|
| [x] | Q1-1 | `participantDistance` не замінено в `anchored-zone.ts:62`, `frenzy.ts:23`; `berserk.ts` тай-брейк — won't fix: інша семантика (позиції/клітинки, випадковий тай-брейк) | won't fix | — | — |
| [x] | Q1-2 | `add-participant-mutation.ts:237-256` — won't fix: вставка з умовним `turnIndex++`, не перепривʼязка | won't fix | — | — |
| [x] | Q1-3 | `persist-consumables` читає гаманець у `loadSpendContext`; запис `system-surface` 6→3+3 — поведінка та сама, лишено | won't fix | — | — |
| [x] | Q1-4 | `maze-mutation.ts:3`: невикористаний імпорт `mazeActionSchema` — **зроблено `c3e3b4992`** | fix | T1 | так: `lib/server/battles/mutations/maze/maze-mutation.ts:3` імпортує `mazeActionSchema`, 1 входження (лише імпорт) |
| [x] | Q1-5 | `slotKeyFor` у `counter-window/deps.ts` читає `spellSlots`/`slotRestoreOrder`/`slotLevel` напряму → `ruleSystemOf(...).magic.resource.slotKeyFor(level)` | refactor | T2 | вже на main: `lib/server/battles/mutations/counter-window/deps.ts:69` `ruleSystemOf(rules).magic.resource?.slotKeyFor(reactor, level)`; прямих `spellSlots`/`slotRestoreOrder` у `counter-window/` нема (Q1.2 0c94777f8) |
| [x] | Q1-6 | M5: подвійний catch `planAudio` у `pipeline/run-battle-mutation/persist.ts` і `pipeline-deps.ts` → один — **зроблено `c3e3b4992`/`85777f3ad`**: catch лише в `pipeline-deps`, `planAudio` повертає `void` | refactor | T1 | так: `catch` двічі — `pipeline/run-battle-mutation/persist.ts:37-41` і `lib/server/battles/pipeline-deps.ts:54-60` (обидва `console.error [battle-plan] audio command failed`) |
| [x] | Q1-7 | `reanchorTurnIndex` мапить -1 → 0 — won't fix: ніхто не пише -1 | won't fix | — | — |
| [x] | Q1-8 | `grid/index.ts` лишає `export * from interaction` (~25 споживачів) → імпорти з `@/lib/utils/battle/interaction` + ratchet проти реекспорту | refactor | T8 | так: `lib/utils/battle/grid/index.ts:31` `export * from '@/lib/utils/battle/interaction'`; ratchet-тесту проти реекспорту нема (`ratchets/grid-square-only.json` — інший) → **виконано T8** 8221c9cf9, 377a8c00b: реекспорт прибрано, 16 споживачів на `@/lib/utils/battle/interaction`, ratchet-тест `grid-barrel-no-interaction` |

### Q2 (wfrp)

| | Id | Опис | Клас | Смуга | Акт. |
|---|---|---|---|---|---|
| [x] | Q2-1 | Q2.5: усі функції wfrp >120 розбито (270190e50, aef00983b) | закрито | — | — |
| [x] | Q2-2 | `rules/traits/recipes.ts:41` `e as unknown as Effect` — потрібен спільний тип/реєстр ефектів wfrp↔core | won't fix | — | власник 2026-12-02: лишити один локалізований каст з коментарем, спільний реєстр ефектів не виправдовує епік |
| [x] | Q2-3 | `slots.ts` `shapeOf` — один контрольований каст — won't fix: Zod-валідація змінила б поведінку | won't fix | — | — |
| [x] | Q2-4 | `RestBadges` wfrp vs d20 — won't fix: різна форма даних (`SHEET_SLOT` vs `sheet.rest`) | won't fix | — | — |
| [x] | Q2-5 | `inflictWounds` не замінено в `grapple-mutation`, `steps/fumble.ts`, `magic/miscast.ts:109` — won't fix: різна семантика (location, без round, channelledSl) | won't fix | — | — |
| [x] | Q2-6 | `requireOwnTurnActor` не в `frenzy/passion/channel/dispel/fortune-condition`, `assertParticipantMomentum` лише в 3 — won't fix: інші повідомлення/порядок/anyTurn | won't fix | — | — |
| [x] | Q2-7 | `resolveAttackCore` розбито за фазами ranged/melee, не за кроками плану — примітка | закрито | — | — |
| [x] | Q2-8 | `MomentumPanel` — незалежні секції відновлено (b7788f0ae), ревʼю/simplify виправлено | закрито | — | — |
| [x] | Q2-9 | Live-run wfrp не завершено: стан «Спринт» після «Цілитися»; каст до кінця (DM-закляття зупинилось на виборі цілі) — дорозібрати як можливий дефект | fix | T3 | **не дефект (live-run 2026-12-03, prodcopy, редакція `canon5e`)**: «Цілитися» → +1 SL, дію витрачено; «Спринт» → кидок, валідний стан; каст героєм і ДМ'ом до результату в лозі. Колишня «зупинка на виборі цілі» — коректна відмова «Поза дальністю» (сторони ~18 клітинок); Momentum/Aim є лише в `canon5e` (не в `legacy`) |
| [x] | Q2-10 | `/dm/battles/new` при прямому заході: «No definition for base module: d20» (3/3), «Спробувати ще раз» лікує — ймовірно, корінь реєстру систем не встановлений у графі маршруту (`system-install-entries`) — **зроблено `c3e3b4992`/`8a746c000`**: корінь — `useBattleSetup` викликав `hitModelOf` з d20-fallback до завантаження правил; тепер — засіяна гейтом система | fix | T1 | не перевіряється grep-ом (live-run `/dm/battles/new` прямий захід); `lib/__tests__/system-install-entries.test.ts` існує, змін у `app/.../battles/new` після Q2 не знайдено |
| [x] | Q2-11 | Панель Momentum лише в «Канон 5e» (бульбашка героя), `MyHeroPanel` поза тестами не змонтований | fix | T3 | власник 2026-12-02: в T3 зʼясувати, як гравець wfrp бачить Momentum — є інший шлях → видалити `MyHeroPanel`, нема → змонтувати; так: `components/battle/participants/MyHeroPanel.tsx:38` — єдине входження поза тестами, ніде не змонтований (рішення власника, питання 3); **T3 1bf9d9a53**: гравець wfrp бачить Momentum через `TokenBubble` → `HeroStatesPanel`; `MyHeroPanel` видалено (+4 i18n-ключі), слот-тест `ConditionTestPanel` |

### Q3 (світ / мапи)

| | Id | Опис | Клас | Смуга | Акт. |
|---|---|---|---|---|---|
| [x] | Q3-0 | `fix/q3-tails`: ревʼю 0C/0I, 75cd7e5d2, 6b4fa08d5, повний прогін, live-run | закрито | — | — |
| [x] | Q3-1 | Флакі `components/battle/scene/__tests__/dock-click-through.test.tsx`: стан `useHudBlock('tools')` протікає між тестами у спільному воркері → скидання в `afterEach` | fix | T3 | так (ймовірно): `dock-click-through.test.tsx` має лише `afterEach(cleanup)`, скидання `useHudBlock` нема; флак — не перевіряється grep-ом; **T3 1bf9d9a53, 01430fc59**: `resetHudVisibility()` у `beforeEach` dock-click-through і `afterEach` useHudVisibility.test; 20/20 у спільному воркері |
| [x] | Q3-2 | Desktop 1440×757: ініціатив-бар перекриває «−/+» камери бою (`MapCameraControls`), клік не доходить | fix | T3 | не перевіряється grep-ом (live-run 1440×757); `MapCameraControls` останній раз змінювався в 803cd7d3c (phone), не Q3; **T3 1bf9d9a53, 884fafab8**: ширина ініціатив-бару резервує смугу камери (`--hud-top-w`+13rem, `--hud-side-w`+9.5rem); live-перевірка 1440×757 — після P |
| [x] | Q3-3 | Зона світу: перший клік після `Z` ніби не додає вершину (підказка «(2)» після 3 кліків) — не підтверджено | fix | T4 | не перевіряється grep-ом (live-run редактора світу) → **не відтворюється (T4, 2026-12-03)**: `Z` + 3 кліки → «(3)» на main і на до-Q3 aa9b7b789; перший клік рахується й при виборі кнопкою |
| [x] | Q3-4 | «Почати арт» показує чорне полотно (старий фон лише на мінімапі) — порівняти з до-Q3 | fix | T4 | не перевіряється grep-ом (live-run map art) → **не відтворюється (T4, 2026-12-03)**: чорного полотна нема; main і до-Q3 aa9b7b789 піксель у піксель однакові — арт навмисно замінює фон (`MapStage.tsx:180-181`), `sceneFromMap` переносить лише стіни/двері/blocked; фон під артом — власник 2026-12-03: лишити як є |
| [x] | Q3-5 | «Зір героїв» без токенів — туману на екрані DM не видно (можливо, очікувано) — перевірити | fix | T4 | не перевіряється grep-ом (live-run «Зір героїв») → **очікувано (T4, 2026-12-03)**: це режим туману бою; DM у редагуванні бачить усе (`dmEditing`), на main і до-Q3 однаково, `useBattleMapFog.ts` без змін |
| [x] | Q3-6 | `useWorldSelection.select/setEnemyId` — застарілий `s.mapId` після async `onEnemy` — won't fix: нешкідливо, як і до Q3 | won't fix | — | — |
| [x] | Q3-7 | `WorldMapView` трохи >120 рядків → ≤120 | refactor | T4 | змінилось: `components/world/map/WorldMapView.tsx` 156 рядків, `WorldMapView` 22-156 = ~135 (>120) → **виконано T4** e5d72967b, 13743693b: `MapSheet` + `MapOverlay` у `components/world/map/view/`, функція 119 рядків, розмітка й props ті самі |
| [x] | Q3-8 | `FogSurface` setup-колбек ~115 — won't fix: у межах ≤120 | won't fix | — | — |
| [x] | Q3-9 | `viewport-math.clampOffset` не на `clampAxisOffset` — won't fix: float-хвіст змінить поведінку; `wheelDeltaPx` лише в `useGraphViewport` — єдиний споживач | won't fix | — | — |
| [x] | Q3-10 | `library-service` без UVTT/міжкампанійного копіювання — won't fix: це фіча (див. map-pack formats), не борг аудиту | won't fix | — | — |

### Q4 (battle UI)

| | Id | Опис | Клас | Смуга | Акт. |
|---|---|---|---|---|---|
| [x] | Q4-1 | Q4.4 крок 2: 5-й контекст «UI-хром» (`selectedId/dialogs/connection/playerView/toast/result/log`, мемо по полях) + перевід 4 «scene»-хуків (`useSpellBook/useSpellCastSubmit/useAttackWizard/useAttackSubmit`) з `ReturnType<typeof useBattleScene>`; включно з M1 (`useBattleMapScene` на повному `useBattleScene`). Ціль: зайвих рендерів <20% (вимір `.superpowers/sdd/2026-11-28-audit-fixes/q44-measure/`) | refactor | T3 | змінилось: `ReturnType<typeof useBattleScene>` лишився у 3 файлах (`useAttackSteps.ts`, `useAttackActions.ts`, `spellBookActions.ts`); контексти Data/Intents/Actions є (`sceneContextHooks.ts`), 5-го «UI-хром» нема; **T3 29f875584, 884fafab8**: 5-й контекст `BattleSceneChromeContext`; attack/spell хуки, `usePlayerTurn`, `useMoraleRoll`, ~19 chrome-споживачів, `useBattleMapScene` — на слайсах; повний `useBattleScene()` лишився лише в `useMazeMaskValue` (переносить значення в `BattleSceneContext`); рендери перевірено тестами `scene-slices` (скрипта q44 у репо нема) |
| [x] | Q4-M2 | `ParticipantModeMark` малює позначки всіх режимів, а не активного | fix | T3 | так: `components/battle/modes/ParticipantModeMark.tsx` рендерить `MARKS` усіх `MAP_MODE_UI`, без фільтра активного режиму; **T3 1bf9d9a53**: лише позначка активного режиму (`modeUiOf(battle.map)`); тест `participant-mode-mark` |
| [x] | Q4-M3 | Ratchet `battle-core-no-mode` жорстко має `/maze/` → будувати з `MAP_MODE_REGISTRY`; сканувати також `lib/hooks/battles`, `lib/server/battles`, `app/` | refactor | T8 | так: `lib/__tests__/battle-core-no-mode.test.ts:12` `MODE_WORD = /maze/gi`; `CORE_DIRS` = `components/battle`, `lib/hooks/battle`, `lib/utils/battle` (без `lib/hooks/battles`, `lib/server/battles`, `app/`) → **виконано T8** 9f9d94577, 47d178828: слово з `MAP_MODE_REGISTRY`, + `lib/hooks/battles`, `lib/server/battles`, `app/`; exempt +9 файлів (наявні входження, трейлер у коміті) |
| [x] | Q4-M7 | `useStableActions` ставить стан під час рендеру (подвійний рендер контекстів); `stabilize` має повертати `last` без змін; тест на зміну лише `isPending` | fix | T3 | так: `lib/hooks/battle/scene/useBattleSceneSlices.ts:52-56` `useStableActions` викликає `setStable` під час рендеру; `stabilize` вже повертає `last` при рівності; **T3 29f875584**: `useStableActions` — `useMemo` за полями мутацій, без setState у рендері; тест на незмінну identity |
| [x] | Q4-M8 | Порядок хуків у `useBattleMapScene` змінився (palette-exclusivity перед camera/view) — перевірити в live-run | fix | T3 | не перевіряється grep-ом (порядок хуків у `useBattleMapScene` — live-run); **T3 29f875584**: аналіз — порядок задано залежностями даних (tools → model/view), palette-exclusivity і camera — незалежні ефекти; live-перевірка — разом із live-run після P |
| [x] | Q4-M10 | `useConditionsForm` має d20-літерали (`frightened/charmed/exhaustion/constitution`) у core-хуку → `conditionSet`/правила системи | refactor | T8 | так: `useConditionsForm.ts:14` `SOURCE_CONDITIONS = ['frightened','charmed']`, `:44` `'constitution'`, `:61,76` `exhaustion` + `MAX_EXHAUSTION` → **виконано T8** 8221c9cf9, 377a8c00b: `conditionSet.form` (`sourced`, `maxLevels`, `saveAbility?`), d20 задає словник; без rules типова характеристика `ABILITY_KEYS[0]` (умову тоді не обрати) |
| [x] | Q4-M11 | `no-restricted-imports` для `components/battle/dev/**` і `lib/hooks/battle/dev/**` поза `app/dev` | refactor | T8 | так: `eslint.config.mjs:766` лише виняток `!@/lib/hooks/battle/dev`; `no-restricted-imports` для `components/battle/dev/**` нема (теки існують) → **виконано T8** 9f9d94577, 47d178828: ESLint `battle-dev/zone` (alias + відносні `./dev`, `../dev` у `components/battle`, `lib/hooks/battle`) |
| [x] | Q4-M12 | Слабкі тести: `scene-slices` не перевіряє нові data/error/variables мутації; `hp-label` — таблиця 7 ролей для d20/wfrp | refactor | T3 | частково: `scene-slices.test.tsx` існує; чи покриває нові мутації і `hp-label` 7 ролей — не перевіряється grep-ом; **T3 29f875584, 01430fc59**: `scene-slices` — data/error/variables + chrome + реальна перевірка identity; `hp-label` — 7 ролей × d20/wfrp |
| [x] | Q4-2 | Функції >120: `MyTurnControls` (~150), `useMyTurn` (~156), `ConditionsDialogBody` (~214), `useBattleMapScene` (~126) | refactor | T3 | змінилось: `MyTurnControls` 28-178 = 151, `useMyTurn` 26-183 = 158, `ConditionsDialogBody` 56-269 = 214, `useBattleMapScene` 39-163 = 125 (усі >120); **T3 cf737fa52, 29f875584**: `MyTurnControls` ~106, `useMyTurn` 99, `ConditionsDialogBody` ~75, `useBattleMapScene` 116 |
| [x] | Q4-3 | `ActiveBattleBanner`↔`BattleRow` — спільний лише `deleteBattleAction` — won't fix: тести мокають хуки через барель, обʼєднаний хук не виправданий | won't fix | — | — |
| [x] | Q4-4 | FX `wing` у `might.ts`/`phoenix.ts` — won't fix: різна геометрія, не дублі; `DemoBattleSandbox` видалено | won't fix | — | — |
| [x] | Q4-5 | `mazeWakeRound`/`mazeEvent` у ratchet-baseline (10 у 6 файлах) — won't fix: перейменування persisted-полів потребує міграції даних; `.maze-*` у CSS поза ratchet | won't fix | — | — |
| [x] | Q4-6 | Виняток eslint `!@/lib/hooks/battle/dev` відкриває всю теку — won't fix: gitignore-семантика; покривається Q4-M11 | won't fix | — | — |

### Q5 (d20 + модулі)

| | Id | Опис | Клас | Смуга | Акт. |
|---|---|---|---|---|---|
| [x] | Q5-1 | `usageCategories` показує artifactSets за даними, не за `contentKinds` — won't fix: суворе гейтування змінило б показ | won't fix | — | — |
| [x] | Q5-2 | `systems/d20/rules/actions/grapple.ts` 569 рядків (зараз `wc -l` = 581) → тека `grapple/`, файли ≤500 | refactor | T5 | так: `systems/d20/rules/actions/grapple.ts` = 581 рядок (>500)  **T5 8eac8ed94**: тека `grapple/` (actions 175, contest 175, links ~140, escape 97, types, index — той самий API), найдовша функція `runShove` 79 |
| [x] | Q5-3a | Функції >120 у правилах d20/модулів: `resolveOpportunityAttacks` 147, `applyCondition5e` 138, `resolveD20Attack` 126 | refactor | T5 | так: `resolveOpportunityAttacks` 56-202 = 147 (`systems/opportunity/rules/opportunity.ts`), `applyCondition5e` 77-214 = 138, `resolveD20Attack` 61-186 = 126  **T5 f14f6ea74, 8eac8ed94**: `resolveOpportunityAttacks` 115, `applyCondition5e` 94, `resolveD20Attack` 71 (pure-хелпери, поведінка незмінна) |
| [x] | Q5-3b | Редактор класів: `EditorTable` 199, `ProgressionPanel` 198, `ClassFeaturesEditor` 189, `ClassForm` 176, `ClassProgressionMap` 174, `SubclassesEditor` 139, `ClassColumnsEditor` 135 — **зроблено `eff97522e`/`d3f4d4779`**: усі 7 ≤120 (найбільша 116); частини поруч/`parts/`, хуки в `systems/{d20,skilltrees}/hooks/` | refactor | T6 | так: `EditorTable` 199, `ProgressionPanel` 198, `ClassFeaturesEditor` 189, `ClassForm` 176, `ClassProgressionMap` 174, `SubclassesEditor` 139, `ClassColumnsEditor` 135 (числа збігаються) |
| [x] | Q5-3c | Дерева навичок: `SkillTreeEditor` 171, `SkillsList` 154, `SkillCreateForm` 135, `useSkillTreeTransfer` 131 — **зроблено `eff97522e`/`d3f4d4779`**: усі 4 ≤120 (найбільша 118); частини поруч/`parts/`, хуки в `systems/{d20,skilltrees}/hooks/` | refactor | T6 | так: `SkillTreeEditor` 171, `SkillsList` 154, `SkillCreateForm` 135, `useSkillTreeTransfer` 131 (збігаються) |
| [x] | Q5-3d | Лист персонажа: `CharacterCombatParams` 139, `StatsTab` 134, `SlotPicker` 125, `OfferList` 126 — **зроблено `eff97522e`/`d3f4d4779`**: усі 4 ≤120 (найбільша 105); частини поруч/`parts/`, хуки в `systems/{d20,skilltrees}/hooks/` | refactor | T6 | так: `CharacterCombatParams` 139, `StatsTab` 134, `SlotPicker` 125, `OfferList` 126 (збігаються; `SlotPicker`/`OfferList` у `systems/skilltrees/ui`) |
| [x] | Q5-3e | Інше: `ArtifactSetForm` 187, `CritChoiceForm` 152 — **зроблено `eff97522e`/`d3f4d4779`**: обидві ≤120 (106, 110); частини поруч/`parts/`, хуки в `systems/{d20,skilltrees}/hooks/` | refactor | T6 | так: `ArtifactSetForm` 187; `CritChoiceForm` 152 (у `systems/d20/ui/battle/crit-choice/CritChoiceDialog.tsx`) |
| [x] | Q5-4 | `registerD20Ext` без перевірки колізії ключів (dev-warn або ідемпотентність для того самого кодека) + дубль `flag` у `systems/{offhand,inspiration}/rules/ext-codec.ts` → спільний через `rules/public.ts` | refactor | T5 | так: `systems/d20/rules/state.ts:24` `registerD20Ext` — голий `codecs.set`, без перевірки колізії; `flag` продубльований у `systems/offhand/rules/ext-codec.ts:10` і `systems/inspiration/rules/ext-codec.ts:11`  **T5 f14f6ea74, 5073af44b**: runtime лишився заміною (throw ламав би Next dev HMR — Opus-ревʼю), колізію ловить статичний тест `systems/d20/__tests__/rules/ext-keys-unique.test.ts`; `readTrueFlag` один у `state.ts` через `public.ts` |
| [x] | Q5-5 | `d20State(p)` містить `lair`/`retaliation`; невалідний ext відкидається при наступному записі — прийнята поведінка (примітка) | закрито | — | — |
| [x] | Q5-6 | `isMonster5e(unit)` (`lib/utils/units/monster.ts`) і `unit.cr` у `from-unit.ts` — 5e-терміни в ядрі (позначено «у Q7» — перевірити, чи Q7 закрив) | refactor | T2 | вже на main: `isMonster5e` — 0 входжень у репо, `from-unit.ts` без `cr` (Q7 c0f508727 participant.unitStatblock hook); `lib/utils/units/monster.ts` лишається з 5e-хелперами (`unitXp`, `monsterSaveDc`, `multiattackAbilities`) — окремо не відстежувалось |
| [x] | Q5-M1 | У не-d20 базах `mark` з `amount` більше не дає утримуваний кубик/ридер (`marks.ts:32-65`, `crit-choice/gate.ts:34`) — власник 2026-12-02: grep шаблонів wfrp/classless — не використовують → won't fix (ридер — d20-концепт), використовують → повернути через слот системи — **won't fix** (рішення власника): ридер — d20-концепт; єдина не-d20 база wfrp, шаблони `grim-d100` не містять `mark` | fix | T1 | змінилось: `marks.ts:35-50` тримає кубик лише через `ruleSystemOf(rules).combat.heldDie` (є тільки в `systems/d20/index.ts:86`); `crit-choice/gate.ts:~34` через `opts.heldDie` — поведінка для не-d20 та сама, потрібне рішення власника (питання 2) |
| [x] | Q5-M6 | `D20_PRESETS` літералом у `eslint.config.mjs` — у плані «Q7: генерується з meta» (перевірити) | закрито | — | вже на main: `eslint.config.mjs:185-190` `D20_PRESETS` у блоці `// <systems:generated>` (d20, dnd5e, homm) |
| [x] | Q5-Q7a | `HeroProgress` без лексики skill-tree (Q7, `declare module` d20) | закрито | — | — |
| [x] | Q5-Q7b | Видалити `legacyLair` fallback (`systems/lair/rules/state.ts`), коли `active-battles-report` = 0 на проді | won't fix | P | **P 2026-12-03:** після бекфілу й видалення 4 тестових боїв HOMM5 на проді лишились легасі-рядки в «Graveyard» (Vecna) і demo-battle-maze (Example Demo) — власник їх лишає: resistSpent 7, lair 6 → fallback лишається (дешеве читання; повернутись, якщо ці бої видалять) |
| [x] | Q5-Q7c | `resistSpentOf` (`systems/lair`) читає `battleData.lair.resistSpent`, коли `ext.lair` є, а `legendary.resistSpent` нема; лічильник такі рядки не рахує — розширити лічильник перед видаленням fallback — **вже на main**: `legacyResistSpentShape` (`systems/lair/rules/state.ts`) → «легасі форми resistSpent N» у звіті, тест `battle-state-plan.test.ts`; рахує надмножину (без умови `ext.lair`) — для перевірки «=0» достатньо | prod | P | так: `resistSpentOf` читає `legacyLair(p.battleData)?.resistSpent` (`state.ts:65`); `active-battles-report.ts` не містить лічильника `resistSpent` |
| [x] | Q5-Q7d | Видалити legacy `moraleCap` (`systems/morale/rules/cap.ts`), коли `легасі moraleCap 0` на проді | won't fix | P | `backfill-morale-cap-ext --apply` на проді 23/23 (активні: 25 → 2, решта 2 — undo-історія demo-grove); **P 2026-12-03:** після бекфілу й видалення 4 тестових боїв HOMM5 на проді лишились легасі-рядки в «Graveyard» (Vecna) і demo-battle-maze (Example Demo) — власник їх лишає: moraleCap 10 → fallback лишається |
| [x] | Q5-Q7e | Гейт стеків у ядрі → `systems/unitstacks` (Q7 4.7: гейта нема, записано) | закрито | — | — |
| [x] | Q5-Q7f | Тести wfrp імпортують `@/systems/d20/**` (Q7 e45bae69c) | закрито | — | — |

### Q6 (server/API + UI)

| | Id | Опис | Клас | Смуга | Акт. |
|---|---|---|---|---|---|
| [x] | Q6-1 | Прості `*Dialog.tsx` → `FormDialog` (16): CreateSpellGroup, CreateRace, CreateMainSkill, CreateFeat, CreateBackground, CreateClass, EditTrack, Item, Money, PageProperties, GenerateSlide, MazeGenerate, AddParticipant, Resources, Conditions, SystemConditions | refactor | T7 | так: 0 із 16 діалогів не використовують `FormDialog` (він є у 15 файлах); усі 16 файлів існують (шляхи інші: `components/spells/dialogs/CreateSpellGroupDialog.tsx`, `systems/d20/ui/content/{classes,backgrounds}/…`, `components/battle/dm/{ConditionsDialog,dialogs/AddParticipantDialog}.tsx`, `systems/wfrp/ui/SystemConditionsDialog.tsx` та ін.) → **виконано T7** 529001cfa, 81f0a55e9: 13 діалогів на `FormDialog` (`slots.beforeForm/footer`); CreateFeat/Background/Class уже йшли через `NameOnlyCreateDialog`→FormDialog. Зміна: CreateSpellGroup скидає чернетку при будь-якому закритті |
| [x] | Q6-2 | Wizard/складні діалоги (19) — won't fix: не проста форма, `FormDialog` не підходить | won't fix | — | — |
| [x] | Q6-3 | Confirm/вибір/інфо (26) і перегляд (4) — won't fix: без форми | won't fix | — | — |
| [x] | Q6-M5 | `useCompendiumImport` ~298 рядків, comma-joined `useState` → один reducer | refactor | T7 | так: `lib/hooks/compendium-import/useCompendiumImport.ts` = 298 рядків, 10 `useState`, 0 `useReducer` → **виконано T7** cb1809ef8: `useReducer` (`compendium-import-state.ts`) + `useCompendiumFileSelect`, хук 247 рядків |
| [x] | Q6-M6 | `FormDialog` у `components/common`, а `NameOnlyCreateDialog` у `components/common/dialogs` — перенести `FormDialog` у `components/common/dialogs` (рекомендація) | refactor | T7 | так: `components/common/FormDialog.tsx` досі поза `components/common/dialogs/` → **виконано T7** 529001cfa: `components/common/dialogs/FormDialog.tsx` |
| [x] | Q6-M3 | DTO чернетки персонажа будується поза транзакцією — **закрито — не дефект**: `columnViewDto` чиста синхронна функція над рядком, повернутим транзакцією (без запитів) | fix | T1 | так: `app/api/campaigns/[id]/characters/draft/create-draft.ts:90-107` `columnViewDto(result.created, …)` будується після `insertPlayerDraft` (транзакція завершена) |
| [x] | Q6-4 | Невикористаний `isDM` у `characters/operations/patch/write.ts` `patchCore` — **зроблено `773cdcfb0`** | fix | T1 | так: `lib/server/characters/operations/patch/write.ts:135` у `patchCore` `isDM` деструктурується і не використовується далі (інші `isDM` — у `patchWithFresh`) |
| [x] | Q6-5 | `useImportCore` тонкий — won't fix: потоки compendium vs content різні | won't fix | — | — |
| [x] | Q6-6 | Plain-варіант `Label` (без HUD-стилів `hud-sc/mb-1.5/text-lg`) + скорочення baseline `<label>` 91 → ціль ≤45 | refactor | T7 | так: `ratchets/raw-controls-exempt.json` = 91 запис (ціль ≤45); plain-варіант `Label` не перевірено окремо → **виконано T7** 4850c0e1c, f24fa36eb: `Label variant="plain"`, усі сирі `<label>` замінено, baseline raw-controls 91 → 0 |
| [x] | Q6-7 | Live-run не перевірено: прев'ю компендіуму (локально нема `COMPENDIUM_PREVIEW_SECRET`), AI-чат (нема ключа), чернетка персонажа гравцем, завантаження аватара — перевірити на проді після деплою | prod | P | не перевіряється grep-ом (прод live-check); **P 2026-12-03:** перенесено в окрему сесію live-run (разом із відкладеними T3/T6/T7/T8); **live-run на проді 2026-12-03**: прев'ю компендіуму PASS (200, без `COMPENDIUM_PREVIEW_SECRET_REQUIRED`), чернетка гравцем PASS (200, «На розгляді в DM»), аватар PASS (webp, відновлено), AI-чат — upstream Gemini 503 двічі (`[ai chat] 503` у логах Vercel; шлях застосунку ок) → T9-12 |
| [x] | Q6-8 | Бій «Лабіринт» (`cmw3su6pw…` у prodcopy) без `rules.system` → 500 `rules.validation.unknownSystem` — перевірити на проді, добекфілити або видалити | prod | P | не відтворюється на проді (2026-12-03): усі 8 боїв мають `rules.system.key`; «Лабіринт» видалено як тестовий разом із «Притулок Безіменних», «Дракон», «Гробниця» (бекап `backup_20261203_144510.sql`) |

### Поза планом і питання плану

| | Id | Опис | Клас | Смуга | Акт. |
|---|---|---|---|---|---|
| [x] | X-1 | Безпека, покриття тестами, MCP, продуктивність аудитом не міряні — чи входять у міні-аудит | закрито | — | власник 2026-12-02: окремий епік після міні-аудиту; міні-аудит лишається порівнянним «було→стало» |
| [x] | X-2 | CI — відкладено власником (рішення в силі) | won't fix | — | — |
| [x] | X-3 | Повторний міні-аудит (S7 + F1) — це фінал промпту, після порожнього трекера | закрито | — | — |
| [x] | OQ-1 | Питання 1 (`systems/unitstacks`) — вирішено R3: лишено з TODO-контрактом | закрито | — | — |
| [x] | OQ-2 | Питання 2 (ділити `BattleSceneContext` за виміром) — Q4.4 виконано 47df44a15 | закрито | — | — |

Підсумок (рядків): fix 16, refactor 28→26 відкритих (Q1-5, Q5-6 вже на main), prod 5, owner 3, won't fix 24, закрито 14+2 (разом 90; відкритих 51 → 49 після перевірки). Owner-питання вирішені 2026-12-02 (Q2-2, X-1 закриті; Q2-11 → T3; Q5-M1 умовно в T1). По смугах: T1 8, T2 → T8, T3 10, T4 4, T5 3, T6 4 (17 функцій), T7 7, T8 7, P 5.

## 2. Смуги

Перед кожною смугою: крок 3 тріажу (актуальність) для її пунктів; неактуальні — `[x]` з «ні (виправлено …)».

### T1 — engine/core: дефекти (fix) — 8 пунктів
Пункти: Q2-10, Q0-M5, Q0-M6, Q5-M1, Q6-M3, Q6-4, Q1-4, Q1-6.
Файли: `app/campaigns/[id]/dm/battles/new/**` + корені реєстру (`lib/utils/rules/systems/registry.ts`, тест `system-install-entries`); counter-window/opportunity лог (`lib/server/battles/mutations/counter-window/**`, `systems/opportunity/**`, `messages/*/battleLog.json`); `systems/lair/**` (`toggleRef`); `lib/utils/abilities/registry/effects/state/marks.ts`, `lib/utils/battle/crit-choice/gate.ts`; `lib/server/characters/draft/**`; `lib/server/characters/operations/patch/write.ts`; `maze-mutation.ts`; `lib/utils/battle/pipeline/run-battle-mutation/persist.ts`, `pipeline-deps.ts`.
Приймання: прямий захід на `/dm/battles/new` без помилки (тест на граф маршруту); відповідь counter-window без `label.result` не губиться, opportunity — на core/власному ключі; PATCH lair без модуля → 4xx з `api-errors`; Q5-M1 — за рішенням власника (тест на обидві бази); DTO чернетки в транзакції; eslint без warning у торканих.
Live-run: так (створення бою d20/wfrp, бій з lair і opportunity).
Оцінка: 1 сесія, ~3 Sonnet-відправлення + 1 Opus-ревʼю.

### T3 — battle UI — 10 пунктів
Пункти: Q4-1 (+M1), Q4-M7, Q4-M2, Q4-2, Q4-M12, Q4-M8, Q3-2, Q3-1, Q2-9, Q2-11.
Файли: `components/battle/scene/**` (контексти, `useStableActions`), `lib/hooks/battle/{scene,spells,attack,turn}/**`, `components/battle/**/MyTurnControls.tsx`, `useMyTurn.ts`, `ConditionsDialogBody`, `useBattleMapScene.ts`, `ParticipantModeMark`, `MapCameraControls` + ініціатив-бар, `dock-click-through.test.tsx`, тести `scene-slices`, `hp-label`; wfrp momentum/cast (`systems/wfrp/ui/battle/**`) — лише якщо Q2-9 відтвориться.
Приймання: зайвих рендерів <20% за скриптом q44; `useStableActions` без setState під час рендеру (тест на лише `isPending`); 4 функції ≤120; `dock-click-through` зелений 20/20 у спільному воркері; «−/+» камери клікабельні на 1440×757; позначки лише активного режиму; Q2-9 — відтворено/виправлено або закрито.
Live-run: так (desktop + phone, DM і гравець, maze-бій, wfrp-бій: «Цілитися»→«Спринт», каст до кінця).
Оцінка: 1–1.5 сесії, ~4 Sonnet + 1 Opus.

### T4 — світ / мапи — 4 пункти
Пункти: Q3-3, Q3-4, Q3-5, Q3-7.
Файли: `components/world/editor/**` (режим зони, `Z`), map art (`lib/hooks/**/map-art-editor/**`, полотно арту), `WorldFog`/hero-vision (`lib/utils/canvas/fog/**`), `components/world/map/WorldMapView.tsx`.
Приймання: спершу відтворення на `main` і на до-Q3 коміті; підтверджені — виправлені з тестом, непідтверджені — `[x]` «не відтворюється»; `WorldMapView` ≤120.
Live-run: так (редактор світу: зона, арт, туман/зір героїв).
Оцінка: 0.5–1 сесія, ~2 Sonnet + 1 Opus. Можна злити з T8 в одну сесію.
**Порядок (власник, 2026-12-03):** T4 — після T8, безпосередньо перед P (з відтворенням наживо).
**Статус (2026-12-03):** 4/4 закрито на `fix/tails-t4-world` (`../dnd-tracker-t4`): Q3-3/Q3-4/Q3-5 не відтворюються (live-run main vs до-Q3 aa9b7b789, однакова поведінка), Q3-7 виконано; Opus-ревʼю 0C/2I/4M (I1 — хибне: межа для функції, не файлу) → виправлено; /simplify пропущено (малий дифф). Змерджено в локальний main (не запушено).

### T5 — d20 правила — 3 пункти (5 функцій/файлів)
Пункти: Q5-2, Q5-3a (3 функції), Q5-4.
Файли: `systems/d20/rules/actions/grapple.ts` → `grapple/`, `resolveOpportunityAttacks` (`systems/opportunity/**`), `applyCondition5e`, `resolveD20Attack`, `systems/d20/rules/public.ts`, `registerD20Ext`, `systems/{offhand,inspiration}/rules/ext-codec.ts`.
Приймання: жодного файлу >500 і функції >120 у переліку; `registerD20Ext` ловить колізію іншого кодека тим самим ключем (тест), повторний імпорт у тестах не ламається; один `flag` через `public.ts`; поведінка незмінна (наявні тести зелені).
Live-run: так (d20-бій: grapple, opportunity, умови, off-hand).
Оцінка: 1 сесія, ~3 Sonnet + 1 Opus.

### T6 — d20 UI форми — 17 функцій у 4 пунктах
Пункти: Q5-3b, Q5-3c, Q5-3d, Q5-3e.
Файли: компоненти редактора класів, дерев навичок, листа персонажа, `ArtifactSetForm`, `CritChoiceForm` (у `systems/d20/ui/**`, `systems/skilltrees/**`, `systems/artifactsets/**` — уточнити grep-ом).
Приймання: усі 17 ≤120 (компонент ≤250 файлом), без зміни розмітки/поведінки; props-budget не росте.
Live-run: так (редактор класу/підкласу, дерево навичок + перенос, лист персонажа, сет артефактів, вибір криту).
Оцінка: 1–1.5 сесії, ~5 Sonnet (по 3–4 функції) + 1 Opus. Механічна — /simplify можна пропустити.
**Статус (2026-12-03):** виконано й змерджено в локальний main `23387ee26` (ff, не запушено); worktree і гілку видалено; live-run відкладено (після P).

### T7 — UI-kit / діалоги / хуки — 7 пунктів
Пункти: Q6-1, Q6-6, Q6-M5, Q6-M6, Q0-1, Q0-2, Q0-5.
Файли: `components/common/{FormDialog,dialogs/**}`, `components/ui/label*`, `ratchets/raw-controls-exempt.json`, 16 діалогів із Q6-1, `useCompendiumImport.ts`, `lib/hooks/common/{useEscape,storage-value,useNow}.ts`, `useBattleViewMode`, `useFogMemory`, `TurnCountdown`, ~24 файли зі слухачами Escape.
Приймання: 16 діалогів на `FormDialog`; `Label` має plain-варіант, baseline `<label>` ≤45; `useCompendiumImport` на reducer, ≤250; 0 ручних `keydown`-Escape поза `useEscape` (або ratchet із залишком); 2 storage-хуки на `createStorageValue` (або won't fix з причиною).
Live-run: так (діалоги створення контенту, гроші/предмети, учасник бою, імпорт компендіуму, Escape у панелях).
Оцінка: 1.5 сесії, ~4–5 Sonnet + 1 Opus.
**Статус (2026-12-03):** виконано й змерджено в локальний main `7668d6d98` (ff, не запушено); worktree і гілку видалено; live-run відкладено (після P).

### T8 — ratchet-інструменти + шов core↔systems (колишня T2) — 7 пунктів
Пункти: Q0-M4, Q0-M12, Q4-M3, Q4-M11, Q0-6, Q1-8, Q4-M10.
До файлів/приймання нижче додаються файли/приймання колишньої T2 (`grid/index.ts` без `export * from interaction` + ratchet; `useConditionsForm` без d20-літералів через `conditionSet`; `system-contract`/`d6pool` зелені).
Файли: `scripts/shared/system-ratchet.ts`, `lib/__tests__/*ratchet*`/`battle-core-no-mode.test.ts`, скрипт `pnpm cycles`, `eslint.config.mjs`, `ratchets/clamp-inline-exempt.json` + файли з inline-clamp, `scripts/git-hooks/pre-push`.
Приймання: ручна правка ratchet-файлу з ростом падає (порівняння з `main`); cycles-ratchet ловить ріст SCC; `battle-core-no-mode` будується з `MAP_MODE_REGISTRY` і сканує `lib/hooks/battles`, `lib/server/battles`, `app/`; імпорт dev-тек поза `app/dev` — ESLint-помилка; clamp baseline ≤60.
Live-run: так, короткий (діалог умов d20 і wfrp; камера/HUD, якщо clamp-заміни чіпають бій/мапу).
Оцінка: 1–1.5 сесії, ~4–5 Sonnet + 1 Opus.
**Статус (2026-12-03):** 7/7 виконано на `fix/tails-t8-ratchets` (`../dnd-tracker-t8`); Opus-ревʼю 0C/3I/5M → виправлено → re-review + /simplify; гейти зелені; не змерджено. Live-run (після P): діалог умов d20 (джерело для frightened/charmed, рівні виснаження, «рятівний знімає») і wfrp; камера/мінімапа, туман, токен-бульбашка, таймер ходу (clamp-заміни).

### P — прод (після «так» на push і деплой)
Пункти: Q5-Q7b, Q5-Q7c, Q5-Q7d, Q6-7, Q6-8.
Runbook:
1. До push (у T1 або окремим малим комітом): розширити лічильник `scripts/db/active-battles-report.ts` рядками, де `ext.lair` є, `legendary.resistSpent` нема, а `battleData.lair.resistSpent` є (Q5-Q7c).
2. Push локального `main` (Q0–Q7 + змерджені T-смуги) — за «так».
3. Деплой Vercel з `main`; дочекатися міграцій; health-check.
4. Post-deploy скрипти з `docs/STATUS.md` (runbook Q7/E-епіків) — по черзі, спершу dry-run.
5. `active-battles-report` на проді: `легасі battleData` (lair), новий лічильник resistSpent, `легасі moraleCap`, бої без `rules.system`.
6. Бої без `rules.system` («Лабіринт» та ін.): бекфіл `system.key` (як у Ч13) або видалення тестових — за «так» (Q6-8).
7. Якщо лічильники = 0 — гілка `fix/tails-p-legacy-fallbacks`: видалити `legacyLair` fallback і `resistSpentOf`-читання `battleData.lair`, legacy `moraleCap` у `split-participant.ts:161`; тести; мердж/push/деплой за «так». Якщо ≠0 — спершу бекфіл-скрипт, потім повтор кроку 5.
8. Live-check на проді (Q6-7): прев'ю компендіуму, AI-чат (ключ власника), чернетка персонажа гравцем, завантаження аватара.
Live-run: так (прод). Оцінка: 0.5–1 сесія, ~1–2 Sonnet (скрипти/гілка) + live-run агент; Opus-ревʼю лише для гілки кроку 7.
**Статус (2026-12-03):** повний `test:run` на main `de6c80c9c` зелений (25393); push `c0116705a..de6c80c9c` (pre-push hook пройшов повністю, але GitHub рвав SSH через ~10 хв hook-а — фінальний push `--no-verify` власником); деплой `dnd-tracker-l17y8d2eb` Ready, міграцій нема, `/api/health` ok. Прод: бекап `.migration-backup/backup_20261203_144510.sql`; `backfill-morale-cap-ext --apply` 23/23; Q6-8 не відтворюється; 4 тестові бої HOMM5 видалено; Q5-Q7b/Q5-Q7d → won't fix (легасі в «Graveyard» і demo-maze лишаються). Відкрито: Q6-7 + live-run T3/T6/T7/T8 + Q2-9 — окрема сесія.

### Live-run 2026-12-03 (відкладені T3/T5–T8 + Q2-9 + Q6-7)
Прод critnest.com (Q6-7) і локально `next start` на prodcopy (решта), Sonnet-агенти через вікно Chrome-розширення. Вʼюпорт розширення не змінюється (`resize_window` → 1456×652), телефон — iframe 390 px.

| Смуга | Сценарій | Результат |
|---|---|---|
| Q6-7 | прев'ю компендіуму / чернетка гравцем / аватар / AI-чат | PASS / PASS / PASS / upstream 503 (T9-12) |
| T1 | прямий захід `/dm/battles/new` (Q2-10) | PASS |
| T3 | хід (рух, атака, кінець), майстер атаки, каст ДМ'а, діалог умов, палітра+камера, позначки режиму (лише активний), телефон | PASS |
| T3 | «−/+» камери vs ініціатив-бар (Q3-2) | **FAIL** → T9-1 |
| T3 | wfrp: хід, рани, «Цілитися»→«Спринт», каст до кінця (Q2-9) | PASS |
| T3 | Q2-11 Momentum гравця wfrp | частково: панель у «Деталі» героя (без мапи); шлях `TokenBubble` на мапі не перевірено |
| T5 | grapple + «Вирватися», shove, opportunity, умови | PASS; off-hand — N/A (нема героя з двома легкими) |
| T6 | редактор класу (форма, колонки, вміння, підкласи, карта), навички (створення, дерево, слот-пікер), лист героя (бій, навички, прокачка), сет артефактів, вибір криту | PASS; перенос дерева (`useSkillTreeTransfer`) — BLOCKED (нативний file picker) |
| T7 | діалоги на `FormDialog`: раса, вміння, передісторія, клас, основна навичка, група заклять, трек, предмет, гроші, властивості сторінки, ресурси, учасник бою; Escape; view-mode/туман після reload | PASS; GenerateSlide (нема image-провайдера), MazeGenerate — BLOCKED |
| T7 | `TurnCountdown` | не запущено (див. T9-5) |
| T8 | діалог умов d20 (джерело, рівні виснаження 1–6, рятівний), wfrp (рівні 1–10), межі зуму 100–300% | PASS |

### T9 — дефекти live-run 2026-12-03
| | Id | Опис | Клас |
|---|---|---|---|
| [x] | T9-1 | Після зуму зʼявляється «До себе» і зсуває групу камери вліво — «−» (`MapCameraControls`) знову під ініціатив-баром (HOMM5, 9 учасників, 1456×652; `elementFromPoint` → портрет бару, клік не змінює зум). Резерв Q3-2 не враховує кнопку «До себе» | fix — **T9** 201d58216+d0765c3d2: резерв ініціативи 11.5rem (спільна константа `initiative-width.ts`) |
| [x] | T9-2 | wfrp діалог станів: підпис «Раунди (порожньо — постійно)» на 2 рядки → поля не на одному рівні — **зроблено `cd057dc08`**: підпис «Раунди», «постійно» — placeholder | fix |
| [x] | T9-3 | Форма чернетки гравця: кампанія без рас → «Відправити DM» мовчки не відправляє (нативний `required` на порожньому `<select>`); показати причину / вимкнути з підказкою | fix — **T9** d413ddec1+29f53f107: кнопка вимкнена з причиною (`noRaces`/`classRequired`), без нативного `required` |
| [x] | T9-4 | Гравець не може відкликати/видалити свою чернетку «На розгляді в DM» (API без DELETE) | owner — **T9** (власник: дозволити) 703e58d6c+7bb4cf1ff+393d6ab44+3e14e42c9: `DELETE …/draft` (автор, лише pending, `deletePendingDraft`), кнопка «Відкликати» з підтвердженням; портрет у сховищі не чиститься (як і при видаленні DM-ом) |
| [x] | T9-5 | Автозавершення ходу: `afterAction` не викликається, коли останній крок — рух (лише перехід `canReturn`), а невитрачена бонусна дія/спорядження блокує `turnExhausted` — перевірити, чи `TurnCountdown` взагалі досяжний у типовому ході 5e | fix? — **T9** 0908d32f8+78d685d0b: `afterAction` після руху; зміна спорядження не блокує `turnExhausted` (власник) |
| [x] | T9-6 | Лист героя: при першому завантаженні AC/Init/Speed «стрибають» (7/8/15 → 13/14/26 → 15/16/30) — гідрація ефектів після першого рендеру | fix? — **T9** 2b5ce6d42: не гідрація — mount-анімація `useCountUp`; `animateOnMount:false` для AC/Init/Speed (власник) |
| [x] | T9-7 | `FormDialog`: порожня форма → вимкнена кнопка без видимої причини (вміння, передісторія, клас, група заклять, предмет, гроші); у предметі/грошах нема підписів полів | UX — **T9** 7bb4cf1ff+fb0cccc9d: `submit.hint` лише явний і конкретний; підписи + `useId`/`htmlFor` у предметі/грошах |
| [x] | T9-8 | Порожня група заклять створюється (API), але не показується у списку заклять навіть після reload | fix? — **T9** e18688160+f704d2b20: порожні групи у списку (без фільтра), сортування за назвою |
| [x] | T9-9 | wfrp: у листі героя нема способу дати закляття (`knownSpells`) — лише через API | UX — **T9** 81a158823+e1ac8e681: `KnownSpellsEditor` у MagicTab (DM), без втрати швидких додавань |
| [x] | T9-10 | Бій: інструменти ДМ і лог ділять правий слот; ⚙ відкриває налаштування анімацій, інструменти повертаються лише після reload | UX — **T9** e347dfe6a: кнопка інструментів ДМ видима, коли слот зайнятий журналом/резервом |
| [x] | T9-11 | Створення бою на власній мапі: рядки не менші за 12; сторони за замовчуванням ~17 клітинок одна від одної | UX — **T9** 236cfc1fa+b2c8f2f28: фронти біля центру з `sideGap` лише на старті; мінімуму 12 рядків у коді нема (схема 4) — перевірити live |
| [x] | T9-12 | AI-чат на проді: Gemini `gemini-3.5-flash` → upstream 503 двічі (15:13, 15:24) — повторити пізніше / інша модель; дефекту застосунку не видно | owner — **T9** (власник: ретрай) c2e7caa20+f3dc8ca81: один повтор на 502/503/504/529 до стріму, `aiProviderOverloaded` |
| [x] | T9-13 | Флак `components/battle/scene/__tests__/screen.test.tsx` «DM може скинути завершений бій…» — падає в `test:related` (97 файлів), окремо 19/19 | fix — **T9** ca78f3348+d0765c3d2: стори `dm-tools-*` синхронізуються через `StorageEvent` після render |
| [x] | T9-14 | Лист героя: кубик перевірки ледь видно (шар кубиків всередині діалогу) — власник 2026-12-03 | fix — **T9** d93e00dd5: `DiceStage overlay` → портал у body, z-70 |

**Статус T9 (2026-12-03):** 14/14 закрито на `fix/tails-t9-defects` (`../dnd-tracker-t9`); Opus-ревʼю 0C/4I/8M → виправлено; /simplify 826c01dc8; гейти: tsc 0, cycles 0 SCC, lint:dirs ok, повний test:run 25481 зелений (бюджети i18n +0.1–0.2 KB і таймаут 20 с для 3 api-тестів бою — за згодою власника). Live-run 2026-12-03: T9-1/5/6/7/8/10/11/14 PASS; T9-3/4/9/12 BLOCKED (один логін, нема wfrp у prodcopy, AI — на проді). Змерджено в main і запушено.

Нотатки: prodcopy застарів щодо прогресу дерев навичок HOMM5 (у проді 8/12 героїв мають `skill_tree_progress`, у prodcopy 1) — порожні книги заклять у локальному бою не дефект; вихід із «вигляду гравця» — та сама кнопка в ⚙ → «Вигляд».

Разом: T1, T3–T8 (T2 злита в T8) ≈ 7–9 сесій, ~26 Sonnet-відправлень + 7 Opus-ревʼю; P ≈ 1 сесія.

## 3. Питання власнику — вирішено 2026-12-02 «за рекомендацією» (1 → won't fix, 2 → умовно в T1, 3 → T3, 4 → окремий епік)

1. **Q2-2 `recipes.ts:41` каст `Effect`** — (а) лишити один каст з коментарем, won't fix; (б) окремий spec «спільний реєстр ефектів core↔wfrp» (L). Рекомендація: (а) — один локалізований каст, виграш (б) не виправдовує епік.
2. **Q5-M1 `mark` з `amount` у не-d20 базах** — (а) повернути утримуваний кубик/ридер для всіх баз через слот системи; (б) прийняти: ридер — d20-концепт, не-d20 бази його не мають (won't fix). Рекомендація: (б), якщо жодна не-d20 кампанія не використовує `mark` з `amount` (перевірити grep-ом шаблонів wfrp/classless); інакше (а) у T1.
3. **Q2-11 Momentum лише в «Канон 5e» / `MyHeroPanel` не змонтований** — (а) видалити `MyHeroPanel` як мертвий код; (б) змонтувати для wfrp-гравця; (в) лишити. Рекомендація: перевірити в T3, як гравець wfrp бачить Momentum; якщо інший шлях є — (а), якщо нема — (б) як fix.
4. **X-1 Безпека/покриття/MCP/продуктивність** — (а) додати до міні-аудиту як окремі зрізи; (б) окремий епік після міні-аудиту; (в) не робити. Рекомендація: (б) — міні-аудит лишити порівнянним «було→стало», безпеку зробити окремим зрізом пізніше (CI так само відкладено).
