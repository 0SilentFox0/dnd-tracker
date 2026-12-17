import type Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    update: vi.fn(),
    list: vi.fn(),
    cancel: vi.fn(),
    retrieve: vi.fn(),
    products: vi.fn(),
    invoices: vi.fn(),
    payments: vi.fn(),
    refund: vi.fn(),
    warn: vi.fn(),
    db: {
        $transaction: vi.fn(),
        $executeRaw: vi.fn(),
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
        subscriptions: {
            update: h.update,
            list: h.list,
            cancel: h.cancel,
            retrieve: h.retrieve,
        },
        products: { retrieve: h.products },
        invoices: { list: h.invoices },
        invoicePayments: { list: h.payments },
        refunds: { create: h.refund },
    }),
}));

import { syncSubscription, syncSubscriptionById } from '../sync';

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
                    current_period_start: 1_770_000_000,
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
    h.db.$transaction.mockImplementation(async (fn) => fn(h.db));
    h.invoices.mockResolvedValue({ data: [] });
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

const priceItem = (price: Record<string, unknown>) => ({
    items: {
        data: [
            { current_period_start: 1, current_period_end: 1_800_000_000, price },
        ],
    },
});

describe('syncSubscription plan resolution', () => {
    beforeEach(() => h.db.billingCustomer.findUnique.mockResolvedValue(null));

    it('prefers product metadata and the recurring interval over the lookup key', async () => {
        await syncSubscription(
            subscription(
                priceItem({
                    lookup_key: null,
                    recurring: { interval: 'month' },
                    product: { id: 'prod_1', metadata: { planId: 'legend' } },
                })
            )
        );

        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: expect.objectContaining({ plan: 'legend', interval: 'month' }),
            })
        );
    });

    it('fetches the product when the price carries only its id', async () => {
        h.products.mockResolvedValue({ metadata: { planId: 'hero' } });

        await syncSubscription(
            subscription(
                priceItem({
                    lookup_key: null,
                    recurring: { interval: 'year' },
                    product: 'prod_1',
                })
            )
        );

        expect(h.products).toHaveBeenCalledWith('prod_1');
        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: expect.objectContaining({ plan: 'hero', interval: 'year' }),
            })
        );
    });

    it('falls back to the lookup key without product metadata', async () => {
        await syncSubscription(
            subscription(
                priceItem({ lookup_key: 'legend_monthly', product: { metadata: {} } })
            )
        );

        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: expect.objectContaining({ plan: 'legend', interval: 'month' }),
            })
        );
    });

    it('throws on a price that maps to no plan so the event is retried', async () => {
        await expect(
            syncSubscription(subscription(priceItem({ lookup_key: null })))
        ).rejects.toThrow(/no plan/);
        expect(h.db.subscription.upsert).not.toHaveBeenCalled();
    });
});

describe('syncSubscription orphans', () => {
    it('cancels a subscription whose claimed user no longer exists', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue(null);
        h.db.user.findUnique.mockResolvedValue(null);

        await syncSubscription(subscription());

        expect(h.cancel).toHaveBeenCalledWith('sub_1');
        expect(h.db.subscription.upsert).not.toHaveBeenCalled();
    });

    it('leaves a subscription with no user claim alone', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue(null);

        await syncSubscription(subscription({ metadata: {} }));

        expect(h.cancel).not.toHaveBeenCalled();
    });
});

describe('syncSubscription duplicate refund', () => {
    it('refunds the latest paid invoice of a cancelled duplicate', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue(null);
        h.db.subscription.count.mockResolvedValue(1);
        h.list.mockResolvedValue({
            data: [
                subscription({ id: 'sub_new', created: 200 }),
                subscription({ id: 'sub_old', created: 100 }),
            ],
        });
        h.invoices.mockResolvedValue({ data: [{ id: 'in_1' }] });
        h.payments.mockResolvedValue({
            data: [{ payment: { payment_intent: 'pi_1' } }],
        });

        await syncSubscription(subscription({ id: 'sub_new', created: 200 }));

        expect(h.refund).toHaveBeenCalledWith({ payment_intent: 'pi_1' });
    });

    it('still cancels when the refund fails', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue(null);
        h.db.subscription.count.mockResolvedValue(1);
        h.list.mockResolvedValue({
            data: [
                subscription({ id: 'sub_new', created: 200 }),
                subscription({ id: 'sub_old', created: 100 }),
            ],
        });
        h.invoices.mockRejectedValue(new Error('stripe down'));

        await syncSubscription(subscription({ id: 'sub_new', created: 200 }));

        expect(h.db.subscription.updateMany).toHaveBeenCalled();
    });
});

describe('syncSubscriptionById', () => {
    beforeEach(() => h.db.billingCustomer.findUnique.mockResolvedValue(null));

    it('locks, reads Stripe inside the lock and stores that state', async () => {
        h.retrieve.mockResolvedValue(subscription({ status: 'canceled' }));

        await syncSubscriptionById('sub_1');

        expect(h.db.$executeRaw).toHaveBeenCalledOnce();
        expect(h.retrieve).toHaveBeenCalledWith('sub_1', {
            expand: ['items.data.price.product'],
        });
        expect(h.db.subscription.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                update: expect.objectContaining({ status: 'canceled' }),
            })
        );
    });

    it('uses the fallback when Stripe no longer has the subscription', async () => {
        h.retrieve.mockRejectedValue({ statusCode: 404 });

        await syncSubscriptionById('sub_1', subscription());

        expect(h.db.subscription.upsert).toHaveBeenCalledOnce();
    });

    it('marks a vanished subscription cancelled without a fallback', async () => {
        h.retrieve.mockRejectedValue({ statusCode: 404 });

        await syncSubscriptionById('sub_1');

        expect(h.db.subscription.updateMany).toHaveBeenCalledWith({
            where: { id: 'sub_1' },
            data: { status: 'canceled' },
        });
    });

    it('rethrows other Stripe errors', async () => {
        h.retrieve.mockRejectedValue(new Error('boom'));

        await expect(syncSubscriptionById('sub_1')).rejects.toThrow('boom');
    });
});
