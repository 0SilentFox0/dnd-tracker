import { Prisma } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    stripe: {
        prices: { list: vi.fn() },
        customers: { create: vi.fn(), retrieve: vi.fn() },
        subscriptions: { list: vi.fn() },
        checkout: { sessions: { create: vi.fn(), expire: vi.fn() } },
    },
    db: {
        subscription: { findMany: vi.fn() },
        billingCustomer: {
            findUnique: vi.fn(),
            findUniqueOrThrow: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
        },
    },
}));

vi.mock('@/lib/db', () => ({ prisma: h.db }));
vi.mock('../stripe', async (importActual) => ({
    ...(await importActual<typeof import('../stripe')>()),
    getStripe: () => h.stripe,
}));

import { createCheckoutSession } from '../checkout';

const input = {
    userId: 'u1',
    email: 'a@b.c',
    plan: 'hero' as const,
    interval: 'month' as const,
    currency: 'pln' as const,
    origin: 'https://x.test',
};

const customer = (over: Record<string, unknown> = {}) => ({
    userId: 'u1',
    stripeCustomerId: 'cus_1',
    trialUsed: false,
    openCheckoutSessionId: null,
    ...over,
});

afterEach(() => {
    vi.unstubAllEnvs();
});

beforeEach(() => {
    vi.stubEnv('BILLING_MODE', 'on');
    vi.resetAllMocks();
    h.db.subscription.findMany.mockResolvedValue([]);
    h.db.billingCustomer.findUnique.mockResolvedValue(customer());
    h.stripe.prices.list.mockResolvedValue({ data: [{ id: 'price_1' }] });
    h.stripe.subscriptions.list.mockResolvedValue({ data: [] });
    h.stripe.customers.retrieve.mockResolvedValue({ id: 'cus_1' });
    h.stripe.checkout.sessions.expire.mockResolvedValue({});
    h.stripe.checkout.sessions.create.mockResolvedValue({
        id: 'cs_new',
        url: 'https://pay.test/cs_new',
    });
});

const sessionArgs = () => h.stripe.checkout.sessions.create.mock.calls[0][0];

describe('createCheckoutSession', () => {
    it('creates a session with the trial, the chosen currency and records its id', async () => {
        expect(await createCheckoutSession(input)).toEqual({
            url: 'https://pay.test/cs_new',
        });
        expect(sessionArgs()).toMatchObject({
            currency: 'pln',
            subscription_data: { trial_period_days: 14 },
        });
        expect(h.db.billingCustomer.update).toHaveBeenCalledWith({
            where: { userId: 'u1' },
            data: { openCheckoutSessionId: 'cs_new' },
        });
    });

    it.each(['active', 'trialing', 'past_due', 'incomplete', 'unpaid'])(
        'refuses with 409 when Stripe still has a %s subscription',
        async (status) => {
            h.stripe.subscriptions.list.mockResolvedValue({
                data: [{ id: 'sub_x', status }],
            });

            await expect(createCheckoutSession(input)).rejects.toMatchObject({
                status: 409,
            });
            expect(h.stripe.checkout.sessions.create).not.toHaveBeenCalled();
        }
    );

    it('allows a new checkout after only ended subscriptions and skips the trial they used', async () => {
        h.stripe.subscriptions.list.mockResolvedValue({
            data: [
                { id: 'a', status: 'canceled', trial_start: 1 },
                { id: 'b', status: 'incomplete_expired', trial_start: null },
            ],
        });

        await createCheckoutSession(input);

        expect(sessionArgs().subscription_data.trial_period_days).toBeUndefined();
    });

    it('skips the trial when the binding says it was used', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue(
            customer({ trialUsed: true })
        );

        await createCheckoutSession(input);

        expect(sessionArgs().subscription_data.trial_period_days).toBeUndefined();
    });

    it('never gives Legend a trial', async () => {
        h.stripe.prices.list.mockResolvedValue({ data: [{ id: 'price_l' }] });

        await createCheckoutSession({ ...input, plan: 'legend' });

        expect(sessionArgs().subscription_data.trial_period_days).toBeUndefined();
    });

    it('prefers the currency already set on the Stripe customer', async () => {
        h.stripe.customers.retrieve.mockResolvedValue({
            id: 'cus_1',
            currency: 'usd',
        });

        await createCheckoutSession(input);

        expect(sessionArgs().currency).toBe('usd');
    });

    it('expires the previous open session and ignores an expire error', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue(
            customer({ openCheckoutSessionId: 'cs_old' })
        );
        h.stripe.checkout.sessions.expire.mockRejectedValue(new Error('done'));

        await expect(createCheckoutSession(input)).resolves.toBeTruthy();
        expect(h.stripe.checkout.sessions.expire).toHaveBeenCalledWith('cs_old');
    });
});

describe('ensureCustomer', () => {
    beforeEach(() => {
        h.db.billingCustomer.findUnique.mockResolvedValue(null);
        h.stripe.customers.create.mockResolvedValue({ id: 'cus_1' });
    });

    it('creates the Stripe customer with an idempotency key', async () => {
        h.db.billingCustomer.create.mockResolvedValue(customer());

        await createCheckoutSession(input);

        expect(h.stripe.customers.create).toHaveBeenCalledWith(
            expect.objectContaining({ metadata: { userId: 'u1' } }),
            { idempotencyKey: 'customer-create-u1' }
        );
    });

    it('re-reads the row when a concurrent request created it first', async () => {
        h.db.billingCustomer.create.mockRejectedValue(
            new Prisma.PrismaClientKnownRequestError('dup', {
                code: 'P2002',
                clientVersion: 'x',
            })
        );
        h.db.billingCustomer.findUniqueOrThrow.mockResolvedValue(customer());

        await expect(createCheckoutSession(input)).resolves.toBeTruthy();
        expect(h.db.billingCustomer.findUniqueOrThrow).toHaveBeenCalled();
    });
});
