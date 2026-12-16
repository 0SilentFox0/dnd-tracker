import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    type BillingInterval,
    type PaidPlanId,
    priceLookupKey,
    TRIAL_DAYS,
    TRIAL_PLAN,
} from '@/lib/constants/plans';
import { prisma } from '@/lib/db';
import {
    BillingNotConfiguredError,
    getStripe,
} from '@/lib/server/billing/stripe';
import { ContentError } from '@/lib/utils/api/content-error';
import { resolvePlan } from '@/lib/utils/billing/plan';

export interface CheckoutInput {
    userId: string;
    email: string | null;
    plan: PaidPlanId;
    interval: BillingInterval;
    origin: string;
}

async function ensureCustomer(
    userId: string,
    email: string | null
): Promise<{ stripeCustomerId: string; trialUsed: boolean }> {
    const existing = await prisma.billingCustomer.findUnique({
        where: { userId },
    });

    if (existing) return existing;

    const customer = await getStripe().customers.create({
        ...(email && { email }),
        metadata: { userId },
    });

    return prisma.billingCustomer.create({
        data: { userId, stripeCustomerId: customer.id },
    });
}

export async function createCheckoutSession(
    input: CheckoutInput
): Promise<{ url: string }> {
    const { userId, email, plan, interval, origin } = input;

    const stripe = getStripe();

    const subscriptions = await prisma.subscription.findMany({
        where: { userId },
        select: { plan: true, status: true, currentPeriodEnd: true },
    });

    if (resolvePlan(subscriptions, new Date()) !== 'free')
        throw new ContentError(API_ERRORS.BILLING_ALREADY_SUBSCRIBED, 409);

    const prices = await stripe.prices.list({
        lookup_keys: [priceLookupKey(plan, interval)],
        active: true,
        limit: 1,
    });

    const price = prices.data[0];

    if (!price) throw new BillingNotConfiguredError();

    const { stripeCustomerId, trialUsed } = await ensureCustomer(userId, email);

    const automaticTax = process.env.STRIPE_AUTOMATIC_TAX === 'true';

    const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        customer: stripeCustomerId,
        client_reference_id: userId,
        metadata: { userId },
        line_items: [{ price: price.id, quantity: 1 }],
        subscription_data: {
            metadata: { userId },
            // the trial is a Hero perk: Legend is never free
            ...(!trialUsed &&
                plan === TRIAL_PLAN && { trial_period_days: TRIAL_DAYS }),
        },
        automatic_tax: { enabled: automaticTax },
        // Stripe Tax needs the address on an existing customer
        ...(automaticTax && { customer_update: { address: 'auto' } }),
        success_url: `${origin}/settings/subscription?checkout=success`,
        cancel_url: `${origin}/settings/subscription?checkout=cancel`,
    });

    if (!session.url) throw new BillingNotConfiguredError();

    return { url: session.url };
}
