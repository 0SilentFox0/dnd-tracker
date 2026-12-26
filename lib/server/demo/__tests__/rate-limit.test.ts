import { beforeEach, describe, expect, it, vi } from 'vitest';

import { checkDemoRateLimit } from '../rate-limit';

const h = vi.hoisted(() => ({ check: vi.fn() }));

vi.mock('@/lib/utils/api/request/rate-limit', () => ({
    checkRateLimit: h.check,
}));

const ok = { allowed: true, count: 1, limit: 3, retryAfterSeconds: 60 };

const denied = { ...ok, allowed: false };

describe('checkDemoRateLimit', () => {
    beforeEach(() => vi.clearAllMocks());

    it('passes when both windows allow', async () => {
        h.check.mockResolvedValue(ok);

        expect(await checkDemoRateLimit('u1', 'demo-reset')).toBeNull();
        expect(h.check).toHaveBeenCalledTimes(2);
    });

    it('stops at the per-minute burst without spending the daily quota', async () => {
        h.check.mockResolvedValueOnce(denied);

        expect(await checkDemoRateLimit('u1', 'demo-create')).toBe(denied);
        expect(h.check).toHaveBeenCalledTimes(1);
    });

    it('denies on the daily window', async () => {
        h.check.mockResolvedValueOnce(ok).mockResolvedValueOnce(denied);

        expect(await checkDemoRateLimit('u1', 'demo-reset')).toBe(denied);
        expect(h.check).toHaveBeenLastCalledWith(
            expect.objectContaining({
                scope: 'demo-reset-day',
                limit: 20,
                windowSeconds: 86_400,
            })
        );
    });
});
