import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ resync: vi.fn() }));

vi.mock('@/lib/server/billing/resync', () => ({
    resyncSubscriptions: h.resync,
}));

import { GET } from '../route';

const call = (token?: string) =>
    GET(
        new Request('http://x.test/api/cron/billing-resync', {
            headers: token ? { authorization: `Bearer ${token}` } : {},
        })
    );

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('CRON_SECRET', 's3cret');
});

afterEach(() => vi.unstubAllEnvs());

describe('billing-resync cron', () => {
    it('answers 503 without a configured secret and 401 for a wrong token', async () => {
        vi.stubEnv('CRON_SECRET', '');

        expect((await call('s3cret')).status).toBe(503);

        vi.stubEnv('CRON_SECRET', 's3cret');

        expect((await call('wrong')).status).toBe(401);
        expect((await call()).status).toBe(401);
        expect(h.resync).not.toHaveBeenCalled();
    });

    it('runs the resync with the right token', async () => {
        h.resync.mockResolvedValue({ checked: 2, failed: 0 });

        const res = await call('s3cret');

        expect(res.status).toBe(200);
        expect(await res.json()).toEqual({ ok: true, checked: 2, failed: 0 });
    });
});
