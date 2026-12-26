import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    list: vi.fn(),
    remove: vi.fn(),
    art: vi.fn(),
    maps: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: { terrainArt: { findMany: m.art }, worldMap: { findMany: m.maps } },
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    listTerrainFiles: m.list,
    removeTerrainObjects: m.remove,
}));

import { sweepAllOrphanTerrainFiles, sweepOrphanTerrainFiles } from '../terrain-file-sweep';

const id = (c: string) => c.repeat(32);

const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => vi.clearAllMocks());

describe('sweepOrphanTerrainFiles', () => {
    it('removes only unreferenced old files; masks and anim stay', async () => {
        const old = Date.now() - 2 * DAY;

        m.list.mockResolvedValue([
            { name: `${id('a')}.png`, createdAt: old },
            { name: `${id('b')}.png`, createdAt: old },
            { name: `${id('c')}.png`, createdAt: old },
            { name: `${id('d')}.png`, createdAt: Date.now() },
        ]);
        m.art.mockResolvedValue([
            { scene: { masks: [`https://s/c1/terrain/${id('a')}.png`] }, animUrl: `https://s/c1/terrain/${id('b')}.png` },
        ]);

        const res = await sweepOrphanTerrainFiles('c1');

        expect(res.deleted).toBe(1);
        expect(m.remove).toHaveBeenCalledWith('c1', [`${id('c')}.png`]);
    });

    it('does nothing for an empty folder', async () => {
        m.list.mockResolvedValue([]);

        expect(await sweepOrphanTerrainFiles('c1')).toEqual({ deleted: 0 });
        expect(m.art).not.toHaveBeenCalled();
    });

    it('removes nothing once the run gave up on it', async () => {
        const abort = new AbortController();

        m.list.mockResolvedValue([{ name: `${id('a')}.png`, createdAt: 0 }]);
        m.art.mockImplementation(async () => {
            abort.abort();

            return [];
        });

        await expect(
            sweepOrphanTerrainFiles('c1', { signal: abort.signal })
        ).rejects.toThrow();
        expect(m.remove).not.toHaveBeenCalled();
    });

    it('sweeps every campaign and survives one failing', async () => {
        m.maps.mockResolvedValue([{ campaignId: 'c1' }, { campaignId: 'c2' }]);
        m.list.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([
            { name: `${id('a')}.png`, createdAt: Date.now() - 2 * DAY },
        ]);
        m.art.mockResolvedValue([]);

        expect(await sweepAllOrphanTerrainFiles()).toEqual({ deleted: 1, failed: 1 });
    });
});
