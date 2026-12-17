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
        subscription: { findMany: vi.fn(), count: vi.fn() },
        accountDeletion: { findFirst: vi.fn() },
        user: { findUnique: vi.fn() },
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
    h.db.subscription.count.mockResolvedValue(0);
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
    it('creates a session with the trial, no forced currency and records its id', async () => {
        expect(await createCheckoutSession(input)).toEqual({
            url: 'https://pay.test/cs_new',
        });
        expect(sessionArgs()).toMatchObject({
            subscription_data: { trial_period_days: 14 },
        });
        expect(sessionArgs()).not.toHaveProperty('currency');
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

describe('createCheckoutSession trial tombstone', () => {
    it('skips the trial for an email whose deleted account already used it', async () => {
        vi.stubEnv('ADMIN_HASH_SECRET', 'secret');
        h.db.accountDeletion.findFirst.mockResolvedValue({ id: 'd1' });

        await createCheckoutSession(input);

        expect(h.db.accountDeletion.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { emailHash: expect.any(String), trialUsed: true },
            })
        );
        expect(sessionArgs().subscription_data.trial_period_days).toBeUndefined();
    });

    it('keeps the trial when no tombstone matches', async () => {
        vi.stubEnv('ADMIN_HASH_SECRET', 'secret');
        h.db.accountDeletion.findFirst.mockResolvedValue(null);

        await createCheckoutSession(input);

        expect(sessionArgs().subscription_data.trial_period_days).toBe(14);
    });
});

describe('createCheckoutSession stale customer', () => {
    it.each([
        ['a 404 from Stripe', () => Promise.reject({ statusCode: 404 })],
        ['a deleted customer', () => Promise.resolve({ id: 'cus_1', deleted: true })],
    ])('recreates the customer on %s and continues', async (_name, retrieve) => {
        h.stripe.customers.retrieve.mockImplementation(retrieve);
        h.stripe.customers.create.mockResolvedValue({ id: 'cus_2' });
        h.db.billingCustomer.update.mockResolvedValue(
            customer({ stripeCustomerId: 'cus_2' })
        );

        await expect(createCheckoutSession(input)).resolves.toBeTruthy();

        expect(h.stripe.customers.create).toHaveBeenCalledWith(
            expect.anything(),
            { idempotencyKey: 'customer-recreate-u1-cus_1' }
        );
        expect(h.db.billingCustomer.update).toHaveBeenCalledWith({
            where: { userId: 'u1' },
            data: {
                stripeCustomerId: 'cus_2',
                openCheckoutSessionId: null,
                currency: null,
            },
        });
        expect(sessionArgs().customer).toBe('cus_2');
    });

    it('refuses to replace the customer when the DB holds a live subscription', async () => {
        h.stripe.customers.retrieve.mockRejectedValue({ statusCode: 404 });
        h.db.subscription.count.mockResolvedValue(1);

        await expect(createCheckoutSession(input)).rejects.toMatchObject({
            status: 503,
        });
        expect(h.stripe.customers.create).not.toHaveBeenCalled();
    });

    it('treats a live/test mode mismatch as misconfiguration, not a stale customer', async () => {
        h.stripe.customers.retrieve.mockRejectedValue(
            Object.assign(
                new Error('No such customer; a similar object exists in test mode, but a live mode key was used'),
                { statusCode: 404 }
            )
        );

        await expect(createCheckoutSession(input)).rejects.toThrow(/similar object/);
        expect(h.stripe.customers.create).not.toHaveBeenCalled();
    });

    it('rethrows other Stripe errors', async () => {
        h.stripe.customers.retrieve.mockRejectedValue({ statusCode: 500 });

        await expect(createCheckoutSession(input)).rejects.toBeTruthy();
        expect(h.stripe.customers.create).not.toHaveBeenCalled();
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
