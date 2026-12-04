# Покриття здібностей 10b — ігровий час, ефекти на аркуші, запит ДМу — план

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use `- [ ]`. Агенти: лише точкові тести (`pnpm test:run <file>` / `pnpm test:related <files>`), без `git stash/reset/checkout/clean`, без повного `test:run`, без рев'ю після кожної задачі. Коміт наприкінці кожної задачі. Робота лише в `../dnd-tracker-p10b` (гілка `feat/ability-coverage-p10b`).

**Goal:** годинник кампанії `Campaign.gameMinutes`, тривалі ефекти utility-заклять на аркуші (`characters.sheetEffects`) з переносом у бій, і закляття-запит до ДМа з відповіддю в журналі кастера.

**Architecture:** одна expand-only міграція (дві колонки, без нових таблиць). Годинник просувають `restParty`, світовий відпочинок/подорож і кнопка ДМа через один серверний `advanceGameClock`; клієнти отримують дельту `{ campaignId, gameMinutes }` на вже наявному каналі `private-notify-<userId>`. Нові spell-only ефекти `sheetEffect` і `askDm` (той самий шлях, що `interruptCast`) живуть у наявній колонці `spells.spellEffects` — без нової колонки й без змін `SpellResolutionSchema`. Utility-каст поза боєм (`castUtilityFor`, 10a) пише записи `sheetEffects` або рядок журналу `dm_request`; на старті бою `battleDataOf` перетворює активні записи на `ActiveEffect`.

**Spec:** `docs/archive/superpowers/specs/2026-12-04-ability-coverage-p10-utility.md` (розділ 10b). Зразок: архівний план 10a `docs/archive/superpowers/2026-12-04-ability-coverage-p10a-utility.md`.

## Рішення (конкретизація напряму 10b)

| Питання | Рішення | Чому |
|---|---|---|
| Сховище годинника | `campaigns."gameMinutes" INTEGER NOT NULL DEFAULT 0` | напрям спеки |
| Сховище ефектів | нова колонка `characters."sheetEffects" JSONB NOT NULL DEFAULT '[]'` у тій самій міграції | `resources` не годиться: довгий відпочинок перебудовує об'єкт без spread (`applyRest`), `catchall` — лише числа, а запис гейтиться `persistResources` |
| Запит до ДМа | рядок `character_logs` з `kind: 'dm_request'`, `data = { ...дані SPELL_CAST, question?, answer?, answeredAt? }`; нової таблиці немає | журнал кастера вже показує рядки (`describe-log.ts`), `data` — вільний JSON, індекс `campaignId`; відповідь — оновлення `data` цього рядка |
| Розмітка закляття | spell-only ефекти `{ kind: 'sheetEffect', duration: { amount: 1..99, unit: 'minute'\|'hour'\|'day' }, modifiers?: StaticEffect[] (≤6) }` і `{ kind: 'askDm' }` у `spellEffects`; валідні лише при `executionMode: 'utility'` | `resolution: {kind:'dm'}` зачепив би 15 споживачів `resolution.kind` (бій, баланс, форми); нова колонка `spells.*` — ~20 файлів (імпорт/експорт/копіювання/синк). Spell-only ефект — протоптаний шлях (`interruptCast`) |
| Конвертація в раунди | `rounds = min((expiresAt − gameMinutes) × ROUNDS_PER_MINUTE, MAX_DURATION_ROUNDS)`; хвилини цілі, тож округлення не треба; запис з `expiresAt ≤ gameMinutes` не переноситься | 1 раунд = 6 с; стеля = наявна `MAX_DURATION_ROUNDS` (доба) |
| Подія Pusher | `GAME_CLOCK_EVENT = 'game-clock'`, payload `{ campaignId, gameMinutes }`, на `private-notify-<userId>` ДМа й усіх учасників; клієнт робить `setQueryData(campaignKeys.clock(id))`, без рефетчу | дельта (egress); канал уже підписаний глобально (`NotificationsSync`); друга підписка на той самий канал через `usePusherChannel` відписала б першу при unmount, тож обробник додається в `useNotificationsSync` |
| Тривалість відпочинку | `REST_MINUTES = { short: 60, long: 480 }`; `close`/`session` — 0 | напрям спеки; ядро не питає систему |
| Подорож світом | у `travelSchema`/`enterSchema`/`exitSchema` опційне `minutes` (0..43200), поле в `TravelPanel`; автоматичної тривалості немає | `planTravel` працює в нормованих координатах мапи без масштабу — «тривалості переходу» в коді немає |
| Кнопка ДМа | `POST /api/campaigns/[id]/clock { minutes: 1..43200 }`, лише вперед | відкат часу «воскрешав» би прострочені записи; виправлення — окремий запит власника |
| Цілі ефекту | `targetCharacterIds?` у тілі касту (за замовчуванням — кастер); лише активні персонажі кампанії, кількість ≤ максимуму цілей закляття (self → 1) | Water Breathing/Water Walk — групові |
| Повтор і концентрація | той самий `spellId` на тій самій цілі замінює запис; новий каст концентраційного закляття знімає всі записи цього кастера з `concentration: true` на всіх аркушах кампанії (`sheetEffects @> [{casterId, concentration:true}]`) | дзеркалить `upsertTimedEffect` (нестакабельні) і правило однієї концентрації |
| Прострочені | читач `readSheetEffects(raw, gameMinutes)` відкидає `expiresAt ≤ gameMinutes`; фізично чиститься при кожному записі `sheetEffects` | напрям спеки |
| Бій | `castUtility` у бою: `sheetEffect` накладає таймер на кастера (той самий конвертер); `askDm` у бою — лише рядок журналу бою, запиту немає. Бій не просуває годинник і не пише назад у `sheetEffects` | не чіпаємо write-back бою; хвости нижче |

