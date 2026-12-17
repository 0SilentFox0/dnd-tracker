import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ findUnique: vi.fn() }));

vi.mock('@/lib/db', () => ({ prisma: { user: { findUnique: h.findUnique } } }));

import { createCheckoutSession } from '../checkout';
import { assertBillingActive, billingMode } from '../mode';
import { createPortalSession } from '../portal';

afterEach(() => {
    vi.unstubAllEnvs();
    h.findUnique.mockReset();
});

describe('billingMode', () => {
    it.each([
        [undefined, 'off'],
        ['', 'off'],
        ['nonsense', 'off'],
        ['off', 'off'],
        ['admins', 'admins'],
        [' On ', 'on'],
    ])('%s -> %s', (value, expected) => {
        if (value === undefined) vi.stubEnv('BILLING_MODE', '');
        else vi.stubEnv('BILLING_MODE', value);

        expect(billingMode()).toBe(expected);
    });
});

describe('assertBillingActive', () => {
    const refused = expect.objectContaining({
        message: 'errors.billingDisabled',
        status: 404,
    });

    it('refuses everyone in off mode without touching the db', async () => {
        vi.stubEnv('BILLING_MODE', 'off');

        await expect(assertBillingActive('u1')).rejects.toEqual(refused);
        expect(h.findUnique).not.toHaveBeenCalled();
    });

    it('lets only admins through in admins mode', async () => {
        vi.stubEnv('BILLING_MODE', 'admins');
        vi.stubEnv('OPS_ADMIN_EMAILS', 'boss@example.test');

        h.findUnique.mockResolvedValueOnce({ id: 'u1', email: 'boss@example.test' });
        await expect(assertBillingActive('u1')).resolves.toBeUndefined();

        h.findUnique.mockResolvedValueOnce({ id: 'u2', email: 'p@example.test' });
        await expect(assertBillingActive('u2')).rejects.toEqual(refused);
    });

    it('allows everyone in on mode', async () => {
        vi.stubEnv('BILLING_MODE', 'on');

        await expect(assertBillingActive('u1')).resolves.toBeUndefined();
    });
});

describe('checkout and portal in off mode', () => {
    it('refuse before touching Stripe', async () => {
        vi.stubEnv('BILLING_MODE', 'off');

        await expect(
            createCheckoutSession({
                userId: 'u1',
                email: null,
                plan: 'hero',
                interval: 'year',
                origin: 'https://x.test',
            })
        ).rejects.toMatchObject({ message: 'errors.billingDisabled', status: 404 });

        await expect(createPortalSession('u1', 'https://x.test')).rejects.toMatchObject({
            message: 'errors.billingDisabled',
        });
    });
});

describe('billingMode invalid value', () => {
    it('logs a loud error for a set but invalid value, only once', async () => {
        vi.resetModules();

        const error = vi.fn();

        vi.doMock('@/lib/utils/common/logger', () => ({
            logger: { error, warn: vi.fn(), info: vi.fn() },
        }));

        const { billingMode: fresh } = await import('../mode');

        vi.stubEnv('BILLING_MODE', 'onn');

        expect(fresh()).toBe('off');
        expect(fresh()).toBe('off');
        expect(error).toHaveBeenCalledTimes(1);
    });
});
