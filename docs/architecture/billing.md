# Підписки (Stripe): Free / Hero / Legend

План: `docs/superpowers/plans/2026-12-16-billing-stripe-plan.md`. **Платить лише ДМ**: ліміти й функції кампанії беруться з тарифу її ДМ (`campaign.dmUserId`), гравці завжди безкоштовні.

## Тарифи й ліміти (єдине джерело — `lib/constants/platform/plans.ts`)

| | Free | Hero | Legend |
|---|---|---|---|
| Ціна (з ПДВ) | 0 | EUR/USD 15/міс · 149/рік; PLN 59,99/міс · 599/рік | EUR/USD 25/міс · 249/рік; PLN 99,99/міс · 999/рік |
| Кампанії (ДМ) | 1 | 5 | 25 |
| Гравці в кампанії (без ДМ) | 7 | 10 | 15 |
| Світові мапи / бойові мапи / треки / колоди / звуки | 3 / 10 / 20 / 5 / 30 | поточні стелі | поточні стелі |
| Власні кубики, AI-асистент | — | так | так |
| AI-зображення, MCP-токени, публікація шаблонів | — | — | так |

- Ціни: `PLAN_PRICES` у мінорних одиницях, EUR — базова валюта, USD і PLN — `currency_options` у Stripe. Клієнт валюту не передає: Checkout сам локалізує списання за країною покупця через `currency_options` (валюту задаємо лише для клієнта, у якого вона вже зафіксована); сторінка показує EUR/USD/PLN за часовою зоною (`currencyForTimeZone`).
- Пробний період: 14 днів Hero (`TRIAL_DAYS`), один раз на користувача (`billing_customers.trialUsed`) і на email: при видаленні акаунта `account_deletions.trialUsed` + `emailHash` лишаються «надгробком», і `trial-guard.ts` не дає пробний період повторно після реєстрації з тим самим email (потрібен `ADMIN_HASH_SECRET`); Legend ніколи не безкоштовний.
- «Стелі» Hero/Legend — наявні константи (`MAX_WORLD_MAPS`, `MAP_LIMITS`, `MAX_TRACKS_PER_CAMPAIGN`, …); їх не показуємо з цих файлів напряму, а через `limitsOf(plan)`.
- Адміни (`isAdmin`) мають Legend (у режимі `on`); решті адмін може подарувати тариф (див. «Подарований тариф»).

## Режими (`BILLING_MODE`)

Серверна змінна `off | admins | on`, порожня = `off`, задана, але невалідна = `off` + один гучний `logger.error` (`lib/server/billing/mode.ts`; чиста логіка — `resolveAccess` у `lib/utils/billing/plan.ts`, повертає `PlanAccess {plan, source, limits, features, billing}`; `getUserPlan`/`getCampaignPlan` віддають його, а `assertLimit`/`assertFeature`/`limitsOf`/`hasFeature` приймають і `PlanId`, і `PlanAccess`).

- `off`: поведінка як до білінгу для всіх: усі функції відкриті, стелі завантажень = старі константи (`OPEN_LIMITS`), гравців без ліміту (`UNLIMITED`), власних кампаній 1 (помилка `errors.campaignLimit`, без upsell), адмін без ліміту кампаній. Подарунки й живі підписки піднімають кожен ліміт до `max(відкритий, тарифний)`. Checkout і portal дають 404 `errors.billingDisabled`, вебхук працює. Сторінка підписки: без цін, лише «скоро» й поточний доступ.
- `admins`: адміни мають повний реальний білінг без Legend-обходу (Free → Checkout → Hero); решта як `off`.
- `on`: усі на реальних тарифах, адміни = Legend.
- `GET /api/billing/me` віддає `mode` (`off|on`, як бачить цей користувач) і `features`.

**Розгортання на prod:** задеплоїти з `BILLING_MODE=off`; далі `admins` із тестовими ключами `sk_test` для перевірки на prod; потім бойові ключі + `on`.

## Модель даних (міграція `add_billing`, expand-only, RLS увімкнено)