**Не входить:** формульні тривалості Grim («Intelligence minutes»), просування годинника з тривалості бою, зв'язок концентрації аркуша з `concentrationOf` у бою, AI-інструмент для годинника.

## Що перевикористовується (пошук «reuse before writing»)

| Потреба | Наявне |
|---|---|
| Таймер ефекту в бою | `upsertTimedEffect`/`TimedEffectInput` (`lib/utils/abilities/engine/effects/timed-effects.ts`), `ActiveEffect.abilityEffects: StaticEffect[]`, `StaticEffectSchema` |
| Константи часу | `ROUNDS_PER_MINUTE`, `MAX_DURATION_ROUNDS` (`lib/constants/duration.ts`), `durationArgs` (`lib/utils/duration/format.ts`) |
| Схема й редактор spell-only ефекту | `SPELL_ONLY_EFFECTS`/`SPELL_ONLY_KINDS` (`schema.ts`, `cast/state.ts`), `describe-spell-only.ts`, `lib/utils/spells/editor/spell-only.ts`, зразок `InterruptCastEditor`, редактор `modifiers` з редактора `grantAbility` |
| Каст поза боєм | `castUtilityFor` (`utility-cast-handler.ts`), `lockCharacters`, `assertNotInActiveBattle`, `writeCharacterLog`, `ContentError` |
| Маршрути | `defineCharacterOperation` + `characterRoute`, `campaignGate` (ДМ), `memberScope`, `requireCharacterAccess`, `parseBody`, `withDM`, `errorResponse` |
| Сповіщення | `notifyPlayers` (ДМу), `notifyCharacterOwners` (кастеру), `notificationHref`, `NOTIFICATION_ICONS`, `NotificationBell` |
| Pusher | `safePusherTrigger`, патерн `after()` з `notify.ts`, `notifyChannelName`, `useNotificationsSync` |
| Клієнт | `campaignPost`/`campaignGet`, `useCrudMutation`, `useNotify`, `campaignKeys`, `characterKeys`, `heroKeys`; UI — `Button`, `SelectField`, `Checkbox`, `Textarea`, `ResponsiveDialog`, `HudButton`, `formatRelative` |
| Учасник/старт бою | `battleDataOf`, `CampaignSpellContext.campaign`, `buildCampaignContextForStart`, `buildCharacterParticipant` |
| Метрика | `pnpm content:coverage`, `verdicts.json` |

