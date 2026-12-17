import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    create: vi.fn(),
    warn: vi.fn(),
    customers: { create: vi.fn() },
    db: {
        billingCustomer: { findUnique: vi.fn(), update: vi.fn() },
        user: { findUnique: vi.fn() },
    },
}));

vi.mock('@/lib/db', () => ({ prisma: h.db }));
vi.mock('@/lib/utils/common/logger', () => ({
    logger: { warn: h.warn, error: vi.fn(), info: vi.fn() },
}));
vi.mock('../stripe', () => ({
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

    it('rethrows other Stripe errors', async () => {
        h.create.mockRejectedValue({ statusCode: 500 });

        await expect(createPortalSession('u1', 'https://x.test')).rejects.toBeTruthy();
        expect(h.customers.create).not.toHaveBeenCalled();
    });
});