- `billing_customers` — `userId` PK, `stripeCustomerId` unique, `trialUsed`.
- `subscriptions` — `id` = id підписки Stripe, `userId`, `plan` (`hero|legend`), `interval`, `status`, `currentPeriodStart` (nullable, пишеться синком), `currentPeriodEnd`, `cancelAtPeriodEnd`.
- `stripe_events` — `id` = id події, `type`, `processedAt` (час отримання/захоплення), `completedAt` (nullable, ставиться після успішної обробки): ідемпотентність вебхука.
- Міграція `billing_audit_hardening` (expand-only): `subscriptions.currentPeriodStart`, `stripe_events.completedAt` (бекфіл = `processedAt`), `account_deletions.trialUsed`, `account_deletions.userId` (nullable, індекс; id акаунта для надгробка), `subscriptions.lastResyncAt` (nullable, черга cron).

План користувача = `resolvePlan(subs, now)` (`lib/utils/billing/plan.ts`): `active|trialing` дають тариф до `currentPeriodEnd + ACTIVE_RENEWAL_GRACE_DAYS` (2 дні, запізнілий вебхук поновлення); `past_due` — лише до `currentPeriodStart + PAST_DUE_GRACE_DAYS` (7 днів; `currentPeriodEnd` уже зсунутий на невдале поновлення, тому рахуємо від початку періоду; якщо початку немає — `currentPeriodEnd` мінус інтервал, 31/365 днів). Решта статусів → Free. У Stripe Dashboard (Billing → Subscriptions and emails → retries) дію після невдалих повторів треба поставити «cancel the subscription», інакше `unpaid`/`past_due` без вебхука не закриються самі.

## Подарований тариф (admin grants)

Адмін платформи може безкоштовно дати користувачу Hero/Legend (опційно до дати) і відкликати. Stripe не задіяний.

- Таблиця `plan_grants` (міграція `plan_grants`, RLS увімкнено): `userId` PK → users (cascade), `plan` (`hero|legend`), `expiresAt` (null = без терміну), `grantedBy`, `note` (≤200). Один подарунок на користувача.
- `effectivePlan(subs, grant, now)` (`lib/utils/billing/plan.ts`): вищий із тарифу підписки й непрострочного подарунка (`expiresAt > now`, межа виключна); при рівності перемагає підписка. Повертає `source`: `subscription | grant | free | admin`.
- `getUserPlanInfo`/`getUserPlan`/`getCampaignPlan`/`getUserPlans` (`entitlements.ts`) читають подарунок тим самим запитом, що й підписки (без N+1).
- `GET /api/billing/me` додатково віддає `source` і `grant: {plan, expiresAt} | null`. Сторінка підписки показує «<план> — надано адміністратором (до <дата>)», не пропонує checkout для планів ≤ подарованого, а «Керувати підпискою» лишається, якщо є жива підписка Stripe (щоб її скасувати).
- Checkout (`409` при живій підписці) подарунок не враховує: перевіряє лише власні підписки.

## Потоки

