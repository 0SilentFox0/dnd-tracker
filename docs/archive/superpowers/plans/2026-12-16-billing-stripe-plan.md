# Subscriptions via Stripe: Free / Hero / Legend

## Context
There's no billing in the product: `settings/subscription` is a "Coming soon" placeholder, and the 1-campaign limit is hard-coded (`lib/server/campaigns/campaign-limit.ts`, `MAX_OWNED_CAMPAIGNS = 1`). We need subscriptions through Stripe (the seller is in Poland, so Stripe is available), split features across plans, and enforce the limits on the server.

Decisions made with the owner:
- **Only the DM pays.** A campaign's limits and features come from its DM's plan (`campaign.dmUserId`); players are always free.
- **3 plans:** Free / Hero / Legend, monthly or yearly.
- **Free:** 1 campaign, **7 players + DM**, standard dice only.

## Pricing and plan contents (single source of truth: `lib/constants/plans.ts`)

| | Free | Hero | Legend |
|---|---|---|---|
| Price | 0 | €5.99/mo · €59/yr (USD equal) | €11.99/mo · €119/yr |
| Campaigns (DM) | 1 | 5 | 25 (soft limit) |
| Players per campaign (excl. DM) | 7 | 10 | 15 |
| Custom dice (image/material) | — | ✓ | ✓ |
| AI assistant (own key) | — | ✓ | ✓ |
| AI images, MCP API tokens, template publishing | — | — | ✓ |
| World maps / battle-map uploads / music tracks / decks / sounds | 3 / 10 / 20 / 5 / 30 | current caps | current caps |

Numbers are tunable in a single file; current caps = existing constants in `lib/constants/{world,map-limits,music,show,soundboard}.ts` (they become the "max" plan values).
Trial: 14 days of Hero via Checkout `trial_period_days` (one per user).

**Taxes.** In the EU, B2C prices are shown VAT-inclusive. Option A (default): Stripe Tax + `automatic_tax` in Checkout, prices `tax_behavior: inclusive`. Stripe calculates VAT per buyer's country, and the accountant files OSS from its reports. Cost: ~0.5% per transaction on top of Stripe's ~1.5% + €0.25 and Billing at 0.7% (check current rates in the Dashboard). Option B: the env flag `STRIPE_AUTOMATIC_TAX=false` turns it off and the accountant handles it manually. The price stays the same in both cases. For comparison, Paddle/Lemon (MoR) costs ~5% + $0.50, about 13% on €5.99.

## Architecture (by project layers)

**DB (expand-only, + `ENABLE ROW LEVEL SECURITY`)** — `prisma/schema/core.prisma`, migration `add_billing`:
- `billing_customers` (`userId` PK/FK → users, `stripeCustomerId` unique, `trialUsed bool`).
- `subscriptions` (`id` = Stripe sub id, `userId`, `plan` `hero|legend`, `interval`, `status`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `updatedAt`); index on `userId`.
- `stripe_events` (`id` = event id PK, `type`, `processedAt`) for webhook idempotency.

**Constants/pure logic**
- `lib/constants/plans.ts` — `PLAN_IDS`, `PLAN_LIMITS`, `PLAN_FEATURES`, Stripe price `lookup_key`s (`hero_monthly`, …). No price IDs in env.
- `lib/utils/billing/plan.ts` — `resolvePlan(subs, now)`: `active|trialing|past_due` → plan, else `free`; `limitsOf(plan)`, `hasFeature(plan, f)`. Tests in `__tests__/`.

**Server** — `lib/server/billing/`:
- `stripe.ts` — `Stripe` client singleton (`STRIPE_SECRET_KEY`), 503 if unset (like `app/api/ops/collect`).
- `entitlements.ts` — `getUserPlan(userId)` (admins via `isAdmin` → legend), `assertLimit(userId, key, currentCount)` / `assertFeature(userId, f)` → `ContentError('errors.planLimit'|'errors.planFeature', 403, {plan, limit})`.
- `checkout.ts` (find/create customer, Checkout Session `mode: subscription`, `client_reference_id`, `automatic_tax`, trial if `!trialUsed`), `portal.ts` (Customer Portal session), `sync.ts` (`syncSubscription(stripeSub)` → upsert), `webhook.ts` (event dispatch).
- Webhook events: `checkout.session.completed`, `customer.subscription.created|updated|deleted`, `invoice.payment_failed` (notification via the existing notifications bell).

