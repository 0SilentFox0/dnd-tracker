import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (fn: () => unknown) => fn }));

const findMany = vi.hoisted(() => vi.fn(async (_args: unknown) => []));

vi.mock('@/lib/db', () => ({
    prisma: {
        gameClass: { findMany },
        campaign: { findUnique: async () => ({ contentVersion: 1 }) },
    },
}));

import { getCachedClasses } from '@/lib/cache/reference-data';
import { runContentWriteContext } from '@/lib/server/content/write-context';

const where = () => findMany.mock.calls.map(([args]) => args);

describe('getCachedClasses', () => {
    beforeEach(() => findMany.mockClear());

    it('inside a write reads the named classes only', async () => {
        await runContentWriteContext('c1', {}, () =>
            getCachedClasses('c1', ['bard'])
        );

        expect(where()).toMatchObject([
            { where: { campaignId: 'c1', id: { in: ['bard'] } } },
        ]);
    });

    it('elsewhere fills the cache with the whole library', async () => {
        await getCachedClasses('c1', ['bard']);

        expect(where()).toMatchObject([
            { where: { campaignId: 'c1', id: undefined } },
        ]);
    });
});