## Global Constraints
- Міграція лише додає (`ADD COLUMN ... DEFAULT`); `CREATE TABLE` немає. Ім'я `20261230000000_game_clock_sheet_effects` (якщо зайняте паралельною гілкою — наступний номер). Не додавати авто-згенеровані `ADD/DROP CONSTRAINT` дрейфу (`.claude/rules/db-deploy.md`).
- Ядро не називає систем; `sheetEffects` і годинник системно-нейтральні.
- Бій: зміни учасника лише через наявний flow `castUtility`/`upsertTimedEffect`; старт бою — та сама точка `battleDataOf`, `snapshotHash` пишеться наявним шляхом старту.
- `route.ts` тонкий: re-export з `lib/server/...`; Zod + `parseBody`; помилки `ContentError(API_ERRORS.X)` з ключами `errors.*` в обох `messages/{uk,en}`.
- Компоненти не імпортують `@/lib/api/*`; ключі запитів — фабрики (`campaignKeys.clock`, `campaignKeys.dmRequests`).
- Кирилиця лише в `messages/uk`; коментарі англійською, мінімальні.

## Review Focus
1. Гравець не може просунути годинник чи відповісти на запит (403); чужий персонаж у `targetCharacterIds` → 422; персонаж-ціль в активному бою → 409.
2. Довгий відпочинок не стирає `sheetEffects`; `persistResources: false` → відпочинок через мапу все одно просуває годинник.
3. Прострочений запис не потрапляє ні на аркуш, ні в бій; запис з рештою 3 хв → `duration: 30`, з рештою > доби → `14400`.
4. Подія годинника — дельта, без інвалідації `notificationKeys`; клієнт інвалідовує аркуш лише якщо в кеші є запис, що прострочився.
5. Відповідь ДМа видно в журналі кастера й у дзвіночку власника; повторна відповідь перезаписує текст.

---

### Task 1: міграція й чиста модель `sheetEffects`

**Files:** Modify `prisma/schema/core.prisma` (`Campaign.gameMinutes Int @default(0)`, `Character.sheetEffects Json @default("[]")`), Create `prisma/migrations/20261230000000_game_clock_sheet_effects/migration.sql`, Create `lib/constants/game-clock.ts`, Create `lib/utils/characters/sheet-effects/{schema,read,to-active}.ts`, `types/characters.ts` (`SheetEffectEntry`). Tests: `lib/utils/characters/sheet-effects/__tests__/*.test.ts`.

**Produces:**
- `REST_MINUTES: Record<'short'|'long', number>`, `MINUTES_PER_DAY = 1440`, `MAX_CLOCK_STEP = 43200`, `DURATION_UNIT_MINUTES = { minute: 1, hour: 60, day: 1440 }`.
- `SheetEffectEntrySchema` / `SheetEffectEntry = { id: string; spellId: string; name: string; casterId: string; casterName: string; modifiers?: StaticEffect[]; expiresAt: number; concentration?: true }`.
- `readSheetEffects(raw: unknown, gameMinutes: number): SheetEffectEntry[]` — по-рядковий `safeParse` (зламаний запис відкидається, решта лишається, як у `readResources`), фільтр `expiresAt > gameMinutes`.
- `upsertSheetEffect(list, entry, gameMinutes)` — прибирає прострочені й запис з тим самим `spellId`, додає новий.
- `withoutConcentrationOf(list, casterId)`.
- `sheetActiveEffects(entries, gameMinutes, round): ActiveEffect[]` — `id`/`abilityKey` = `sheet:<entry.id>`, `type: 'buff'`, `duration` за формулою з «Рішень», `abilityEffects` = `modifiers` (якщо є), `source: { participantId: '', name: casterName, abilityName: name }` — перевірити, що порожній `participantId` не ламає `effect-summary`; інакше не ставити `source`.

