import { beforeEach, describe, expect, it, vi } from 'vitest';

const cache = vi.hoisted(() => ({
    options: [] as { tags?: string[]; revalidate?: number | false }[],
}));

const db = vi.hoisted(() => ({
    mainSkill: { findMany: vi.fn() },
    campaign: { findUnique: vi.fn() },
}));

const write = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock('next/cache', () => ({
    revalidateTag: vi.fn(),
    unstable_cache: (
        fn: () => unknown,
        _key: string[],
        options: { tags?: string[] }
    ) => {
        cache.options.push(options);

        return fn;
    },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/server/content/write-context', async (original) => ({
    ...(await original<object>()),
    currentContentWrite: () => write.current,
}));

import { cacheTags } from '@/lib/cache/tags';
import { getCachedMainSkills } from '@/systems/skilltrees/server/content/queries';

describe('getCachedMainSkills', () => {
    beforeEach(() => {
        cache.options.length = 0;
        write.current = undefined;
        db.campaign.findUnique.mockResolvedValue({ contentVersion: 1 });
        db.mainSkill.findMany.mockResolvedValue([{ id: 'm1' }]);
    });

    it('is cached under the main-skills tag that a write of the kind drops', async () => {
        expect(await getCachedMainSkills('c1')).toEqual([{ id: 'm1' }]);
        expect(cache.options[0].tags).toContain(cacheTags.mainSkills('c1'));
        expect(cacheTags.mainSkills('c1')).toBe('main-skills-c1');
    });

    it('inside a content write reads the transaction, not the cache', async () => {
        write.current = {};

        expect(await getCachedMainSkills('c1')).toEqual([{ id: 'm1' }]);
        expect(cache.options).toEqual([]);
    });
});
