# Розстановка героїв і істот до початку бою — дизайн

Гілка: `feat/battle-pre-placement`. Джерела: Task 10 і D4 у `docs/superpowers/plans/2026-12-14-map-art-ux-fixes-plan.md`, звіт аудиту H6 (`docs/superpowers/research/2026-12-14-art-ux-audit/report.md`).

## Мета

ДМ готує сцену (засідка, оточення, позиції партії біля входу) у setup бою, а не виставляє токени під час бою, коли гравці вже чекають.

## Що є зараз (прочитано)

- Звичайний бій на старті не призначає позицій: `buildStartOrder` (`lib/server/battles/mutations/start/start-battle-handler.ts`) створює учасників без `battleData.position`, `modeStart` у normal-режимі нічого не робить. Лабіринт ставить усіх сам: `startMaze` → `placeMazeParticipants` при `maze.placeAll`.
- У бою ДМ ставить токени інструментом `place` (`scene.placement`, `palette-tools.ts`, `useMapSceneTools`): це `move` з `free: true` без бюджету руху (`move-mutation.ts`). Вибір учасника — `placingId`/`setPlacingId` (`useMapSceneClicks`).
- Чернетка бою — `BattleScene` зі статусом `prepared`; склад у `setup: BattlePreparationParticipant[]` (`{ id, type, side, quantity?, reserved? }`, `types/battle.ts`). Юніти з `quantity > 1` розгортаються в окремі екземпляри лише на старті (`buildSlots`, `instanceNumber`); резервні — останні `reserved` екземплярів (`isReservedSlot`, `start-reserve.ts`).
- Гравцям у мережі віддається `setup` чернетки через `publicSetup` (`lib/utils/battle/participant/reserve.ts`), який ховає лише резерв.
- Форма setup має три вкладки: `participants | map | plan` (`battle-form-tabs.ts`, `BattleSetupForm.tsx`). Стан форми — `useBattleSetup` (`lib/hooks/battles/setup`), зберігається разом зі `setup` при створенні/оновленні; вкладка «План бою» вимагає збереженого бою, а розстановка — ні.

## Рішення власника

1. Нова вкладка «Розстановка» між «Карта» і «План бою».
2. Позиції — поле в записі `setup`, ключ — слот (екземпляр).
3. «Розставити автоматично» — кнопка у вкладці; без неї нерозміщені на старті лишаються без позиції (поведінка сьогоднішнього бою).
4. Зони старту («партія» / «вороги») входять у v1.
5. Приватність: гравці до старту не бачать нічого з розстановки.
6. Зони — підказка: керують лише авторозстановкою, ручна розстановка вільна.

## Дані

- `BattlePreparationParticipant.starts?: (GridPoint | null)[]` — по елементу на екземпляр (довжина ≤ `quantity ?? 1`; герой — один). Індекс = `instanceNumber − 1`. Міграції БД немає: `setup` уже Json; схема Zod у `lib/schemas/battles.ts` отримує поле.
- `BattleMapConfig.startZones?: { ally: StartRect[]; enemy: StartRect[] }`, `StartRect = { x, y, w, h }` у клітинках. Лежить у `map` чернетки, правиться тим самим редактором форми. Не належить карті з бібліотеки: зміна карти скидає зони.
- Узгодженість: зменшення `quantity` / видалення запису відсікає зайві `starts`; зміна карти (розмір/тип сітки) прибирає позиції поза межами при застосуванні (UI показує «N поза картою»).

## Чиста логіка — `lib/utils/battle/placement/`

- `startSlotsOf(setup)` — розгортає склад у слоти `{ key, side, source, index, reserved }`; єдине джерело правди для UI й сервера (`buildSlots` лишає свою роботу над рядками БД, але нумерація екземплярів береться з тієї самої функції).
- `startCellError(map, slot, to, taken)` — у межах, прохідна (`impassableSet`), футпринт (`footprint`) вільний (`occupiedBy`). Зони не перевіряє (рішення 6).
- `autoPlaceStarts(map, slots)` — розставляє лише слоти без ручної позиції: сторона в свою зону з `startZones`; без зон партія біля одного краю, вороги — біля протилежного; великі істоти беруть футпринт цілком. Детерміновано (без `Math.random`).
- `applyStarts(map, slots)` — повертає позиції, що пройшли `startCellError` (невалідні відкидає).

## Сервер

- `buildStartOrder`: після побудови учасників записує `starts[i]` у `battleData.position` за слотом; резервні слоти позицій не мають; невалідна позиція (карту змінили) відкидається мовчки, учасник лишається без позиції.
- Режим лабіринту: `startMaze` із `placeAll` перекриває `starts` (вкладка там не показується).
- `publicSetup` прибирає `starts` у всіх записах, а відповідь для не-ДМ — `map.startZones`. Тести: ворожі позиції не потрапляють у GET/SSR/Pusher-дельту для гравця. Після старту позиції — звичайний `battleData.position` під наявними правилами туману/видимості.
- Нових мутацій немає: `starts` їдуть у `create/update battle` разом зі `setup`. `snapshot`/`snapshotHash` не зачіпаються (учасників ще немає).

