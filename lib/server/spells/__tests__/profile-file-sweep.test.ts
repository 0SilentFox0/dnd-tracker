import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    list: vi.fn(),
    remove: vi.fn(),
    referenced: vi.fn(),
    spells: vi.fn(),
    profiles: vi.fn(),
    released: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        $queryRaw: m.referenced,
        spell: { findMany: m.spells },
        spellProfile: { findMany: m.profiles },
        spellProfileRelease: { findMany: m.released },
    },
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    listSpellProfileFiles: m.list,
    removeSpellProfileObjects: m.remove,
}));

import {
    sweepAllOrphanSpellProfileFiles,
    sweepOrphanSpellProfileFiles,
} from '../profile-file-sweep';

const id = (c: string) => c.repeat(32);

const DAY = 24 * 60 * 60 * 1000;

const f = (c: string, createdAt: number) => ({
    name: `${id(c)}.webp`,
    createdAt,
});

describe('sweepOrphanSpellProfileFiles', () => {
    beforeEach(() => vi.clearAllMocks());

    it('removes an old unreferenced file', async () => {
        m.list.mockResolvedValue([f('a', 0)]);
        m.referenced.mockResolvedValue([]);

        expect(await sweepOrphanSpellProfileFiles('c1')).toEqual({ deleted: 1 });
        expect(m.remove).toHaveBeenCalledWith('c1', [`${id('a')}.webp`]);
    });

    it('keeps a young file', async () => {
        m.list.mockResolvedValue([f('a', Date.now() - 1000)]);
        m.referenced.mockResolvedValue([]);

        expect(await sweepOrphanSpellProfileFiles('c1')).toEqual({ deleted: 0 });
    });

    it('keeps files referenced by any profile or published base row', async () => {
        m.list.mockResolvedValue([f('a', 0), f('b', 0), f('c', 0)]);
        m.referenced.mockResolvedValue([
            { name: `${id('a')}.webp` },
            { name: `${id('b')}.webp` },
        ]);

        expect(await sweepOrphanSpellProfileFiles('c1')).toEqual({ deleted: 1 });
        expect(m.remove).toHaveBeenCalledWith('c1', [`${id('c')}.webp`]);
        expect(String(m.referenced.mock.calls[0][0].join(' '))).toContain(
            'spell_profiles_base'
        );
    });

    it('skips the query when storage is empty', async () => {
        m.list.mockResolvedValue([]);

        expect(await sweepOrphanSpellProfileFiles('c1', { olderThanMs: DAY })).toEqual({
            deleted: 0,
        });
        expect(m.referenced).not.toHaveBeenCalled();
    });

    it('removes nothing once the run gave up on it', async () => {
        const abort = new AbortController();

        m.list.mockResolvedValue([f('a', 0)]);
        m.referenced.mockImplementation(async () => {
            abort.abort();

            return [];
        });

        await expect(
            sweepOrphanSpellProfileFiles('c1', { signal: abort.signal })
        ).rejects.toThrow();
        expect(m.remove).not.toHaveBeenCalled();
    });
});

describe('sweepAllOrphanSpellProfileFiles', () => {
    beforeEach(() => vi.clearAllMocks());

    it('walks the union of campaigns and survives a failing one', async () => {
        m.spells.mockResolvedValue([{ campaignId: 'c1' }]);
        m.profiles.mockResolvedValue([{ campaignId: 'c1' }, { campaignId: 'c2' }]);
        m.released.mockResolvedValue([{ sourceCampaignId: 'c3' }]);
        m.list
            .mockRejectedValueOnce(new Error('boom'))
            .mockResolvedValue([f('a', 0)]);
        m.referenced.mockResolvedValue([]);

        expect(await sweepAllOrphanSpellProfileFiles()).toEqual({
            deleted: 2,
            failed: 1,
        });
        expect(m.list).toHaveBeenCalledTimes(3);
    });
});