- [ ] SQL: `ALTER TABLE "campaigns" ADD COLUMN "gameMinutes" INTEGER NOT NULL DEFAULT 0; ALTER TABLE "characters" ADD COLUMN "sheetEffects" JSONB NOT NULL DEFAULT '[]';` → `pnpm exec prisma migrate dev` на локальній БД (або `migrate diff` + ручний SQL), `pnpm exec prisma generate`.
- [ ] Тести: read відкидає прострочений і зламаний запис; upsert замінює той самий `spellId`; `withoutConcentrationOf` лишає чужі й неконцентраційні; конвертер: 3 хв → 30 раундів, 2 доби → 14400, `expiresAt == now` → немає ефекту, `modifiers` → `abilityEffects`.
- [ ] Перевірити, що `prisma/__tests__/migrations-rls.test.ts` і тести дрейфу проходять (`pnpm test:run prisma/__tests__`).
- [ ] Коміт `feat(p10b): game clock and sheet effects columns, pure sheet-effect model`.

### Task 2: spell-only ефекти `sheetEffect` і `askDm`

**Files:** Modify `lib/utils/spells/model/schema.ts` (`SheetEffectSchema`, `AskDmSchema` у `SPELL_ONLY_EFFECTS`; `superRefine` на `SpellDefinitionSchema` і на `createSpellSchema`/update у `lib/schemas/spells.ts`: ці види лише при `executionMode === 'utility'`, issue `spellEditor.validation.utilityOnly`), `lib/utils/battle/spell/cast/state.ts` (`SPELL_ONLY_KINDS`), `lib/utils/abilities/registry/effects/describe-spell-only.ts` (опис: «На аркуші: N год», «Відповідь ДМа»), Create `components/spells/form/effects/editors/{SheetEffectEditor,AskDmEditor}.tsx` і реєстрація в `components/spells/form/effects/spell-only-editors.ts`, `messages/{uk,en}` (`spellEffects.kinds.sheetEffect|askDm`, підписи редактора, `spellEditor.validation.utilityOnly`). Tests: sibling `__tests__` схеми, describe і редактора.

**Produces:** `type SheetEffectSpellEffect`, `sheetEffectOf(def: SpellDefinition): SheetEffectSpellEffect | undefined`, `asksDm(def: SpellDefinition): boolean` у `lib/utils/spells/model/execution.ts`.

- [ ] Тести схеми: `sheetEffect` з `executionMode: 'utility'` валідний; без utility — issue `utilityOnly`; `amount` 0/100 відхиляється; `modifiers` > 6 відхиляється.
- [ ] Редактор `SheetEffectEditor`: число + `SelectField` одиниці + перевикористаний редактор `modifiers` з `grantAbility` (не копіювати). `AskDmEditor` — порожній, як `InterruptCastEditor`.
- [ ] Тест describe: обидва види дають текст, без сирих ключів.
- [ ] `pnpm test:related <touched>` → PASS; коміт `feat(p10b): sheetEffect and askDm spell-only effects`.

### Task 3: годинник — сервер

**Files:** Create `lib/server/campaigns/game-clock.ts`, Modify `lib/pusher/channels.ts` (`GAME_CLOCK_EVENT`), `types/campaigns.ts` (або чинний доменний файл; `GameClockEvent { campaignId; gameMinutes }`), `lib/server/characters/core/rest-handler.ts`, `lib/server/world/rest.ts`, `lib/schemas/world.ts` + `types/world.ts` (`minutes?`), `lib/server/world/travel-handlers.ts` (travel/enter/exit), Create `lib/schemas/game-clock.ts`, `lib/server/campaigns/clock-handlers.ts`, `app/api/campaigns/[id]/clock/route.ts`. Tests: `lib/server/campaigns/__tests__/game-clock.test.ts`, наявні тести rest/travel.

