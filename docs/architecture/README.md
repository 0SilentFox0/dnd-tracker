# Architecture notes per subsystem

Details that used to live in `CLAUDE.md`. Read the file of the subsystem you are changing; `CLAUDE.md` keeps only rules, layering and gotchas.

| File | Subsystem |
|---|---|
| [battle.md](battle.md) | Battle page → mutation pipeline, delta, client cache, turn advance, player view |
| [balance.md](balance.md) | Fair battles: enemy scaling, unit power, summons |
| [map-modes.md](map-modes.md) | Map mode registry, maze, look/lights for any battle, Art maps and the open-terrain generator |
| [abilities.md](abilities.md) | Unified ability model (skills, races, artifacts, sets, units) |
| [show.md](show.md) | Slide show «Показ» and the host-agnostic music player |
| [music.md](music.md) | Бібліотека музики: категорії треків, обране, плейлисти кампанії, UI каталогу |
| [content-api.md](content-api.md) | Content API: resource/operation registry, service with access checks, REST factory, tokens, OpenAPI, MCP content tools |
| [characters.md](characters.md) | Підсумок героя (stash, журнал), чернетки гравця, квіз створення, аватари, AI на ключі DM для гравців |
| [ai.md](ai.md) | AI assistant: BYOK keys, tool registry (chat + MCP), proposals, context |
| [world-map.md](world-map.md) | Карта світу: вкладені карти, туман у кожного гравця, подорожі, показ гравцям, прив'язки сценарію |
| [landing-auth.md](landing-auth.md) | Marketing-site proxy rewrite, legal pages, Google + email/password auth flows |
| [onboarding.md](onboarding.md) | First-steps checklists, hints, what's new, /help; progress derived from facts |
| [notifications.md](notifications.md) | Сповіщення «нове»: таблиця, `notify*`, канал `private-notify-*`, тости й піли, retention |
| [acquaintances.md](acquaintances.md) | Знайомства: NPC зі сценарію, видимість за «зіграно», журнал, нотатки, розкриття → сповіщення |
| [rule-systems.md](rule-systems.md) | Рульові системи: база/модуль/пресет (`systems/<id>/`), маніфест і порядок композиції, корені й генератор, слоти (у т. ч. стан учасника `{ key, data, ext }`), таблиця хуків (`RuleSystemDefinition`, `SystemUi`, `SystemServer`, `PackHooks`), ESLint-зона й ratchet, як додати модуль/базу; історія — `docs/archive/architecture/rule-systems-history-2026-11.md` |
| [ui-layers.md](ui-layers.md) | Шари UI `ui → hud → common → домен → systems/<id>/ui → app`, ESLint `ui-layers/zone`, кіт core-UI для систем, правила розміщення, ratchet |
| [quests.md](quests.md) | Журнал кампанії, видимість квестів і цілей, мапа та особисте відстеження |
| [participant-privacy-scope.md](participant-privacy-scope.md) | Оцінка серверної приватності учасників бою (шляхи, поля, рекомендація; без реалізації) |
| [platform.md](platform.md) | Auth session (`getClaims`), self-hosted fonts, Pusher, prefetched first HTML, egress, account color palettes, prodcopy battle-sweep |
| [i18n.md](i18n.md) | Мультимовність uk/en: next-intl, потік мови, лендинг `/` і `/en`, ESLint-храповик, перенесення доменів |
| [soundboard.md](soundboard.md) | Саундборд DM: `campaign_sounds`, вбудований реєстр `/sfx`, подія `soundboard-play` у sync-хуках, ліміти |
| [ops.md](ops.md) | Ops: метрики й таблиці `ops_*`, буфер/flush, колектор `/api/ops/collect`, правила алертів і стани, watchdog, адаптери провайдерів, нотифікатори, env і чекліст власника |
| [admin.md](admin.md) | Адмін-панель `/admin`: таблиці `user_access`/`user_activity_days`/`account_deletions`/`admin_actions` і ретеншн, збір активності в proxy, API, дії бан/видалення та ліміт JWT, фолбек `auth`-схеми, env `ADMIN_HASH_SECRET` |
| [sessions.md](sessions.md) | Ігрові сесії: старт/завершення, підсумок із детермінованих джерел, авто-завершення за простоєм, AI-переказ |
| [call.md](call.md) | Дзвінок кампанії (LiveKit): кімната на сесію, токен і гейти, присутність у простої, поділ бандлу, док-слоти й режими, `M` |
| [billing.md](billing.md) | Підписки Stripe Free/Hero/Legend: ліміти й функції в `lib/constants/platform/plans.ts`, checkout/portal/вебхук, точки застосування на сервері, upsell на клієнті, env і локальна перевірка |
| [terrain.md](terrain.md) | Terrain painter: формат сцени й слоти масок, `terrain_art`, збереження/запікання, механіка бою з масок, контракт монтування редактора |

The folder-by-folder overview (in Ukrainian) is `ARCHITECTURE.md` in the repo root. When a subsystem changes, update its file here in the same branch.
