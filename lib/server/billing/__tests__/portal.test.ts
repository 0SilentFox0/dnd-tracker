import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    create: vi.fn(),
    warn: vi.fn(),
    db: { billingCustomer: { findUnique: vi.fn() } },
}));

vi.mock('@/lib/db', () => ({ prisma: h.db }));
vi.mock('@/lib/utils/common/logger', () => ({
    logger: { warn: h.warn, error: vi.fn(), info: vi.fn() },
}));
vi.mock('../stripe', () => ({
    getStripe: () => ({ billingPortal: { sessions: { create: h.create } } }),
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
