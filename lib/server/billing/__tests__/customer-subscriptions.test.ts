import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    list: vi.fn(),
    cancel: vi.fn(),
    expire: vi.fn(),
    del: vi.fn(),
    db: { billingCustomer: { findUnique: vi.fn() } },
}));

vi.mock('@/lib/db', () => ({ prisma: h.db }));
vi.mock('../stripe', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../stripe')>()),
    getStripe: () => ({
        subscriptions: { list: h.list, cancel: h.cancel },
        checkout: { sessions: { expire: h.expire } },
        customers: { del: h.del },
    }),
}));

import {
    cancelUserSubscriptions,
    loadStripeBinding,
    purgeStripeCustomer,
} from '../customer-subscriptions';

beforeEach(() => {
    vi.resetAllMocks();
    process.env.STRIPE_SECRET_KEY = 'sk_test_x';
    h.db.billingCustomer.findUnique.mockResolvedValue({
        stripeCustomerId: 'cus_1',
    });
});

describe('cancelUserSubscriptions', () => {
    it('cancels every non-ended subscription immediately', async () => {
        h.list.mockResolvedValue({
            data: [
                { id: 'a', status: 'active' },
                { id: 'b', status: 'canceled' },
                { id: 'c', status: 'trialing' },
                { id: 'd', status: 'incomplete_expired' },
                { id: 'e', status: 'past_due' },
            ],
        });

        await cancelUserSubscriptions('u1');

        expect(h.cancel.mock.calls.map((c) => c[0])).toEqual(['a', 'c', 'e']);
    });

    it('is a no-op without Stripe configured or without a customer', async () => {
        delete process.env.STRIPE_SECRET_KEY;

        await cancelUserSubscriptions('u1');

        process.env.STRIPE_SECRET_KEY = 'sk_test_x';
        h.db.billingCustomer.findUnique.mockResolvedValue(null);

        await cancelUserSubscriptions('u1');

        expect(h.list).not.toHaveBeenCalled();
    });

    it('fails with 502 when Stripe errors, so the deletion aborts', async () => {
        h.list.mockResolvedValue({ data: [{ id: 'a', status: 'active' }] });
        h.cancel.mockRejectedValue(new Error('stripe down'));

        await expect(cancelUserSubscriptions('u1')).rejects.toMatchObject({
            status: 502,
        });
    });
});

describe('purgeStripeCustomer', () => {
    const binding = { stripeCustomerId: 'cus_1', openCheckoutSessionId: 'cs_1' };

    it('expires the open session and deletes the customer', async () => {
        h.expire.mockResolvedValue({});

        await purgeStripeCustomer(binding);

        expect(h.expire).toHaveBeenCalledWith('cs_1');
        expect(h.del).toHaveBeenCalledWith('cus_1');
    });

    it('never throws, even when Stripe fails', async () => {
        h.expire.mockRejectedValue(new Error('expired'));
        h.del.mockRejectedValue(new Error('down'));

        await expect(purgeStripeCustomer(binding)).resolves.toBeUndefined();
    });

    it('loads the binding only when Stripe is configured', async () => {
        h.db.billingCustomer.findUnique.mockResolvedValue(binding);

        expect(await loadStripeBinding('u1')).toEqual(binding);

        delete process.env.STRIPE_SECRET_KEY;

        expect(await loadStripeBinding('u1')).toBeNull();
    });
});
