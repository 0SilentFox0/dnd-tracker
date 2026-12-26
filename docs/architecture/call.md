# Дзвінок кампанії (LiveKit)

Голосовий дзвінок (камери на Legend) для учасників кампанії. Існує лише поки триває ігрова сесія ([sessions.md](sessions.md)), живе в layout кампанії й переживає навігацію всередині неї. План: `docs/archive/superpowers/2026-12-18-campaign-call-exec.md`.

## Провайдер і тригер самохостингу

- LiveKit Cloud (план Ship). Серверний SDK лише в `lib/server/call/livekit.ts`; клієнт — `livekit-client` + `@livekit/components-react` (хуки та `RoomAudioRenderer`, без стилів і префабів).
- Перехід на самохостинг — коли перший рахунок перевищить 50 USD; код не змінюється, лише `LIVEKIT_URL` і ключі. Алерт на використання — на ~70% квоти Ship.

## Env

- `LIVEKIT_URL` (читається також під час білда для CSP `connect-src`), `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` — Vercel Preview + Production. Без них `callAvailability.configured = false` і UI дзвінка не показується.
- Секрет лише в `lib/server/call/livekit.ts`; у клієнт іде тільки `LIVEKIT_URL` усередині відповіді токена.

## Сервер (`lib/server/call/`, `app/api/campaigns/[id]/call/token`)

- Кімната = `session-<sessionId>`; окремого `createRoom` немає, LiveKit створює її за першим входом (порожня кімната живе за `empty_timeout` Cloud).
- Токен: TTL `CALL_TOKEN_TTL` (5 хв); перед видачею `ensureCallRoom` створює кімнату `session-<id>` (idempotent, `emptyTimeout` 10 хв; помилка LiveKit = 503 `CALL_NOT_CONFIGURED`), `canPublish`, без data-каналу; `canPublishSources` = мікрофон (+ камера, коли `video`). Ім'я — `users.displayName`, `identity` = `userId`, метадані `{ role }`.
- Маршрут: учасник кампанії, не демо-копія, є активна сесія (інакше 409), ліміт `CALL_TOKEN_RATE_LIMIT`, тариф береться за **DM кампанії** (`getCampaignPlan`), не за викликачем.
- Доступність (`callAvailability`) повертається в `GET .../sessions/active` → `call: { configured, voice, video }`; для шаблонів і демо — все `false`.
- Кінець сесії → `closeCallRoom` (після відповіді, помилки логуються без секретів і не кидаються): усі відключаються за секунди.
- Простій: `endIfIdle` питає `callPresence` лише коли БД каже «простій»; `present`/`unknown` → не простій. Клієнтський `useSessionIdleWatch` рахує `callParticipants > 0` активністю.

## Тарифи

`callVoice` (усі плани, включно з Free) і `callVideo` (Legend) у `lib/constants/platform/plans.ts`; плани гравців не потрібні. Деталі — [billing.md](billing.md).

## Клієнт

- Шари: `lib/api/call.ts` → `lib/hooks/call/` (eager, без LiveKit) → `components/call/`; весь LiveKit — `lib/hooks/call/room/*` і `components/call/room/*`, `CallHost` вантажить `room/CallRoom` через `next/dynamic` лише після першого входу (prefetch, коли є сесія й голос). Охоронний тест `lib/__tests__/call-bundle-split.test.ts`.
- `CallProvider` (layout кампанії): контролер стану, авто-вихід (5 хв наодинці / 30 хв без мови, тост), гаряча клавіша `M`, контексти керування, присутності й сесії. Вихід з кампанії = відключення. Падіння сторінки дзвінок не рве: `campaigns/[id]/error.tsx` стоїть усередині layout-а (див. [platform.md](platform.md), «Error pages»).
- Вхід: `join({ ready })` бере мікрофон синхронно в кліку (`getUserMedia`), чекає `ready` (старт сесії для DM), потім токен. Мікрофон заборонено → listen-only + тост `call.micBlocked`.
- Відключення з причиною `ROOM_DELETED` / `PARTICIPANT_REMOVED` — нормальний кінець сесії, без помилки.
- `M` — один слухач, поки статус `connected`; ігнорує `shortcutBlocked`, `repeat`, а редактор колод показу (`CanvasEditor`) вмикає `useSuppressSingleKeys()` (`lib/hooks/common/input/shortcut-guard`) (там `M` = анімація).

## Док: слоти й режими

