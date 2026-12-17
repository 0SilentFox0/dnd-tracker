# Підписки (Stripe): Free / Hero / Legend

План: `docs/superpowers/plans/2026-12-16-billing-stripe-plan.md`. **Платить лише ДМ**: ліміти й функції кампанії беруться з тарифу її ДМ (`campaign.dmUserId`), гравці завжди безкоштовні.

## Тарифи й ліміти (єдине джерело — `lib/constants/plans.ts`)

| | Free | Hero | Legend |
|---|---|---|---|
| Ціна (EUR, з ПДВ) | 0 | 11,99/міс · 119/рік | 24,99/міс · 249/рік |
| Кампанії (ДМ) | 1 | 5 | 25 |
| Гравці в кампанії (без ДМ) | 7 | 10 | 15 |
| Світові мапи / бойові мапи / треки / колоди / звуки | 3 / 10 / 20 / 5 / 30 | поточні стелі | поточні стелі |
| Власні кубики, AI-асистент | — | так | так |
| AI-зображення, MCP-токени, публікація шаблонів | — | — | так |

- USD: Hero 11,99 · 119, Legend 24,99 · 249; PLN: Hero 49,99 · 499, Legend 104,99 · 1049.
- Ціни: `PLAN_PRICES` у мінорних одиницях, EUR — базова валюта, USD і PLN — `currency_options` у Stripe. Checkout сам локалізує списання за країною покупця; сторінка показує EUR/USD/PLN за часовою зоною (`currencyForTimeZone`).
- Пробний період: 14 днів Hero (`TRIAL_DAYS`), один раз на користувача (`billing_customers.trialUsed`); Legend ніколи не безкоштовний.
- «Стелі» Hero/Legend — наявні константи (`MAX_WORLD_MAPS`, `MAP_LIMITS`, `MAX_TRACKS_PER_CAMPAIGN`, …); їх не показуємо з цих файлів напряму, а через `limitsOf(plan)`.
- Адміни (`isAdmin`) мають Legend (у режимі `on`); решті адмін може подарувати тариф (див. «Подарований тариф»).

## Режими (`BILLING_MODE`)

Серверна змінна `off | admins | on`, невалідна або порожня = `off` (`lib/server/billing/mode.ts`; чиста логіка — `resolveAccess` у `lib/utils/billing/plan.ts`, повертає `PlanAccess {plan, source, limits, features, billing}`; `getUserPlan`/`getCampaignPlan` віддають його, а `assertLimit`/`assertFeature`/`limitsOf`/`hasFeature` приймають і `PlanId`, і `PlanAccess`).

- `off`: поведінка як до білінгу для всіх: усі функції відкриті, стелі завантажень = старі константи (`OPEN_LIMITS`), гравців без ліміту (`UNLIMITED`), власних кампаній 1 (помилка `errors.campaignLimit`, без upsell), адмін без ліміту кампаній. Подарунки й живі підписки піднімають кожен ліміт до `max(відкритий, тарифний)`. Checkout і portal дають 404 `errors.billingDisabled`, вебхук працює. Сторінка підписки: без цін, лише «скоро» й поточний доступ.
- `admins`: адміни мають повний реальний білінг без Legend-обходу (Free → Checkout → Hero); решта як `off`.
- `on`: усі на реальних тарифах, адміни = Legend.
- `GET /api/billing/me` віддає `mode` (`off|on`, як бачить цей користувач) і `features`.

**Розгортання на prod:** задеплоїти з `BILLING_MODE=off`; далі `admins` із тестовими ключами `sk_test` для перевірки на prod; потім бойові ключі + `on`.

## Модель даних (міграція `add_billing`, expand-only, RLS увімкнено)

- `billing_customers` — `userId` PK, `stripeCustomerId` unique, `trialUsed`.
- `subscriptions` — `id` = id підписки Stripe, `userId`, `plan` (`hero|legend`), `interval`, `status`, `currentPeriodEnd`, `cancelAtPeriodEnd`.
- `stripe_events` — `id` = id події, `type`, `processedAt`: ідемпотентність вебхука.