**Routes** (thin, `parseBody` + `requireAuth`):
- `app/api/billing/checkout/route.ts` POST `{plan, interval}` → `{url}`
- `app/api/billing/portal/route.ts` POST → `{url}`
- `app/api/billing/me/route.ts` GET → `{plan, status, periodEnd, cancelAtPeriodEnd, limits, usage}`
- `app/api/billing/webhook/route.ts` POST — `await req.text()` + `stripe.webhooks.constructEvent(STRIPE_WEBHOOK_SECRET)`; exempt from the auth/same-origin checks in `proxy.ts`.

**Client:** `lib/api/billing.ts` → `lib/hooks/billing/{keys,useBilling,useCheckout,useBillingPortal,index}.ts` → `types/billing.ts`.

**UI**
- `app/(app)/settings/subscription/` — replace the placeholder: current plan + status, 3 plan cards, monthly/yearly toggle, "Upgrade" (→ Checkout) / "Manage" (→ Portal) buttons; return from Checkout `?checkout=success` → invalidate `billingKeys`. Reuse `AccountShell`/`HudFormPage`, `components/ui`; restrained style (gold only for the current plan).
- Upsell: on `errorKey` `errors.planLimit|planFeature`, show a toast/inline with a link to `/settings/subscription` (shared helper in `components/common`).
- `settings/dice` — custom dice controls locked with a "Hero" badge.

**Enforcement (server, the real points)**
- Campaigns: `lib/server/campaigns/campaign-limit.ts` — `MAX_OWNED_CAMPAIGNS` → `limitsOf(plan).campaigns`; also check `campaigns/import` and `content-copy` (bypass paths).
- Players: `lib/server/campaigns/join-campaign.ts` after `checkJoinable()` — count `role=player` against the DM's plan; also `app/api/campaigns/[id]/members` if it adds members.
- Dice: `lib/server/users/dice-style.ts` `saveUserDiceStyle` + `account/dice-style/image/*` → `assertFeature('customDice')`; when rendering (`campaigns/[id]/dice-styles`) custom styles of users without the feature fall back to standard.
- Uploads: the places that check the current caps (world maps, map backgrounds, music, decks, sounds) read `limitsOf(dmPlan)` instead of the constant.
- AI/MCP tokens/images/template publishing: `assertFeature` in the corresponding routes (next to `requireNonDemoDM`).
- **Downgrade:** never delete data. Over the limit, creating new items/joining is blocked; existing campaigns stay but extra ones are read-only for the DM (only if it's simple to do; otherwise just block creation, v1).

**Stripe setup (idempotent)** — `scripts/billing/setup-stripe.ts` (tsx): creates products Hero/Legend and prices (EUR + `currency_options` USD, inclusive tax) by `lookup_key`, configures the Customer Portal (cancel, change plan, invoices). Run against the sandbox.

**Env** (`.env.example` + Vercel preview/prod): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (for the future; Checkout is hosted, so v1 doesn't need it), `STRIPE_AUTOMATIC_TAX`. Keys go only in `.env.local` / Vercel, never in git. The owner rotates the sk_test key after setup (it ended up in the chat).

**i18n/onboarding/docs:** `messages/{uk,en}/billing.json`, `errors.planLimit|planFeature`, `whatsNew.billing`; `docs/architecture/billing.md` + `README.md` index, `docs/STATUS.md`.

## Execution order (subagent-driven, Sonnet implementers, one final Opus review)
1. DB + `plans.ts` + `resolvePlan` + entitlements + tests.
2. Stripe: client, setup script, checkout/portal/me/webhook + webhook tests (`stripe.webhooks.generateTestHeaderString`).
3. Enforcement: campaigns, players, dice, uploads, AI/MCP/templates + tests.
4. UI: subscription page, upsell, dice lock, i18n, whats-new, docs.
Branch `feat/billing-stripe`, `pnpm add stripe`.

## Verification
- `pnpm test:related` per step; full `pnpm test:run` + `pnpm cycles` + `tsc` once at the end; lint per folder.
- Locally: `stripe listen --forward-to localhost:3000/api/billing/webhook`, `next start`; scenarios: Free → 2nd campaign blocked → Checkout Hero (card 4242…) → webhook → plan Hero, a 2nd campaign is created; 8th player joins; custom dice saves; Portal → cancel at period end → status shows; `stripe trigger customer.subscription.deleted` → back to Free, data in place; card 4000 0000 0000 0341 → past_due/payment_failed.
- Dynamic stage: push the branch for a preview **only after the owner's "yes"**; register a webhook endpoint in the sandbox for the preview URL, add env vars in Vercel Preview, run the same scenario in the browser (via subagent) on real backend.