Сторінка зі своєю кнопкою дзвінка (банер дашборду: `CallToolTile look="button"`) реєструє `useCallEntryPoint()`; поки така є, `CallHost` не малює плаваючу пілюлю (вона інакше `fixed` справа знизу у в'юпорті). Одна док-панель порталиться в останній зареєстрований слот (`useCallDockSlot(variant)`), інакше плаває справа знизу (`--call-dock-h` піднімає `ToastHost`). На телефоні плаваюча рамка стоїть над нижньою смугою (`--float-bottom` на `html`, `hud.css`), а кнопки масштабу, легенда й «Куди далі» карти світу піднімаються над нею (`--map-lift` у `world-atlas.css`; повний екран накриває рамку, тож там підйому немає). Режими: `collapsed` (пілюля, без `<video>`), `speaker` (одна плитка, згасає за 3 с), `strip` (до 6 плиток 160×90); значення за замовчуванням — `resolveDockMode`, вибір користувача зберігається по варіанту (`call-dock-mode`).

| Варіант | Де | Примітки |
|---|---|---|
| `page` | плаваюча рамка | `collapsed` |
| `battle` | одна кнопка дзвінка (`BattleCallBlock`): для DM — під лівою панеллю інструментів (портал у слот `useBindCallToolbarSlot` палітри `MapToolPalette`), інакше під бейджем раунду; клік відкриває flyout праворуч (стиль флайаутів палітри) зі слотом дока (слот `battle` прив'язується лише поки flyout відкритий, інакше `none` і жодного `<video>`) або з «Приєднатися» (`CallJoinPill`), поки дзвінок не активний | `speaker` 128×72 або `strip` ≤ 4 у 2 колонки, без скролу; плаваючої пілюлі в бою немає (`CallHost` її не малює); `H` ховає кнопку; на телефоні слот `none`, плитка у верхньому ряду → шторка |
| `showConsole` | вкладка «Дзвінок» у `ShowControlRail` | 2 колонки 160×90; коли вкладка неактивна або консоль схована — `none` (плитка в кутовому ряду сцени) |
| `showStage` | під лівим кутовим рядом `PlayerStageChrome` | `speaker` 128×72 |
| `none` | — | лише плитка, без тайлів |

Телефон: завжди пілюля над safe-area (крім `none`, де лише плитка) і шторка з плитками; закриття шторки демонтує всі `<video>`.

## Камера на токені (частина C)

- Перемикач на глядача: `createStorageFlag('call-token-cams', true)`, гаряча клавіша `V` (`useTokenCamsHotkey`, активна лише в бою при наявних камерах; на `V` також висять редактор шоу та світу, але вони не змонтовані разом із боєм), пункт у `CallControlButtons` (лише коли `video`).
- Дані без LiveKit у бойовому бандлі: `CallRoom` → `CameraFeedsPublisher` (`lib/hooks/call/room/use-camera-feeds`) будує `Map<userId, { attach, mirrored, isDM }>` (стабільні об'єкти поки трек не змінився; `useTracks` оновлюється лише на подіях публікації/підписки/mute, `isDM` з метаданих токена) (`lib/utils/call/camera-feeds`) і кладе через `bridge.setCameras`; контролер віддає її як `CallCamerasContext` лише коли `video` і `connected`/`reconnecting`.
- Відповідність токен → користувач: `tokenCameraUserId` (`lib/utils/call/token-camera`): без `summonedBy` і `charmOrigin`; герой (`character`) → його `controlledBy`, а герой під керуванням DM (`controlledByDm`) → завжди камера DM (юзер DM береться з фіду з `isDM`); юніт під керуванням DM (без `controlledBy` або DM) → камера DM лише поки це його хід (`activeId` = `view.currentId`), юніт гравця — ніколи. Кілька героїв одного користувача діляться треком.
- `MapTokensLayer` → `useTokenCameraFeeds` → `pickCameraTokens`: `portraitPx * zoom ≥ 40` (вимикається нижче 34, гістерезис; zoom із `MapZoomContext`), не більше 6 токенів (спершу більші, потім за id); `Portrait` отримує `camera` і малює `<video>` (`PortraitCamera`) замість `<img>`, власний токен — дзеркально. Без треку, з вимкненою/вимкненим камерою, без `callVideo` або з вимкненим перемикачем лишається аватар. Шар один (180p), `adaptiveStream` зупиняє приховані елементи.

## Рамки плиток

Плитки `speaker`/`strip` мають CSS-рамку (`components/call/room/call-frame.css`, без зображень); акцент `--call-accent` = клас героя (палітра `raceColorAt` за порядком класів у `class-icons`), без відомого класу — раса, DM — `--hud-ember`, без героя — нейтральний. Мовлення = яскравіше сяйво (не при `prefers-reduced-motion`). Відповідність userId → герой: `useTileAccents` бере компактний `useCharacters` кампанії (`controlledBy`), чиста логіка в `lib/utils/call/tile-accent`.

Камера підміняє і портрет героя в `HeroMedallion` (той самий `useTokenCameraFeeds`).

## Залишкові ризики

- Старий токен більше не може заново створити видалену кімнату: у проєкті LiveKit Cloud auto-create кімнат має бути ВИМКНЕНО (налаштування Cloud, не в коді), кімнати створює лише `ensureCallRoom` у token-хендлері. Якщо налаштування ввімкнене, поведінка лишається безпечною (кімната закриється за empty-timeout).

## Пізніше

- Самохостинг LiveKit за тригером вище.