План користувача = `resolvePlan(subs, now)` (`lib/utils/billing/plan.ts`): `active|trialing|past_due` → тариф, прострочений `currentPeriodEnd` → Free; `past_due` дає тариф лише до `currentPeriodEnd + PAST_DUE_GRACE_DAYS` (7 днів). У Stripe Dashboard (Billing → Subscriptions and emails → retries) дію після невдалих повторів треба поставити «cancel the subscription», інакше `unpaid`/`past_due` без вебхука не закриються самі.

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
- **Вебхук:** `POST /api/billing/webhook`, підпис перевіряє `stripe.webhooks.constructEvent` по сирому тілу; шлях виключено з same-origin перевірки в `lib/supabase/middleware.ts`. Події: `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.payment_failed` (лише лог). Спершу вставка в `stripe_events` (P2002 → дубль, пропуск), при помилці обробки рядок видаляється, щоб ретрай Stripe спрацював. **Вебхук завжди перечитує підписку зі Stripe** (`subscriptions.retrieve`), а не довіряє payload: події приходять не по порядку.

## Де застосовуються ліміти (сервер)

Лише через `lib/server/billing/entitlements.ts` (`getUserPlan`, `getCampaignPlan`, `assertLimit`, `assertFeature` → `ContentError` `errors.planLimit|planFeature`, 403):

- кампанії: `campaigns/campaign-limit.ts` (також імпорт і копіювання контенту); гравці: `campaigns/join-campaign.ts`;
- кубики: `users/dice-style.ts` (`isStandardDiceStyle` — стиль стандартний, лише якщо збігається з пресетом точно; у кампанії власні стилі користувачів без функції показуються стандартними);
- завантаження: світові мапи (`world/map-handlers.ts`, асистент `writers-maps.ts`), бойові мапи (`battle-maps/library-service/create.ts`), музика (`audio/track-store.ts`, ресурс `tracks`), колоди (`show/deck-operations.ts`, `slide-ops.ts`), звуки (`soundboard/library-store.ts`), копіювання контенту (`content/copy/*`);
- функції: AI (`ai-handlers/guard.ts`, `images.ts`), MCP-токени й `/api/mcp`, публікація шаблонів (`templates/publish-service.ts`, `action-service/template.ts`).

- дзвінок: `callVoice` (Hero+) і `callVideo` (Legend) за планом **DM** кампанії: токен-маршрут `call/token` (`assertFeature(callVoice)`, `video` у токені від `callVideo`, `canPublishSources` без камери на Hero) і `callAvailability` для UI ([call.md](call.md)).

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

Друкує id конфігурації порталу для `STRIPE_PORTAL_CONFIGURATION`. Спершу — sandbox.

Нові ціни дістають `metadata: { planId, interval }`; наявним збіжним цінам скрипт дописує її (`prices.update`). Причина: при зміні суми скрипт створює нову ціну з `transfer_lookup_key` і деактивує стару, а стара втрачає `lookup_key`. `resolvePriceTier` (`sync.ts`) шукає тариф за `lookup_key`, далі за `price.metadata`, далі за `product.metadata.planId` + `recurring.interval` (лише якщо product розгорнутий); інакше вебхук логує «unknown price» (з `lookupKey` і `priceId`) і пропускає підписку. Будь-яка зміна цін іде лише через `setup-stripe.ts` (спершу sandbox, потім live).

## Локальна перевірка (Stripe CLI)

```bash
stripe listen --forward-to localhost:3000/api/billing/webhook   # друкує whsec_..., кладемо в STRIPE_WEBHOOK_SECRET
pnpm build && pnpm start
```

Сценарії: друга кампанія на Free блокується (діалог upsell) → Checkout Hero (картка 4242…) → вебхук → тариф Hero → друга кампанія створюється; Portal → скасування наприкінці періоду → «Скасовується <дата>»; `stripe trigger customer.subscription.deleted` → знову Free, дані на місці; картка `4000 0000 0000 0341` → `past_due`.

## Чекліст запуску оплати

1. Прогнати `scripts/billing/setup-stripe.ts` з бойовими ключами (продукти, ціни, податковий код, портал).
2. На Vercel: бойові `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (endpoint `/api/billing/webhook` у Dashboard), `STRIPE_PORTAL_CONFIGURATION`, `STRIPE_MANAGED_PAYMENTS`.
3. Dashboard → Subscriptions → retries: «cancel subscription after all retries fail».
4. Повернути новину в «Що нового» і статтю довідки `plans`: вони прибрані, поки оплата вимкнена; узяти з коміту `82504e5a7` (`lib/onboarding/whats-new.ts`, `lib/onboarding/help/player.ts`, ключі в `messages/*/{whatsNew,help}.json`).
5. `BILLING_MODE=admins` → перевірка на проді → `BILLING_MODE=on`.