**Produces:**
- `advanceGameClock(db: Pick<Prisma.TransactionClient,'campaign'>, campaignId: string, minutes: number): Promise<number>` — `update({ data: { gameMinutes: { increment } }, select })`, повертає нове значення; `minutes ≤ 0` → лише читання.
- `publishGameClock(campaignId: string, gameMinutes: number): void` — ДМ + `campaignMember` userIds, `safePusherTrigger` на `notifyChannelName(u)` через `after()` (fallback `void send()` як у `notify.ts`; спільну функцію `publishToUsers` винести з `notify.ts`, а не копіювати).
- `GET /clock` (учасник кампанії, `requireCampaignAccess`) → `{ gameMinutes }`; `POST /clock` (`withDM`, `gameClockStepSchema = z.object({ minutes: z.number().int().min(1).max(MAX_CLOCK_STEP) })`) → `{ gameMinutes }`.

- [ ] `restParty`: усередині наявної транзакції `advanceGameClock(tx, campaign.id, REST_MINUTES[kind] ?? 0)`; після транзакції `publishGameClock`; відповідь += `gameMinutes`.
- [ ] `applyWorldRest`: якщо `persistResources` вимкнено і `kind !== 'none'` — все одно просунути годинник (без `restParty`).
- [ ] Подорож: після відпочинку `advanceGameClock(prisma, campaignId, body.minutes ?? 0)` + publish.
- [ ] Тести: короткий +60, довгий +480, `close`/`session` 0; подорож з `minutes: 120` і відпочинком `long` → +600; гравець на `POST /clock` → 403; `minutes: 0` → 400; publish отримує ДМа й учасників (мок `safePusherTrigger`).
- [ ] `pnpm test:related <touched>` → PASS; коміт `feat(p10b): campaign game clock advanced by rests, travel and DM`.

### Task 4: годинник — клієнт

**Files:** Modify `lib/api/campaigns.ts` (`getGameClock`, `advanceGameClock`), `lib/api/world.ts` (`minutes` у запитах), `lib/hooks/campaigns/keys.ts` (`clock: (id) => ['campaign-clock', id]`), Create `lib/hooks/campaigns/useGameClock.ts` (`useGameClock(campaignId)` — `staleTime: Infinity` при живому Pusher, інакше 60 с як у `useNotifications`; `useAdvanceClock(campaignId)` — `useCrudMutation` з `setQueryData` з відповіді), barrel, Modify `lib/hooks/notifications/useNotificationsSync.ts` (обробник `GAME_CLOCK_EVENT`), `lib/hooks/characters/useOutOfCombat.ts` (`useRest` пише `gameMinutes` з відповіді в кеш), Create `lib/utils/common/game-clock-format.ts` (`clockParts(minutes) → { day, hh, mm }`), Create `components/campaigns/clock/{GameClockBadge,GameClockControl}.tsx`, Modify `app/(app)/campaigns/[id]/dm/characters/page-client.tsx` (контроль поряд з `PartyRestActions`), `components/world/travel/TravelPanel.tsx` (поле «Час у дорозі, год»), `messages/{uk,en}` (`gameClock.*`). Tests: hook + компоненти в sibling `__tests__`.

- [ ] `useNotificationsSync`: на `GAME_CLOCK_EVENT` — `setQueryData(campaignKeys.clock(campaignId), { gameMinutes })`; якщо кешований аркуш (`characterKeys.sheet(campaignId, …)` через `getQueriesData`) має запис з `expiresAt ≤ gameMinutes` — інвалідувати лише його. `notificationKeys` не чіпати.
- [ ] `GameClockBadge`: «День {day}, {hh}:{mm}» (ICU у messages). `GameClockControl` (лише ДМ): бейдж + кнопки +10 хв / +1 год / +8 год / довільне значення у `ResponsiveDialog`.
- [ ] Тести: формат 0 → «День 1, 00:00», 1500 → «День 2, 01:00»; подія оновлює кеш без рефетчу; контрол викликає мутацію з `{ minutes: 60 }`; `TravelPanel` передає `minutes` у годинах × 60.
- [ ] `pnpm test:related <touched>` → PASS; коміт `feat(p10b): game clock badge, DM control and live sync`.

