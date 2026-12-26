import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    list: vi.fn(),
    remove: vi.fn(),
    referenced: vi.fn(),
    maps: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
    prisma: {
        $queryRaw: m.referenced,
        worldMap: { findMany: m.maps },
    },
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    listLocationFiles: m.list,
    removeLocationObjects: m.remove,
}));

import {
    pickOrphanLocationFiles,
    sweepAllOrphanLocationFiles,
    sweepOrphanLocationFiles,
} from '@/lib/server/world/location/file-sweep';

const id = (c: string) => c.repeat(32);

const DAY = 24 * 60 * 60 * 1000;

const NOW = 10 * DAY;

describe('pickOrphanLocationFiles', () => {
    const old = NOW - 2 * DAY;

    it('keeps referenced and young files, picks the rest', () => {
        const files = [
            { name: `${id('a')}.webp`, createdAt: old },
            { name: `${id('b')}.webp`, createdAt: old },
            { name: `${id('c')}.jpg`, createdAt: NOW - 1000 },
            { name: `${id('d')}.jpg`, createdAt: old },
        ];

        const text = [
            `{"bannerUrl":"https://s/world-maps/c1/location/${id('a')}.webp"}`,
            `{"src":"https://s/${id('b')}.webp"}`,
        ];

        expect(pickOrphanLocationFiles(files, text, NOW, DAY)).toEqual([
            `${id('d')}.jpg`,
        ]);
    });

    it('treats a file exactly at the age limit as old enough', () => {
        expect(
            pickOrphanLocationFiles(
                [{ name: `${id('a')}.jpg`, createdAt: NOW - DAY }],
                [],
                NOW,
                DAY
            )
        ).toEqual([`${id('a')}.jpg`]);
    });
});

describe('sweepOrphanLocationFiles', () => {
    beforeEach(() => vi.clearAllMocks());

    it('removes only unreferenced old files', async () => {
        m.list.mockResolvedValue([
            { name: `${id('a')}.webp`, createdAt: 0 },
            { name: `${id('b')}.webp`, createdAt: 0 },
        ]);
        m.referenced.mockResolvedValue([{ name: `${id('a')}.webp` }]);

        expect(await sweepOrphanLocationFiles('c1')).toEqual({ deleted: 1 });
        expect(m.remove).toHaveBeenCalledWith('c1', [`${id('b')}.webp`]);
    });

    it('skips the page query when storage is empty', async () => {
        m.list.mockResolvedValue([]);

        expect(await sweepOrphanLocationFiles('c1')).toEqual({ deleted: 0 });
        expect(m.referenced).not.toHaveBeenCalled();
    });

    it('removes nothing once the run gave up on it', async () => {
        const abort = new AbortController();

        m.list.mockResolvedValue([{ name: `${id('a')}.webp`, createdAt: 0 }]);
        m.referenced.mockImplementation(async () => {
            abort.abort();

            return [];
        });

        await expect(
            sweepOrphanLocationFiles('c1', { signal: abort.signal })
        ).rejects.toThrow();
        expect(m.remove).not.toHaveBeenCalled();
    });
});

describe('sweepAllOrphanLocationFiles', () => {
    it('sums per campaign and survives a failing campaign', async () => {
        m.maps.mockResolvedValue([{ campaignId: 'c1' }, { campaignId: 'c2' }]);
        m.list
            .mockRejectedValueOnce(new Error('boom'))
            .mockResolvedValueOnce([{ name: `${id('a')}.jpg`, createdAt: 0 }]);
        m.referenced.mockResolvedValue([]);

        expect(await sweepAllOrphanLocationFiles()).toEqual({
            deleted: 1,
            failed: 1,
        });
    });
});
