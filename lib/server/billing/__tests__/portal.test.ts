import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    create: vi.fn(),
    warn: vi.fn(),
    customers: { create: vi.fn() },
    db: {
        billingCustomer: { findUnique: vi.fn(), update: vi.fn() },
        user: { findUnique: vi.fn() },
        subscription: { count: vi.fn() },
    },
}));

vi.mock('@/lib/db', () => ({ prisma: h.db }));
vi.mock('@/lib/utils/common/logger', () => ({
    logger: { warn: h.warn, error: vi.fn(), info: vi.fn() },
}));
vi.mock('../stripe', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../stripe')>()),
    getStripe: () => ({
        billingPortal: { sessions: { create: h.create } },
        customers: h.customers,
    }),
}));

import { createPortalSession } from '../portal';

afterEach(() => {
    vi.unstubAllEnvs();
});

beforeEach(() => {
    vi.stubEnv('BILLING_MODE', 'on');
    h.warn.mockClear();
    h.customers.create.mockClear();
    h.db.billingCustomer.update.mockClear();
    h.db.subscription.count.mockResolvedValue(0);
    h.create.mockClear();
    h.create.mockResolvedValue({ url: 'https://portal.test' });
    h.db.billingCustomer.findUnique.mockResolvedValue({
        stripeCustomerId: 'cus_1',
    });
});

describe('createPortalSession', () => {
    it('warns once when the portal configuration is unset and still works', async () => {
        delete process.env.STRIPE_PORTAL_CONFIGURATION;

        await createPortalSession('u1', 'https://x.test');
        await createPortalSession('u1', 'https://x.test');

        expect(h.warn).toHaveBeenCalledTimes(1);
        expect(h.create.mock.calls[0][0]).not.toHaveProperty('configuration');
    });

    it('passes the configuration when set', async () => {
        process.env.STRIPE_PORTAL_CONFIGURATION = 'bpc_1';

        await createPortalSession('u1', 'https://x.test');

        expect(h.create.mock.calls[0][0]).toMatchObject({ configuration: 'bpc_1' });

        delete process.env.STRIPE_PORTAL_CONFIGURATION;
    });
});

describe('createPortalSession stale customer', () => {
    it('recreates a missing customer and opens the portal for the new one', async () => {
        h.create
            .mockRejectedValueOnce({ statusCode: 404 })
            .mockResolvedValueOnce({ url: 'https://portal.test/new' });
        h.db.user.findUnique.mockResolvedValue({ email: 'a@b.c' });
        h.customers.create.mockResolvedValue({ id: 'cus_2' });
        h.db.billingCustomer.update.mockResolvedValue({
            stripeCustomerId: 'cus_2',
        });

        expect(await createPortalSession('u1', 'https://x.test')).toEqual({
            url: 'https://portal.test/new',
        });
        expect(h.create.mock.calls[1][0]).toMatchObject({ customer: 'cus_2' });
    });

    it('treats a 400 resource_missing on the customer param as a missing customer', async () => {
        h.create
            .mockRejectedValueOnce({ statusCode: 400, code: 'resource_missing', param: 'customer' })
            .mockResolvedValueOnce({ url: 'https://portal.test/new' });
        h.db.user.findUnique.mockResolvedValue({ email: 'a@b.c' });
        h.customers.create.mockResolvedValue({ id: 'cus_2' });
        h.db.billingCustomer.update.mockResolvedValue({ stripeCustomerId: 'cus_2' });

        expect(await createPortalSession('u1', 'https://x.test')).toEqual({
            url: 'https://portal.test/new',
        });
    });

    it('refuses to replace the customer of a user with a live subscription', async () => {
        h.create.mockRejectedValue({ statusCode: 404 });
        h.db.subscription.count.mockResolvedValue(1);

        await expect(
            createPortalSession('u1', 'https://x.test')
        ).rejects.toMatchObject({ status: 503 });
        expect(h.customers.create).not.toHaveBeenCalled();
        expect(h.db.billingCustomer.update).not.toHaveBeenCalled();
    });

    it('does not recreate the customer on a live/test mode mismatch', async () => {
        h.create.mockRejectedValue(
            Object.assign(
                new Error('No such customer; a similar object exists in live mode, but a test mode key was used'),
                { statusCode: 404 }
            )
        );

        await expect(createPortalSession('u1', 'https://x.test')).rejects.toThrow(/similar object/);
        expect(h.customers.create).not.toHaveBeenCalled();
    });

    it('rethrows other Stripe errors', async () => {
        h.create.mockRejectedValue({ statusCode: 500 });

        await expect(createPortalSession('u1', 'https://x.test')).rejects.toBeTruthy();
        expect(h.customers.create).not.toHaveBeenCalled();
    });
});