## UI

- Вкладка `placement` (`BATTLE_FORM_TAB.placement`) доступна, коли є карта й хоча б один не резервний учасник (інакше підказка «Спершу додайте карту й склад»). Компонент `PlacementStep` у `components/battle/setup/placement/`, логіка — хук `useBattlePlacement` у `lib/hooks/battles/setup/` (компонент лише рендерить).
- Полотно — `BattleMap` (`components/battle/map`) з токенами, зібраними зі `setup` через ті самі токен-компоненти; лише для ДМ. Праворуч/знизу список нерозміщених слотів, кнопки «Розставити автоматично» й «Очистити».
- Розміщення: вибір слота зі списку або токена → клік по клітинці; перетягування токена; клавіатура — стрілки по клітинках, Enter ставить, Esc скасовує (шлях доступності).
- Зони: режим «Зони» з двома кольорами (партія/вороги), малювання прямокутника; клітинки поза власною зоною лише підсвічуються (підказка), не блокуються.
- i18n: ключі в `messages/{uk,en}/battle*.json`, нових кирилічних літералів у коді немає; запис у `lib/onboarding/whats-new.ts` + `whatsNew.<id>` в обох локалях.
- Egress: позиції їдуть у вже існуючому save, окремого опитування немає.

## Що перевикористовуємо (і що нове та чому)

| Потреба | Беремо | Нове |
|---|---|---|
| Полотно з токенами | `BattleMap`, `useMapStageTokens`, `MapToken` | — |
| Вибір учасника для розміщення | патерн `placingId`/`setPlacingId` з `useMapSceneTools` / `useMapSceneClicks` | окремий хук для setup (сцени бою тут нема) |
| Геометрія/перевірки | `inBounds`, `footprint`, `impassableSet`, `occupiedBy`, `samePoint` (`lib/utils/battle/grid`) | `startCellError` — поєднання без правил руху |
| Розгортання складу | `isReservedSlot`, `partitionReserve`, нумерація `buildSlots` | `startSlotsOf` — спільна нумерація для UI і сервера |
| Табова форма | `HudForm`/`HudTab`, `BATTLE_FORM_TAB`, `useBattleSetup` | вкладка `placement` |
| Приховування | `publicSetup`, `participant-privacy-scope.md` | зняття `starts`/`startZones` |
| Малювання прямокутників | — (придатного інструмента немає, перевірено власником) | мінімальний drag-rect для зон: `useStartZoneDraw` (хук) + шар-оверлей на полотні |
| Авто-розстановка | зразок: `placeMazeParticipants` (краї, `inwardFacing`) | `autoPlaceStarts` для звичайних карт: зони/краї, без лабіринтних правил |

Дублювання з in-battle `place` свідомо мале: там — мутація `move free`, тут — стан форми; спільне лише геометрія й вибір слота.

## Не входить до v1

- Жорстке обмеження ручної розстановки зонами.
- Збереження розстановки як шаблону / повторне застосування до іншого бою.
- Розстановка резервних учасників (виводяться наявним `reveal`).
- Розстановка для лабіринту (його `placeAll` лишається).

## Тести

- `lib/utils/battle/placement/__tests__`: `startSlotsOf` (нумерація, резерв), `startCellError` (межі, стіна, зайнято, великий футпринт), `autoPlaceStarts` (зони, краї, детермінізм, ручні не чіпає), `applyStarts` (невалідні відкидає).
- Сервер: `buildStartOrder` застосовує `starts` за слотом і не чіпає резерв; невалідна позиція → без позиції; лабіринт перекриває; `publicSetup` не віддає `starts`/`startZones` гравцю (GET/SSR/дельта).
- Хук `useBattlePlacement`: вибір→розміщення, авто, очищення, відсікання при зменшенні `quantity`/зміні карти.
- Компонент вкладки: недоступна без карти/складу; клавіатурний шлях; для не-ДМ вкладки немає.
- Ratchets: i18n-ключі в обох локалях, `pnpm cycles`, шари (компонент не імпортує `lib/api`).

## Payload (з'ясовано)

- `createBattleSchema.participants` (`lib/schemas/battles.ts:277`) — єдина схема складу: `record-service.ts` бере її і для create (`:77`), і для update (`createBattleSchema.shape.participants.optional()`, `:66`). Додаємо `starts: z.array(gridPointSchema.nullable()).max(quantity).optional()` в один об'єкт; без цього Zod мовчки відкине поле.
- `startZones` додаємо в `battleMapObject` (звідки `battleMapSchema`), інакше так само відсічеться; у `BattleMapConfig` (`types/battle-grid.ts`) — тип.
- Клієнтський `CreateBattleData.participants` (`types/battle-setup.ts:93`) зараз без `reserved` і `starts`: замінюємо елемент на `BattlePreparationParticipant` (одне визначення типу).
- `useBattleParticipants` (`:59`, `:123`) уже підрізає `reserved` за `quantity`; там само підрізаємо `starts` (спільний хелпер, щоб не було двох правил).
- Серверний шлях збереження не змінюється: `starts` лежать у `setup`, `startZones` — у `map` чернетки.

## Відкриті питання

Немає.
