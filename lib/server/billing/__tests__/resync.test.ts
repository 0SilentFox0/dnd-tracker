import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    findMany: vi.fn(),
    sync: vi.fn(),
    touch: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: { subscription: { findMany: h.findMany, updateMany: h.touch } },
}));
vi.mock('../sync', () => ({ syncSubscriptionById: h.sync }));
vi.mock('@/lib/utils/common/logger', () => ({
    logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

import { resyncSubscriptions } from '../resync';

const now = new Date('2026-12-17T00:00:00Z');

beforeEach(() => {
    vi.resetAllMocks();
    h.touch.mockResolvedValue({ count: 1 });
});

describe('resyncSubscriptions', () => {
    it('selects live subscriptions that are overdue, lack a period start or went stale, in a bounded batch', async () => {
        h.findMany.mockResolvedValue([]);

        await resyncSubscriptions(now);

        const args = h.findMany.mock.calls[0][0];

        expect(args.where.status).toEqual({ in: ['active', 'trialing', 'past_due'] });
        expect(args.where.OR).toEqual([
            { currentPeriodEnd: { lt: now } },
            { currentPeriodStart: null },
            { updatedAt: { lt: new Date('2026-12-10T00:00:00Z') } },
        ]);
        expect(args.take).toBe(50);
        expect(args.orderBy[0]).toEqual({ lastResyncAt: { sort: 'asc', nulls: 'first' } });
    });

    it('re-syncs each row and keeps going after a failure', async () => {
        h.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
        h.sync.mockRejectedValueOnce(new Error('stripe down')).mockResolvedValueOnce(undefined);

        expect(await resyncSubscriptions(now)).toEqual({ checked: 2, failed: 1 });
        expect(h.sync.mock.calls.map((c) => c[0])).toEqual(['a', 'b']);
    });

    it('stamps lastResyncAt on success and on failure so poisoned rows rotate', async () => {
        h.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
        h.sync.mockRejectedValueOnce(new Error('poison')).mockResolvedValueOnce(undefined);

        await resyncSubscriptions(now);

        expect(h.touch.mock.calls.map((c) => c[0].where.id)).toEqual(['a', 'b']);
        expect(h.touch.mock.calls[0][0].data.lastResyncAt).toBeInstanceOf(Date);
    });
});
