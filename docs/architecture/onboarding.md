# Онбординг: перші кроки, підказки, «Що нового», довідка

Спека: `docs/archive/superpowers/specs/2026-10-22-onboarding-design.md`.

## Реєстр (`lib/onboarding/`, чисті дані й функції)

У TS лишаються лише `id`, `date`, `audience`, `href`, `helpSlug`, `optional`, `informational`, `isDone` і скелет help-статей; **тексти — у `messages/{uk,en}/{onboarding,whatsNew,help}.json`** (див. [i18n.md](i18n.md)). Не-React код віддає id/variant, переклад — на межі (клієнт: `useTranslator`; help — сервер).

- `checklists.ts` — кроки ДМ (`DM_STEPS`: 6 обов'язкових + optional) і гравця (`PLAYER_STEPS`); кожен крок має `isDone(facts)`. `StepStatus` несе `id` і необов'язковий `variant` `{ name, params }` (напр. `pending` + `{count}`), а не готові тексти; `step-text.ts` (`stepText(t, role, step)`) дає `checklist.<role>.<id>.title|description[Variant]` для клієнта й MCP.
- `progress.ts` — `checklistProgress`, `checklistState` (`open` → `collapsed` на 7 днів після першого «все виконано» → `hidden`; збережена дата завершення фіксує результат, регрес фактів чекліст не розгортає), `unseenWhatsNew`/`visibleWhatsNew`, `isHintHidden`.
- `hints.ts` (`HINTS`), `whats-new.ts` (`WHATS_NEW`, новіші першими), `help/` (`HELP_ARTICLES` — скелет статей без текстів: `slug`, секції, форма блоків; текст `help.<slug>.title|summary|sections.s<i>.heading|b<j>`, список — об'єкт `i0..iN`; тест скелет↔JSON ловить розбіжність).
- Імпорт компендіуму: підказка `dm.compendium-import`, стаття `/help/compendium-import`, запис «Що нового» `2026-10-29-compendium-import-guide`; на сторінці імпорту кроки показує `StepIndicator` (`components/common`).
- `flag-keys.ts` — ключі прапорців і `FLAG_KEY_RE`.

## Правило: прогрес = факти, у БД лише прапорці

Виконання кроків **не зберігається** (крок гравця «бій» — участь у будь-якому бою, що стартував; «аркуш» — `seen:player-sheet` або вже був бій) — `lib/server/onboarding/facts.ts` рахує його з даних кампанії одним `$queryRaw` (`readOnboardingSnapshot`): підзапити `count` плюс потрібні прапорці (`checklist:<id>`, `seen:player-sheet`) — на Vercel `connection_limit = 1`, окремі запити йшли б послідовно. Тому нинішні кампанії одразу бачать реальний прогрес. Факти не рахують рядки, засіяні шаблоном (відсіюються за `sourceId`).

`user_onboarding_flags (userId, key, value)` тримає лише:

| Ключ | Значення |
|---|---|
| `hint:<id>` | підказку закрито; приймаються лише id з `HINTS` |
| `hint:*` | сховано всі підказки, включно з майбутніми |
| `seen:player-sheet` | гравець відкрив аркуш схваленого героя (`PlayerSheetHint`); окремо від `hint:*`, щоб дії з підказками не міняли прогрес |
| `checklist:<campaignId>` | `hidden` або ISO-дата першого «все обов'язкове виконано» |
| `whats-new` | id останнього побаченого запису; при першому `GET /api/onboarding` ставиться на найновіший, тож новий користувач не бачить історію бейджем |

## API і клієнт

- `GET /api/onboarding` → `{ flags, audiences }` (ролі користувача в усіх кампаніях — для фільтра «Що нового»).
- `PUT /api/onboarding/flags` `{ key, value? }` — Zod за `FLAG_KEY_RE`; `checklist:<id>` — лише для члена кампанії.
- `POST /api/onboarding/reset` `{ scope: "hints" | "checklists" }`.
- `GET /api/campaigns/[id]/onboarding` → `{ role, state, steps, requiredDone, requiredTotal }`; ядро — `readCampaignOnboarding` (`lib/server/onboarding/campaign.ts`, членство перевіряє виклик), сторінка кампанії викликає його напряму й засіває кеш через `PrefetchedQuery`.
- `lib/api/onboarding.ts` → `lib/hooks/onboarding` (`useOnboardingFlags`, `useOnboardingHint`, `useCampaignOnboarding`, `useWhatsNew`) → `components/onboarding` (`OnboardingChecklist`, `OnboardingHint`, `WhatsNewButton`, `HelpArticleView`, `HelpSettings`). Сторінки — `app/(app)/help`, `app/(app)/help/[slug]` і ті самі в кампанії, `app/(app)/campaigns/[id]/help` (із боковим меню); спільні view — `components/help/{HelpHomeView,HelpArticlePageView}` (головна — картки розділів `HelpAreaCard`, розділ — `?area=<id>`; акценти й прапорці артів `public/help-art/<id>.webp` — `lib/constants/platform/help-areas.ts`; картка спільна з правилами — `components/hud/ArtCard`), посилання всередині довідки — `HelpLink` / `useHelpHref` (не губить кампанію).

## Помилки

Будь-яка помилка API онбордингу → компонент рендерить `null`; сторінка кампанії ловить помилку читання чекліста. Онбординг ніколи не блокує роботу.

## Як додати

- **Крок** — рядок у `DM_STEPS`/`PLAYER_STEPS` і ключі `onboarding.checklist.<role>.<id>` в обох мовах; якщо потрібен новий факт — поле в `DmFacts`/`PlayerFacts` і підзапит у `facts.ts`.
- **Підказку в бою** — `BattleScreen`: ДМ бачить `dm.battle-scene` на екрані підготовки, гравець із героєм — `player.battle` у стеку сповіщень лише не у свій хід (не перекриває мапу, коли вона потрібна; глядачам не показується).
- **Підказку** — рядок у `hints.ts`, ключі `onboarding.hints.<id>.title|body` в обох мовах і `<OnboardingHint id="…" />` на екрані. У тестах `OnboardingHint`/`PlayerSheetHint` глобально замокані в `vitest-setup.ts`; власний тест підказки робить `vi.unmock` (і тому живе в `isolated`).
- **Запис «Що нового»** — на початок `WHATS_NEW` (id, дата, audience, href) і ключі `whatsNew.<id>.title|body` в `uk` та `en` — у коміті фічі; запис без ключів ламає тест реєстру.
- **Статтю** — скелет у `help/dm.ts` або `help/player.ts` і ключі `help.<slug>.*` в обох мовах; тест реєстру перевіряє, що кожен `helpSlug` існує.

## Демо-тури (`lib/onboarding/demo-tours.ts`, `components/onboarding/DemoTour*`)

Візуальні тури react-joyride v3 лише для персональної демо-копії (`campaigns.demoOwnerId` = поточний користувач): 7 флоу (дашборд, сценарій, показ, світ, музика, бібліотеки, бій), запуск із панелі «Огляд демо» на дашборді, прапорець `demo-tour:<id>` ставиться лише після показу останнього кроку. `DemoTourCoordinator` живе в layout кампанії й переживає клієнтську навігацію (`PageTransition` без `key={pathname}` — інакше тур гине на першому `router.push`).

- **Модель: персональна копія.** Демо — звичайна кампанія (`kind=campaign`) з `demoOwnerId` (унікальний) і `demoSeenAt`; користувач — справжній DM, окремої ролі `demo`, режиму read-only і приватних копій боїв немає, усі DM-сторінки працюють без спеціальних гілок. Вхід — `GET /demo` (`app/(app)/demo/route.ts`): `ensureDemoCopy` лінивo створює копію (оболонка `createCampaignFromBundle` зі статусом `provisioning`, далі `buildDemoCampaign`; конкурентний перший вхід вирішує унікальність `demoOwnerId`, завислу збірку >2 хв перебудовують) і редіректить у неї. Сервіс — `lib/server/demo/service.ts` (`ensure`/`reset`/`touch`/`cleanupStale`).
- **Скидання:** кнопка в `DemoBanner` → `POST /api/campaigns/[id]/demo/reset` (`lib/api/demo.ts`, `useResetDemo`) закриває відкриті бої й перезапускає той самий сід над тією ж кампанією (id сідових сторінок сценарію/боїв стабільні, id бібліотек (юніти, заклинання тощо) генеруються наново при кожному скиданні, зміни й створені користувачем герої зникають; збірку захоплює умовний `updateMany` за `updatedAt`, паралельний `/demo` чекає, а не будує вдруге). Тур бою більше не просить «Скинути».
- **Очищення:** cron `assistant-cleanup` (щодня) викликає `cleanupStaleDemoCopies` — видаляє копії без активності > 30 днів (`demoSeenAt` оновлює `touchDemoCopy`). Копія ≈ 0.5 MB (≈150 рядків), тож розмір БД варто стежити.
- **Серверні обмеження копії** (`requireNonDemoDM`, `lib/utils/api/access/require-non-demo-dm.ts`, помилка `DEMO_FEATURE_DISABLED`): AI (чат, зображення, пропозиції, налаштування), API-токени, приєднання гравців (`join-campaign`), експорт/публікація шаблонів. Бібліотека мап у копії вимкнена. **Дзвінок** (LiveKit) у копії вимкнено: `callAvailability` віддає `OFF` для `isDemoCopy`, `CallToolTile` не рендериться — кроку туру для дзвінка немає (довідка `/help/campaign-call`). Редактор місцевості світу (`terrain` маршрути) `requireNonDemoDM` не обмежує. Гілок для відвідувача-демо в коді немає: ratchet `ratchets/demo-branches-exempt.json` порожній (`CampaignKind.DEMO` і `isDemoKind` видалено, `kind` — рядок, міграції не було).
- **Ліміти й очікування.** Вхід `/demo` і скидання: 3/хв і 20/добу на користувача (`checkDemoRateLimit`, скоупи `demo-create`/`demo-reset` fail-closed); при ліміті `/demo` редіректить на `/campaigns?notice=demoFailed`. Бандл демо урізаний, тому заклинання й істоти, на які посилаються відібрані, додає `referenceClosure`, а профілі беруться лише для скопійованих рядків, інакше імпорт кидає `bundleForeignContent`. Крок `optional` чекає ціль ≈2.3 с, joyride далі не чекає (`OPTIONAL_TARGET_WAIT_MS`); `slow: true` — 15 с після кліку з серверним запитом (старт бою в турі музики). Якір не-`optional` кроку, якого немає, дає 10 с затемнення без підказки: у DM-дашборді `dashboard.sections` не рендериться, тому крок optional.
- **Крок = `data-tour`-якір** на реальному елементі демо-сіда (копія зі сіда; `pnpm seed:example-demo <userId>` теж будує її для користувача); у списках якір отримує лише перший елемент. Тест `demo-tours.test.ts` перевіряє унікальність id/цілей у турі, парність uk/en і відсутність сиріт у текстах.
- **Наповнення демо-сіда** (`lib/server/demo/seed/` — `buildDemoCampaign`, обгортка `scripts/seed/seed-example-demo.ts`, дані в пакеті `data/templates/demo-5e/`, схема `lib/schemas/content/demo-pack.ts`): усе належне копії перебудовується однією транзакцією (deleteMany → create) — і при створенні, і при скиданні; id детерміновані від id кампанії (`demoIds(campaignId)`), повторний запуск ідемпотентний. Артефакти й набір сіє хук модуля `artifactsets` через реєстр систем (ядро модуль не називає). Пакет `demo-5e` внутрішній (`internal: true` у маніфесті): `MANIFESTS` його не містить, `template build/import/publish` відмовляє; посилання в ньому — токени `demo:<шлях у demoIds>` і `srd:<таблиця>.<назва>`, їх перевіряє `pnpm template validate demo-5e` (адаптер `scripts/templates/demo-5e`), а в id копії перетворює `resolveTokens`. Рядки SRD бере з `include` маніфесту. Кодом лишилася лише побудова рейнджера 20 рівня (`seed/ranger.ts`). Склад: 4 герої без невибраних виборів (Lark — Ranger 20, решта — Fighter/Cleric/Rogue 5; перевірка — `pendingCount` з `choices/pending.ts`), 3 квести (активний, виконаний, прихований), 5 артефактів і набір (модуль `artifactsets` увімкнено в `rules.system.modules` демо), 2 бої (прев'ю картки читає `map.background` лише зі шляху `/battle-maps/*.jpg|png|webp` або Supabase Storage, див. `isPreviewSafeBackground`; у бої «Briar Warden» — зона пожежі `hazard`, `difficult`-клітини й погода `embers`), світ (4 зони, шар «Hidden paths», сесія зі слідом, позиції героїв, публічні нотатки), 5 сторінок сценарію зі згадками (`mention`: unit/artifact/character/spell/marker/acquaintance — граф сценарію будується з контенту), 2 колоди показу, 5 музичних треків. Саундборд — рівня акаунта (`sound_library_items`), тому в демо не сіється.
- **Дашборд копії:** звичайний DM-дашборд кампанії (без `isDemo`-гілок) плюс панель турів і `DemoBanner` у шапці. Тур дашборда: `header → summary → notice → party → quests → dm-prep → world-map → tours → sections → group-libraries`. Користувач може змінювати копію, тому крок, чий `data-tour`-якір зник, **пропускається** (тур не ламається); тур починається з кроку `demo.reset` про кнопку скидання; кроки сформульовано як «спробуй сам».
- **Поля кроку:** `route` (лише перший крок туру; решта лишаються на поточній сторінці), `routeFromTarget` (перехід за `href` якоря-посилання, напр. `scenario.open`), `clickFromTarget` (клік по якорю перед очікуванням цілі: відкрити маркер, «До бою!», шухляду DM; відсутній якір — no-op), `clickUntilTarget` (повторює клік до появи цілі, напр. «Наступний хід» до ходу юніта DM), `placement`, `anchor` (ціль з іншого туру, напр. `music.dock` у бою).
- **Клік** шле `pointerdown`/`pointerup` + `click` (маркери карти слухають pointerup); `setPointerCapture` у `WorldPins` обгорнуто try/catch.
- **Висота цілі** > `innerHeight − 220` → крок центрується без спотлайту, тому ціль — конкретна панель, не сторінка; перевіряти на ноутбучному вʼюпорті.
- **Скрол:** координатор сам підкручує ціль у центр (`scrollIntoView` зі `scroll-margin-top` на висоту липкої шапки, працює у вкладених overflow-контейнерах) і чекає, поки анімована ціль (шухляда DM) зупиниться; joyride отримує `scrollOffset: 120`, інакше ціль ховається під шапкою.
- **Бій:** тур запускає бій у копії й гортає ходи; користувач має повні DM-контроли, бої не є окремими приватними копіями. Тур показу веде в редактор колоди (`show.editor/add`; маршруту `/dm/show/[deckId]/preview` більше немає), тур світу стартує на `/dm/world` (`world.map/crumbs/marker/bubble/notes/places/travel/zoom/paint`; останній крок `paint` — `optional`, `clickFromTarget: world.settings` відкриває панель налаштувань карти (кнопка в тулбарі), якір на рядку «Намалювати/Згенерувати», лише інформаційний: у демо-карті є зображення, тож «Намалювати» просить підтвердити заміну, і тур редактор не відкриває та не зберігає), музика — на редагованій сторінці музики.
