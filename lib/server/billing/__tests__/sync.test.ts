import type Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    update: vi.fn(),
    list: vi.fn(),
    cancel: vi.fn(),
    warn: vi.fn(),
    db: {
        subscription: { upsert: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
        billingCustomer: { findUnique: vi.fn(), upsert: vi.fn() },
        user: { findUnique: vi.fn() },
    },
}));

vi.mock('@/lib/db', () => ({ prisma: h.db }));
vi.mock('@/lib/utils/common/logger', () => ({
    logger: { warn: h.warn, error: vi.fn(), info: vi.fn() },
}));
vi.mock('../stripe', () => ({
    getStripe: () => ({
        subscriptions: { update: h.update, list: h.list, cancel: h.cancel },
    }),
}));

import { syncSubscription } from '../sync';

const subscription = (
    overrides: Record<string, unknown> = {}
): Stripe.Subscription =>
    ({
        id: 'sub_1',
        customer: 'cus_1',
        status: 'active',
        currency: 'eur',
        created: 100,
        cancel_at_period_end: false,
        trial_end: null,
        metadata: { userId: 'u1' },
        items: {
            data: [
                {
                    current_period_end: 1_800_000_000,
                    price: { lookup_key: 'hero_yearly' },
                },
            ],
        },
        ...overrides,
    }) as unknown as Stripe.Subscription;

beforeEach(() => {
    vi.resetAllMocks();
    h.db.user.findUnique.mockImplementation(async ({ where }) => ({
        id: where.id,
    }));
    h.db.subscription.count.mockResolvedValue(0);
});

describe('syncSubscription user resolution', () => {
    it('trusts the customer binding over metadata and warns on a mismatch', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue({ userId: 'bound' });

        await syncSubscription(subscription({ metadata: { userId: 'forged' } }));

        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: expect.objectContaining({ userId: 'bound' }),
            })
        );
        expect(h.warn).toHaveBeenCalled();
    });

    it('falls back to metadata when the customer is not bound yet', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue(null);

        await syncSubscription(subscription());

        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: expect.objectContaining({ userId: 'u1' }),
            })
        );
        expect(h.warn).not.toHaveBeenCalled();
    });

    it('does not throw when nothing resolves', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue(null);

        await expect(
            syncSubscription(subscription({ metadata: {} }))
        ).resolves.toBeUndefined();
        expect(h.db.subscription.upsert).not.toHaveBeenCalled();
    });
});

describe('syncSubscription trial rules', () => {
    beforeEach(() => h.db.billingCustomer.findUnique.mockResolvedValue(null));

    it('ends a Legend trial immediately', async () => {
        await syncSubscription(
            subscription({
                status: 'trialing',
                trial_end: 1_800_000_000,
                items: {
                    data: [
                        {
                            current_period_end: 1_800_000_000,
                            price: { lookup_key: 'legend_monthly' },
                        },
                    ],
                },
            })
        );

        expect(h.update).toHaveBeenCalledWith('sub_1', { trial_end: 'now' });
    });

    it('leaves a Hero trial alone', async () => {
        await syncSubscription(
            subscription({ status: 'trialing', trial_end: 1_800_000_000 })
        );

        expect(h.update).not.toHaveBeenCalled();
    });
});

describe('syncSubscription duplicates', () => {
    beforeEach(() => h.db.billingCustomer.findUnique.mockResolvedValue(null));

    it('cancels the newer of two live subscriptions', async () => {
        h.db.subscription.count.mockResolvedValue(1);
        h.list.mockResolvedValue({
            data: [
                subscription({ id: 'sub_new', created: 200 }),
                subscription({ id: 'sub_old', created: 100 }),
                subscription({ id: 'sub_dead', created: 50, status: 'canceled' }),
            ],
        });

        await syncSubscription(subscription({ id: 'sub_new', created: 200 }));

        expect(h.cancel).toHaveBeenCalledTimes(1);
        expect(h.cancel).toHaveBeenCalledWith('sub_new');
        expect(h.db.subscription.updateMany).toHaveBeenCalledWith({
            where: { id: 'sub_new' },
            data: { status: 'canceled' },
        });
    });

    it('does not ask Stripe when the user has a single live subscription', async () => {
        await syncSubscription(subscription());

        expect(h.list).not.toHaveBeenCalled();
    });
});

describe('syncSubscription cancellation', () => {
    beforeEach(() => h.db.billingCustomer.findUnique.mockResolvedValue(null));

    it('treats a portal cancel_at as a scheduled cancellation ending access then', async () => {
        await syncSubscription(
            subscription({ status: 'trialing', cancel_at: 1_700_000_000 })
        );

        const { update } = h.db.subscription.upsert.mock.calls[0][0];

        expect(update.cancelAtPeriodEnd).toBe(true);
        expect(update.currentPeriodEnd).toEqual(new Date(1_700_000_000_000));
    });

    it('keeps the period end when nothing is scheduled', async () => {
        await syncSubscription(subscription({ cancel_at: null }));

        const { update } = h.db.subscription.upsert.mock.calls[0][0];

        expect(update.cancelAtPeriodEnd).toBe(false);
        expect(update.currentPeriodEnd).toEqual(new Date(1_800_000_000_000));
    });
});

describe('syncSubscription far cancel_at', () => {
    beforeEach(() => h.db.billingCustomer.findUnique.mockResolvedValue(null));

    it('does not flag a cancel_at beyond the current period', async () => {
        await syncSubscription(subscription({ cancel_at: 1_900_000_000 }));

        const { update } = h.db.subscription.upsert.mock.calls[0][0];

        expect(update.cancelAtPeriodEnd).toBe(false);
        expect(update.currentPeriodEnd).toEqual(new Date(1_800_000_000_000));
    });
});

describe('syncSubscription price tier fallback', () => {
    beforeEach(() => h.db.billingCustomer.findUnique.mockResolvedValue(null));

    const withPrice = (price: Record<string, unknown>) =>
        subscription({
            items: {
                data: [{ current_period_end: 1_800_000_000, price }],
            },
        });

    it('reads the tier from price metadata when the lookup_key is gone', async () => {
        await syncSubscription(
            withPrice({
                id: 'price_old',
                lookup_key: null,
                metadata: { planId: 'legend', interval: 'year' },
            })
        );

        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: expect.objectContaining({
                    plan: 'legend',
                    interval: 'year',
                }),
            })
        );
    });

    it('reads the tier from the expanded product and the recurring interval', async () => {
        await syncSubscription(
            withPrice({
                id: 'price_old',
                lookup_key: null,
                metadata: {},
                product: { id: 'prod_1', metadata: { planId: 'hero' } },
                recurring: { interval: 'month' },
            })
        );

        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: expect.objectContaining({
                    plan: 'hero',
                    interval: 'month',
                }),
            })
        );
    });

    it('warns and skips when nothing identifies the price', async () => {
        await syncSubscription(
            withPrice({
                id: 'price_x',
                lookup_key: null,
                metadata: {},
                product: 'prod_1',
                recurring: { interval: 'month' },
            })
        );

        expect(h.db.subscription.upsert).not.toHaveBeenCalled();
        expect(h.warn).toHaveBeenCalledWith(
            expect.any(String),
            expect.objectContaining({ priceId: 'price_x', lookupKey: null })
        );
    });
});