### Task 5: `sheetEffects` — сервер і перенос у бій

**Files:** Modify `lib/schemas/out-of-combat.ts` (`utilityCastSchema` += `targetCharacterIds?: z.array(id).min(1).max(20)`, `question?: z.string().trim().max(500)`), `lib/server/characters/core/utility-cast-handler.ts`, `lib/constants/api-errors.ts` (`OOC_CAST_BAD_TARGETS`), Create `lib/server/characters/core/sheet-effects-handler.ts` + `lib/server/characters/operations/sheet-effects.ts` + `app/api/campaigns/[id]/characters/[characterId]/sheet-effects/[entryId]/route.ts` (DELETE: власник або ДМ), Modify `lib/server/characters/core/sheet-handler.ts` + `types/characters.ts` (`CharacterSheet.sheetEffects: SheetEffectEntry[]`), `lib/server/characters/participant.ts` і `lib/utils/battle/types/participant.ts` (`CampaignSpellContext.campaign.gameMinutes?`), `lib/server/battles/mutations/start/start-build-context.ts` (читати `gameMinutes`), `lib/server/battles/participant/from-character/resources.ts` (`battleDataOf` → `activeEffects: sheetActiveEffects(...)`), `lib/utils/battle/spell/cast/utility.ts` (`sheetEffect` на кастера). Tests: `utility-cast-handler`, `resources`/`from-character`, `cast/__tests__/utility.test.ts`, нова тека для DELETE.

- [ ] Каст: якщо `sheetEffectOf(spell.definition)` — цілі = `targetCharacterIds ?? [character.id]`; перевірка (активні, ця кампанія, ≤ максимуму цілей закляття, `assertNotInActiveBattle` для всіх) → інакше 422 `OOC_CAST_BAD_TARGETS`. У транзакції: читання `gameMinutes`, `lockCharacters` для цілей (+ власників концентраційних записів кастера, знайдених через `array_contains`), `withoutConcentrationOf` якщо закляття концентраційне, `upsertSheetEffect` на кожній цілі. Провал тесту касту (тестова система) — запис не створюється. `log.data` += `sheetMinutes`, `targets` (імена).
- [ ] Каст без `sheetEffect` і без `askDm` — поведінка 10a без змін (регресійний тест).
- [ ] Аркуш: `sheetEffects` = `readSheetEffects(row.sheetEffects, campaign.gameMinutes)`; `buildCharacterParticipant` отримує `gameMinutes`, тож модифікатори активних записів видно в статах аркуша через наявний `collectModifiers`.
- [ ] Старт бою: тест «персонаж з активним записом 3 хв → `activeEffects[0].duration === 30`, `abilityEffects` на місці»; прострочений — не переноситься; без `gameMinutes` у контексті — `[]` (як зараз). Раунд `appliedAt` — той, з якого стартує бій у `start-battle-handler`.
- [ ] Бій: `castUtility` з `sheetEffect` → `upsertTimedEffect` на кастері (`timedKey: sheet:<spellId>`, rounds = `amount × DURATION_UNIT_MINUTES[unit] × ROUNDS_PER_MINUTE`, стеля `MAX_DURATION_ROUNDS`); інших цілей у бою не чіпає.
- [ ] DELETE: чужий гравець 403, невідомий `entryId` 404, успіх прибирає запис.
- [ ] `pnpm test:related <touched>` → PASS; коміт `feat(p10b): sheet effects from utility casts carried into battle`.

### Task 6: `sheetEffects` — UI аркуша й вибір цілей

