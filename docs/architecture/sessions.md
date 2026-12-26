# Ігрові сесії

Сесія — один вечір гри. Живе на `world_sessions` (поверх стора карти світу), завершується вручну, при заміні або після 15 хв без активності й зберігає детермінований підсумок. Опційний переказ від AI дописується в той самий підсумок.

## Сервіс і шар

- `lib/server/sessions/service.ts` — `startGameSession`, `endGameSession`, `endIfIdle`, `endIdleSessions`, `getActiveSession`, `getSessionDetail`. Панель світу (`lib/server/world/session-handlers.ts`) і кнопка на дашборді йдуть через нього, тож кожна завершена сесія отримує підсумок.
- Колонки `world_sessions`: `summary` (JSON), `startState` (JSON, стан квестів і зіграних секцій на старті), `endReason`, `startedById`.
- Гонки: старт двох вкладок — один рядок, інша отримує 409 `WORLD_SESSION_CONFLICT`; завершення — захоплення через `updateMany where endedAt null`, повторний виклик повертає завершений рядок без змін.
- Шар: route → `lib/api/sessions.ts` → `lib/hooks/sessions/` (ключі `sessionKeys`) → `types/campaign/sessions.ts`. Подія `session-changed` (Pusher `publishToUsers`, `announceSessionChange`) оновлює кеш активної сесії; polling нема.

## Маршрути (`app/api/campaigns/[id]/sessions/`)

| Маршрут | Хто | Що |
|---|---|---|
| `POST /` | DM | старт; назва за замовчуванням `session.defaultName` мовою DM; ліміт `SESSION_START_RATE_LIMIT` |
| `GET /active` | учасник | активна сесія (`{ session, call }`) |
| `POST /[sessionId]/end` | DM | `reason`: `dm` або `idle` (idle перевіряє активність, інакше 409 `SESSION_NOT_IDLE`) |
| `GET /[sessionId]` | DM | деталі; якщо завершена без підсумку — одноразова перебудова |
| `POST /[sessionId]/retell` | DM | AI-переказ, див. нижче |

`MAX_WORLD_SESSIONS` (200) діє й на ігрові сесії.

## Джерела підсумку

Підсумок будується один раз у кінці (`summary-store.ts` → чиста `lib/utils/sessions/summary.ts`), списки обмежені 20 елементами з полем `more`. Помилка побудови не блокує завершення: `summary = null`, помилка в лозі.

| Секція | Джерело | Примітка |
|---|---|---|
| battles | `battle_events` + сцени, без `ownerUserId` | рахується бій, що завершився у вікні; `details`/`resultText` не читаються |
| heroes | `character_logs` (`xp`, `advance`, `battle_result`) | ключі через `describeCharacterLog` |
| loot | `inventory_log` | сирий SQL лише з назвами й кількістю |
| travel | `world_travel_log` | ноги, привали, назви маркерів |
| quests | `quests` проти `startState` | `dmOnly` позначено |
| scenes | `scenario_pages` проти `startState.playedSections` | `content` цілком не читається |

Підсумок, перебудований пізніше (після збою побудови), використовує поточний стан квестів, тому diff квестів у ньому наближений; сцени обмежені `updatedAt < end`. `readStartState` читається поза транзакцією створення сесії (розрив у мілісекунди, прийнятний). Крити від заклять у `crits` не рахуються. Списки `objectivesDone`, `chapters`, `downed` обрізані тим самим лімітом, лічильники в `headline` повні. Рівні (`levelUps`) рахуються лише для систем із `progression.levels`.

Індекси `(campaignId, createdAt)` на `character_logs` і `inventory_log` обмежують вікно.

## Авто-завершення за простоєм

- Поріг `SESSION_IDLE_MINUTES = 15`; «остання активність» — `activity.ts` (агрегати `max` по шести джерелах).
- Три шляхи: клієнтський `useSessionIdleWatch` (раз на хвилину, `end` з `reason: idle`), ліниве завершення при завантаженні дашборда, щоденний крон усередині `app/api/cron/assistant-cleanup` (`endIdleSessions`; окремого Vercel-крону нема через бюджет Hobby).
- Сесія без активності закривається з `endedAt = startedAt + 1 мс` (тривалість 0, а не години); за наявності активності `endedAt = остання активність + 1 мс`, бо кінець вікна підсумку виключний.
- Простій = немає рядків-джерел **і** нікого в дзвінку: `endIfIdle` питає `callPresence` лише після «простою» в БД (`present`/`unknown` → не простій), клієнтський `useSessionIdleWatch` рахує `callParticipants > 0` активністю. Див. [call.md](call.md).
- Крон і `endIdleSessions` пропускають демо-копії та шаблони, беруть найстаріші спершу (`startedAt asc`, до 200).

Завершення сесії (лічильник > 0) закриває кімнату дзвінка (`closeCallRoom`) після відповіді.

## `endReason`

`dm` (вручну), `idle` (простій; у UI «Завершено автоматично»), `replaced` (старт нової сесії закрив попередню).

## AI-переказ

`retell-handler.ts` + `lib/server/sessions/retell.ts`: `aiGuard` (503 без AI, `aiAssistant` за планом), ліміт `AI_RATE_LIMITS.summary`, модель DM (`pickDmSmartTextModel`), `generateText`. Вхід моделі — лише збережений підсумок без `ai` (`lib/ai/prompts/session-retell.ts`), інструкції кампанії та мова DM; сирих логів нема. Результат пишеться в `summary.ai = { text, model, at }`, повторний запуск замінює. Помилки провайдера — через `aiErrorMessage`, ключ і сире повідомлення ніколи не потрапляють у лог чи відповідь. Підсумок без `ai` → 409 `SESSION_SUMMARY_MISSING`.

## Egress

Без polling; одне вузьке джерело на секцію; відповідь retell оновлює кеш деталей через `setQueryData`, без повторного запиту.