- **Checkout:** `POST /api/billing/checkout {plan, interval}` → `createCheckoutSession` (клієнт Stripe створюється ліниво, 503 без ключа; `409`, якщо вже є підписка) → `{ url }`, клієнт робить `location.assign`. Повернення — `/settings/subscription?checkout=success|cancel`; `useCheckoutReturn` інвалідує `billingKeys` (і ще раз через 4 с, бо вебхук може запізнитись).
- **Portal:** `POST /api/billing/portal` → `{ url }`; зміна/скасування тарифу, рахунки. Якщо підписка вже є, картки тарифів ведуть у портал, а не в Checkout.
- **Стан:** `GET /api/billing/me` (`getBillingState`) → `{ plan, status, interval, currentPeriodEnd, cancelAtPeriodEnd, trialUsed, limits, usage }`; сторінка підписки засіває кеш через `PrefetchedQuery`.
- **Вебхук:** `POST /api/billing/webhook`, підпис перевіряє `stripe.webhooks.constructEvent` по сирому тілу; шлях виключено з same-origin перевірки в `lib/supabase/middleware.ts`. Події: `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.payment_failed` (лише лог), `charge.dispute.created` і `charge.refunded` (сповіщення адміну, див. «Повернення коштів і спори»). Ідемпотентність: подія вставляється в `stripe_events` як «в обробці», після успіху ставиться `completedAt`. Дубль завершеної події → 200 `duplicate`; дубль свіжої незавершеної (< 5 хв) → 500, щоб Stripe повторив пізніше; незавершена старша за 5 хв перехоплюється (compare-and-set по `processedAt`) і обробляється заново. При помилці рядок видаляється (помилка видалення не маскує оригінальну). **Вебхук завжди перечитує підписку зі Stripe** (`syncSubscriptionById`: транзакція + `pg_advisory_xact_lock(hashtext('billing-sub:<id>'))`, один `retrieve` з `expand=items.data.price.product` всередині блокування, тож найсвіжіший стан перемагає при паралельних подіях). **Усередині транзакції лише читання/запис БД**: усі побічні дії Stripe (завершення Legend-тріалу, скасування дублів і повернення коштів, скасування сирітської підписки) `planSync` повертає списком, і `runSideEffects` виконує їх після коміту (при відкоті не виконується нічого; пул має `connection_limit=5`, тримати з'єднання на мережевих викликах не можна). Пошук дублів робиться після коміту, тому дві паралельні підписки одного користувача бачать одна одну. Повернення коштів: `idempotencyKey: refund-<subId>`, одна повторна спроба, далі `logger.error`. Рядок `billing_customers` оновлюється лише коли значення змінилися (без зайвого row-lock).
- **Підписка, якої немає в Stripe** (`retrieve` → 404): якщо є payload події (`customer.subscription.*`) — синкається з нього (так `deleted` скасовує), без payload (cron, `checkout.session.completed`) — лише `logger.warn` і пропуск, нічого не скасовуємо. 404 з текстом «a similar object exists in live/test mode» (`isStripeModeMismatch`) — це невідповідність ключа, а не відсутній об'єкт: `isStripeNotFound` повертає `false`, пишеться `logger.error`, помилка пробрасується; ніхто не перестворюється й не скасовується. `recreateCustomer` відмовляє (`503`, `logger.error`), якщо в БД є жива (active/trialing/past_due) підписка користувача: неправильний ключ не повинен «обнулити» платних клієнтів. **Один акаунт Stripe на одну базу даних** (інший акаунт/режим = окрема БД або `purge-sandbox-billing`).
- **Визначення тарифу:** `product.metadata.planId` + `price.recurring.interval` (`setup-stripe.ts` ставить `planId` на продукти, зокрема тегує старі за назвою); `lookup_key` — лише запасний варіант (`transfer_lookup_key` забирає ключ у старої ціни). Невідома ціна кидає `UnknownPriceError` (подія повторюється) лише поки подія молодша за годину (`now - event.created`); пізніше `logger.error` і 2xx, щоб Stripe не вимкнув endpoint; cron просто логує й пропускає. Користувача перевіряємо до розв'язання тарифу.
- **Підписка невідомого/видаленого користувача** (є claim у metadata чи прив'язці клієнта, а акаунта немає) скасовується в Stripe лише коли є надгробок `account_deletions` для цього користувача (за `userId`, а для старих рядків без `userId` — за `emailHash` email клієнта Stripe); metadata редагована клієнтом, тож без надгробка лише `logger.warn`. Дубль платної підписки скасовується, а її останній сплачений рахунок повертається (best-effort).
- **Звірка:** cron `/api/cron/billing-resync` (`CRON_SECRET`, щодня 03:30 у `vercel.json`) перечитує до 50 живих підписок із простроченим періодом, без `currentPeriodStart` або без змін > 7 днів (`resync.ts`). Черга: `lastResyncAt` за зростанням, `NULL` першими (у т.ч. рядки без `currentPeriodStart`); `lastResyncAt` ставиться після кожної спроби, успішної чи ні, тому «отруєний» рядок не заморожує решту. Зниклу в Stripe підписку cron не скасовує.
- **Застарілий клієнт Stripe** (id з sandbox після переходу на бойові ключі або видалений у Dashboard): checkout перевіряє клієнта (`retrieve`), а portal ловить 404; обидва створюють нового клієнта, оновлюють `billing_customers` і продовжують (`customer.ts`).
- **Return URL** (success/cancel/portal) будуються з `NEXT_PUBLIC_SITE_URL` (`origin.ts`), а не з Host запиту; без змінної — origin запиту (dev).
- **Видалення акаунта:** спершу перевірка блокуючих шаблонів, лише потім скасування підписок; після коміту транзакції best-effort закривається відкрита checkout-сесія й видаляється клієнт Stripe (`customers.del`).

## Повернення коштів і спори

`charge.dispute.created` і `charge.refunded` **не змінюють тариф**: `payment-alerts.ts` надсилає адміну повідомлення через ops-канал (`sendAlert`: Telegram і/або email, env в [ops.md](ops.md)) із сумою, id і посиланням на платіж у Stripe. Одна подія = одне повідомлення (`stripe_events`). Якщо жоден канал не доставив, вебхук відповідає 500 і Stripe повторює, поки подія молодша за годину (`event-age.ts`); далі, або коли каналів не налаштовано, лишається `logger.error` і 2xx. Автоматичне повернення за дубль підписки (`sync.ts`) теж дає `charge.refunded`: тоді робити нічого не треба.

**Ці два типи подій треба ввімкнути для endpoint у Stripe** (Dashboard → Developers → Webhooks → endpoint → події); без цього Stripe їх не надсилає й повідомлень не буде.

Ручна процедура, повернення коштів:

1. Повернути кошти в Stripe Dashboard (платіж → Refund). Повернення може зробити й сам Stripe: з Managed Payments він приймає запити покупців через Link протягом 60 днів.
2. Повернення **не скасовує підписку**: тариф діє далі, і наступний період буде списано. Якщо доступ має закінчитись, скасувати підписку там само (Subscription → Cancel → immediately); `customer.subscription.deleted` поверне користувача на Free, дані лишаються.
3. Часткове повернення чи компенсація зі збереженням доступу: підписку не чіпати.

Ручна процедура, спір:

1. З Managed Payments (`STRIPE_MANAGED_PAYMENTS=true`, за замовчуванням) спір веде Stripe і сам подає докази; відповідати не обов'язково. Без Managed Payments подати докази в Dashboard → Disputes до вказаного там терміну.
2. Підписка під час спору активна. Скасувати її (immediately), якщо `reason` — `fraudulent` або `subscription_canceled`, інакше наступне списання дасть новий спір. Коштів за спірний платіж не повертати: їх уже утримано.
3. Після виграшу нічого відновлювати не треба, якщо підписку не скасовували; якщо скасували, користувач оформлює нову або адмін дає подарований тариф.

## Де застосовуються ліміти (сервер)

Лише через `lib/server/billing/entitlements.ts` (`getUserPlan`, `getCampaignPlan`, `assertLimit`, `assertFeature` → `ContentError` `errors.planLimit|planFeature`, 403):

- кампанії: `campaigns/campaign-limit.ts` (також імпорт і копіювання контенту); ліміт перевіряється повторно в транзакції створення під `pg_advisory_xact_lock` на користувача (`assertCampaignQuotaLocked`, `enforceCampaignLimit`); світові мапи так само під локом кампанії; гравці: `campaigns/join-campaign.ts`;
- кубики: `users/dice-style.ts` (`isStandardDiceStyle` — стиль стандартний, лише якщо збігається з пресетом точно; у кампанії власні стилі користувачів без функції показуються стандартними);
- завантаження: світові мапи (`assertWorldMapRoom`, `world/map-room.ts`: ДМ і асистент), бойові мапи (`battle-maps/library-service/create.ts`), музика (`audio/track-store.ts`, ресурс `tracks`), колоди (`assertDeckRoom`, `show/deck-room.ts`: ДМ і пропозиції асистента), звуки (`soundboard/library-store.ts`), копіювання контенту (`content/copy/*`);
- функції: AI і API-токени (таблиця нижче), публікація шаблонів (`templates/publish-service.ts`, `action-service/template.ts`).

- дзвінок: `callVoice` (усі плани, з 2026-12-20 і Free) і `callVideo` (Legend) за планом **DM** кампанії: токен-маршрут `call/token` (`assertFeature(callVoice)`, `video` у токені від `callVideo`, `canPublishSources` без камери на Hero) і `callAvailability` для UI ([call.md](call.md)).

### Роут → функція плану → ліміт запитів

План — завжди **ДМ кампанії**. Усі scope-и таблиці fail-closed без Redis ([platform.md](platform.md)). Рядки AI і MCP стереже `lib/__tests__/ai-route-guards.test.ts`: він сам знаходить роути, чий граф імпортів доходить до виклику моделі, тож новий без рядка, функції плану чи ліміту падає.

| Роут (`/api/campaigns/[id]/…`) | Функція | Scope | Ліміт |
|---|---|---|---|
| `POST ai/threads/[threadId]/chat` | `aiAssistant` | `assistant-chat` | 20 / 60 с |
| `POST scenario/[pageId]/summary` | `aiAssistant` | `scenario-summary` | 10 / 10 хв |
| `POST sessions/[sessionId]/retell` | `aiAssistant` | `session-retell` | 10 / 10 хв |
| `POST content-import/[kind]/ai-map` | `aiAssistant` | `content-import-ai-map` | 10 / 10 хв |
| `POST characters/draft/backstory` | `aiAssistant` | `draft-backstory` | 10 / 10 хв |
| `POST characters/draft/avatar` | `aiAssistant` + `aiImages` | `draft-avatar` | 10 / 10 хв |
| `POST decks/generate-image` | `aiAssistant` + `aiImages` | `ai-slide-image` | 20 / 10 хв |
| `POST assistant/intents/[intentId]/confirm` | `aiImages`, лише дія `show.generate` | `assistant-confirm` | 20 / 60 с |
| `POST /api/mcp` і кожен REST-запит з API-токеном | `mcpTokens` | `mcp` (токен) + `mcp-campaign` (кампанія) | 120 / 60 с + 600 / 60 с |

Пониження тарифу нічого не видаляє: понад ліміт блокується лише створення нового.

## Клієнт

`lib/api/billing.ts` → `lib/hooks/billing/` (`useBilling`, `useCheckout`, `useBillingPortal`, `useCheckoutReturn`, `usePlanFeature`) → `app/(app)/settings/subscription` + `components/billing/` (`PlanCard`, `CurrentPlanPanel`, `PlanPerkList`, `FeatureLock`). Картки показують лише ключові відмінності (`planHighlights`: кампанії, гравці + фічі, яких немає в попередньому тарифі), нижче — таблиця порівняння `PlanCompareTable` (`COMPARE_SECTIONS`/`compareValue`); усі значення беруться з `PLAN_LIMITS`/`PLAN_FEATURES`. Секція «Сховище» — це ліміти власних завантажень користувача, а не контент від сервісу; текст — `billing.json`.

**Upsell:** `request()` викликає глобальний `handleApiError`; для 403 з `errorKey` `errors.planLimit|planFeature` він шле подію `plan-upsell`, а `PlanUpsellListener` (`components/billing`, змонтований у `root-document`) показує діалог із перекладеним повідомленням і кнопкою «Переглянути тарифи» → `/settings/subscription`. Окремо на місцях нічого підключати не треба. Налаштування кубиків блокує власні контроли через `FeatureLock`, музика показує ліміт тарифу.

## Env

`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (резерв; hosted Checkout не потребує), `STRIPE_MANAGED_PAYMENTS` (за замовчуванням `true`: Stripe — merchant of record і сам рахує податки, у Checkout йде `managed_payments.enabled=true`, а `automatic_tax`/`customer_update` не надсилаються, бо Stripe їх забороняє; `false` — `managed_payments.enabled=false`), `STRIPE_AUTOMATIC_TAX` (діє лише при `STRIPE_MANAGED_PAYMENTS=false`: `true` вмикає Stripe Tax у Checkout; ціни інклюзивні). Параметри Checkout збирає `checkout-params.ts`. Для Managed Payments потрібні API ≥ 2025-03-31 і tax code продуктів (`setup-stripe.ts` ставить `txcd_10103000`, SaaS personal use; без нього Checkout дає «product tax code is missing»); портал (`setup-stripe.ts`) обмежень MP у документації не має, `STRIPE_PORTAL_CONFIGURATION` (**обов'язково для зміни тарифу в порталі**: без конфігурації зі `subscription_update` портал дає лише скасування; `portal.ts` один раз логує попередження, якщо змінної немає). Ключі лише в `.env.local`/Vercel, не в git.

## Налаштування Stripe

Ідемпотентний скрипт створює продукти, ціни за `lookup_key` (`hero_monthly`, `hero_yearly`, `legend_monthly`, `legend_yearly`; EUR + `currency_options`) і конфігурацію Customer Portal:

```bash
pnpm exec tsx --env-file=.env.local --tsconfig tsconfig.scripts.json scripts/billing/setup-stripe.ts
```

Друкує режим ключа (TEST/LIVE), id конфігурації порталу для `STRIPE_PORTAL_CONFIGURATION`. Спершу — sandbox. Портал налаштований із `proration_behavior: 'always_invoice'` (апгрейд виставляється одразу).

Нові ціни дістають `metadata: { planId, interval }`; наявним збіжним цінам скрипт дописує її (`prices.update`). `resolveTier` (`sync.ts`) шукає тариф за `product.metadata.planId` + `recurring.interval`, далі за `price.metadata`, далі за `lookup_key`; інакше `UnknownPriceError`. Будь-яка зміна цін іде лише через `setup-stripe.ts` (спершу sandbox, потім live).

## Локальна перевірка (Stripe CLI)

```bash
stripe listen --forward-to localhost:3000/api/billing/webhook   # друкує whsec_..., кладемо в STRIPE_WEBHOOK_SECRET
pnpm build && pnpm start
```

Сценарії: друга кампанія на Free блокується (діалог upsell) → Checkout Hero (картка 4242…) → вебхук → тариф Hero → друга кампанія створюється; Portal → скасування наприкінці періоду → «Скасовується <дата>»; `stripe trigger customer.subscription.deleted` → знову Free, дані на місці; картка `4000 0000 0000 0341` → `past_due`.

## Чекліст запуску оплати

1. Прогнати `scripts/billing/setup-stripe.ts` з бойовими ключами (продукти, ціни, податковий код, портал).
2. На Vercel: бойові `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (endpoint `/api/billing/webhook` у Dashboard з подіями `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.payment_failed`, `charge.dispute.created`, `charge.refunded`), `STRIPE_PORTAL_CONFIGURATION`, `STRIPE_MANAGED_PAYMENTS`.
3. Dashboard → Subscriptions → retries: «cancel subscription after all retries fail».
4. Повернути новину в «Що нового» і статтю довідки `plans`: вони прибрані, поки оплата вимкнена; узяти з коміту `82504e5a7` (`lib/onboarding/whats-new.ts`, `lib/onboarding/help/player.ts`, ключі в `messages/*/{whatsNew,help}.json`).
5. Одноразово при переході test → live: `scripts/billing/purge-sandbox-billing.ts` (за замовчуванням dry-run, `--yes` застосовує, для prod ще `--allow-remote`) видаляє `subscriptions`, `stripe_events`, `billing_customers`; запускати до `BILLING_MODE=admins` з бойовими ключами. Також виставити `NEXT_PUBLIC_SITE_URL` і `ADMIN_HASH_SECRET` (без нього `trial-guard.ts` один раз пише `logger.warn`, а пробний період повторно видається після видалення акаунта; те саме надгробок за email не знайде старих видалень).
6. Перевірити, що cron `billing-resync` зареєстрований, а `CRON_SECRET` заданий.
7. `BILLING_MODE=admins` → перевірка на проді → `BILLING_MODE=on`.