**Files:** Modify `lib/api/characters.ts` (`removeSheetEffect`), `lib/hooks/characters/useOutOfCombat.ts` (`useRemoveSheetEffect` з `heroKeys`; `useUtilityCast` приймає `targetCharacterIds`/`question`), Create `components/character-profile/hero/SheetEffectsList.tsx` (залишок = `expiresAt − useGameClock`, формат через наявний `durationArgs`/`abilityRegistry.duration` у хвилинах → раунди або новий ICU-ключ; кнопка «Зняти» для власника/ДМа), місце показу — блок героя на аркуші (поруч із `RacePassive`/вітальними), Modify `components/character-profile/hero/UtilityCastButton.tsx` (якщо закляття має `sheetEffect` і цілі не self — мультивибір героїв кампанії з наявного хука ростера, за замовчуванням кастер; якщо `askDm` — `Textarea` «Питання до ДМа»), `lib/server/spells/book-spells-by-ids.ts`/`types/spells.ts` (`BookSpell` знає `sheetEffect`/`askDm` — мінімальні прапорці, не весь ефект), `messages/{uk,en}`. Tests: компоненти в `__tests__`.

- [ ] Тести: список ховає запис, щойно кешований годинник його прострочив; «Зняти» викликає мутацію; кнопка касту передає `targetCharacterIds` і `question`; без `sheetEffect` вибору цілей немає.
- [ ] `pnpm test:related <touched>` → PASS; коміт `feat(p10b): sheet effects list and cast targets on the character sheet`.

### Task 7: запит до ДМа

**Files:** Modify `lib/constants/character-log.ts` (`DM_REQUEST: 'dm_request'`), `lib/server/characters/core/utility-cast-handler.ts` (якщо `asksDm` — рядок з `kind: DM_REQUEST` замість `SPELL_CAST`, `data` += `question`; після транзакції `notifyPlayers({ userIds: [campaign.dmUserId] − актор, items: [{ type: 'dmRequest', refId: logId, href }] })`), `lib/server/characters/log.ts` (`writeCharacterLog` має повертати id рядка або окремий `create`), `lib/constants/notifications.ts` (`dmRequest`, `dmAnswer`; `NOTIFICATION_TILE_TYPES['my-character']` += `dmAnswer`), `lib/utils/notifications/href.ts` (`dmRequest` → `/campaigns/{id}/dm/characters?request={refId}`, `dmAnswer` → `/campaigns/{id}/character?tab=log`), `components/notifications/notification-icons.tsx`, Create `lib/schemas/dm-requests.ts`, `lib/server/campaigns/dm-requests.ts` (list + answer), `app/api/campaigns/[id]/dm-requests/route.ts` (GET, ДМ), `app/api/campaigns/[id]/dm-requests/[logId]/route.ts` (PATCH `{ answer: string.trim().min(1).max(2000) }`, ДМ), `lib/api/campaigns.ts`, `lib/hooks/campaigns/{keys.ts,useDmRequests.ts}` (`dmRequests: (id) => ['campaign-dm-requests', id]`), Create `components/campaigns/dm-requests/DmRequestsPanel.tsx` на `dm/characters/page-client.tsx` (непрочитані зверху, `?request=` підсвічує й розгортає), `lib/utils/characters/resources/describe-log.ts` (`dm_request`: «Каст X · питання: … · відповідь ДМа: …» або «чекає відповіді»), `messages/{uk,en}` (`common.notifications.dmRequest|dmAnswer`, `rest.log.dmRequest`, тексти панелі). Tests: handler, routes, describe-log, панель.

- [ ] GET: останні 50 рядків `kind: 'dm_request'` кампанії (`createdAt desc`) з іменем персонажа; без відповіді — першими.
- [ ] PATCH: рядок іншої кампанії → 404; гравець → 403; зберігає `answer`, `answeredAt` (ISO), повторна відповідь перезаписує; `notifyCharacterOwners({ events: [{ characterId, type: 'dmAnswer', refId: logId }] })`; позначити прочитаним `dmRequest` ДМа для цього `refId`.
- [ ] Список ДМа оновлюється через наявний `NOTIFICATIONS_CHANGED_EVENT` (інвалідувати `campaignKeys.dmRequests` у `useNotificationsSync`) — без окремої події.
- [ ] Тести: каст з `askDm` пише `dm_request` і сповіщує ДМа (але не коли ДМ кастує сам); журнал кастера показує питання й відповідь; дзвіночок має іконку й текст для обох типів.
- [ ] `pnpm test:related <touched>` → PASS; коміт `feat(p10b): DM request spells with answers in the caster journal`.

### Task 8: дані, вердикти, whatsNew, документація

**Files:** `scripts/srd/overrides/spells-utility.ts` (хелпери `sheet(amount, unit, modifiers?)`, `askDm()`, `utility(targeting, extra?)`), `data/templates/grim-d100/spells.json` (+ `i18n/uk.json` за потреби), `docs/superpowers/research/2026-11-28-content-gaps/verdicts.json`, `lib/onboarding/whats-new.ts` (`{ id: '2026-12-05-game-clock', date: '2026-12-05', audience: 'all' }` — дата коміту), `messages/{uk,en}/whatsNew.json`, `docs/architecture/{abilities,battle,platform}.md` (розділ «Ігровий час і ефекти на аркуші, Ч10b»), `docs/STATUS.md`.

- [ ] До змін: `pnpm content:coverage --template srd-5.2` і `--template grim-d100` → зберегти числа.
- [ ] SRD `SHEET_DURATION`: Comprehend Languages 1 год, Tongues 1 год, Water Breathing 24 год, Water Walk 1 год, Meld into Stone 8 год, Gentle Repose 10 днів, Private Sanctum 24 год (лишається PARTIAL `BARRIER_ZONE`) → решта FULL.
- [ ] SRD `DM_RESOLUTION` / `INFO_DETECTION` (16 рядків: Augury, Commune, Commune with Nature, Contact Other Plane, Detect Evil and Good, Detect Magic, Detect Poison and Disease, Detect Thoughts, Divination, Find the Path, Find Traps, Identify, Legend Lore, Locate Animals or Plants, Locate Creature, Locate Object) + Instant Summons, Zone of Truth → `utility` + `askDm` (+ `sheet` для тривалих концентраційних: Detect *, Detect Thoughts, Locate *, Zone of Truth) → FULL; що з механікою в бою лишилось невиражене — PARTIAL зі своїм ключем.
- [ ] Grim: 17 `SHEET_DURATION` і 12 `DM_RESOLUTION`. Фіксована тривалість → `sheetEffect` → FULL; тривалість від характеристики → лишається PARTIAL з новим ключем `SHEET_DURATION_FORMULA` (питання власнику).
- [ ] Після змін — ті самі команди; числа до → після в `docs/STATUS.md`. Шаблони НЕ публікувати.
- [ ] Тексти whatsNew (обидві мови) і рядок STATUS «Ч10b, хвости».
- [ ] Коміт `data(p10b): sheet durations and DM requests in templates; docs`.

### Task 9 (контролер, не виконавець): гейти кінця гілки
`pnpm test:ratchets`, один повний `pnpm test:run`, `NODE_OPTIONS=--max-old-space-size=8192 pnpm exec tsc --noEmit`, `pnpm cycles`, `pnpm lint:dirs --changed main`; одне Opus-рев'ю + один фікс-прохід; `/simplify` (1 агент). Merge лише після «так»; push не робити.

**Живий прогін (контролер, пізніше, `next start` на локальній БД):** ДМ +1 год → бейдж у другій вкладці гравця оновився без перезавантаження; Tongues поза боєм → запис на аркуші з рештою 60 хв; короткий відпочинок → 0 хв і запис зник; Water Breathing на двох героїв; старт бою з активним записом → таймер у раундах на жетоні; Augury з питанням → дзвіночок ДМа → відповідь на сторінці героїв → дзвіночок і журнал гравця; подорож з «2 год».

## Хвости (свідомо поза 10b)
- Формульні тривалості Grim (`SHEET_DURATION_FORMULA`).
- Бій не просуває годинник і не знімає запис аркуша, коли концентрацію збито в бою; концентраційний запис у бою не має `concentrationOf`.
- `askDm` у бою — лише рядок журналу.
- Відкат годинника назад.
