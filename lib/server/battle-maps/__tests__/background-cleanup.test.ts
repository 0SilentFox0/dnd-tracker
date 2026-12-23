import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    map: vi.fn(),
    version: vi.fn(),
    scene: vi.fn(),
    terrain: vi.fn(),
    art: vi.fn(),
    remove: vi.fn(),
    raw: vi.fn(),
}));

vi.mock('@/lib/db', () => {
    const tx = {
        $executeRaw: vi.fn(),
        $queryRaw: h.raw,
        battleMap: { findFirst: h.map },
        battleMapVersion: { findFirst: h.version },
        battleScene: { findFirst: h.scene },
        terrainArt: { findFirst: h.terrain },
        battleMapArt: { findFirst: h.art },
    };

    return {
        prisma: { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) },
    };
});
vi.mock('@/lib/server/battle-maps/background-upload', () => ({
    ownedBattleMapBackgroundPath: () => 'c1/x.png',
    removeBattleMapBackgroundFiles: h.remove,
}));

import { removeUnreferencedBackgrounds } from '../background-cleanup';

describe('removeUnreferencedBackgrounds', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        h.map.mockResolvedValue(null);
        h.version.mockResolvedValue(null);
        h.scene.mockResolvedValue(null);
        h.terrain.mockResolvedValue(null);
        h.art.mockResolvedValue(null);
        h.raw.mockResolvedValue([]);
    });

    it('removes a file nothing references', async () => {
        await removeUnreferencedBackgrounds('c1', ['https://s/x.png']);

        expect(h.remove).toHaveBeenCalledWith('c1', ['https://s/x.png']);
    });

    it('keeps the file of a battle detached from its library map', async () => {
        h.scene.mockResolvedValue({ id: 'b1' });

        await removeUnreferencedBackgrounds('c1', ['https://s/x.png']);

        expect(h.scene.mock.calls[0][0].where).toMatchObject({
            campaignId: 'c1',
            OR: expect.arrayContaining([{ map: { path: ['background'], equals: 'https://s/x.png' } }]),
        });
        expect(h.remove).not.toHaveBeenCalled();
    });

    it.each([
        ['a map header', h.map],
        ['a pinned map version', h.version],
        ['an inline battle map', h.scene],
    ])('keeps an anim mask still referenced by %s', async (_name, query) => {
        query.mockResolvedValue({ id: 'x' });

        await removeUnreferencedBackgrounds('c1', ['https://s/anim.png']);

        expect(JSON.stringify(query.mock.calls[0][0].where)).toContain('terrainAnimUrl');
        expect(h.remove).not.toHaveBeenCalled();
    });

    it.each([
        ['the painted terrain of a map', h.terrain],
        ['the drawn art of a map', h.art],
    ])('keeps a file still referenced by %s', async (_name, query) => {
        query.mockResolvedValue({ id: 'x' });

        await removeUnreferencedBackgrounds('c1', ['https://s/x.png']);

        expect(JSON.stringify(query.mock.calls[0][0].where)).toContain('https://s/x.png');
        expect(h.remove).not.toHaveBeenCalled();
    });

    it('keeps the file a plan background action still uses', async () => {
        h.raw.mockResolvedValue([{ '?column?': 1 }]);

        await removeUnreferencedBackgrounds('c1', ['https://s/x.png']);

        expect(h.raw).toHaveBeenCalledTimes(1);
        expect(h.raw.mock.calls[0].slice(1)).toEqual(['c1', 'https://s/x.png']);
        expect(h.remove).not.toHaveBeenCalled();
    });

    it('keeps a file that only another campaign uses', async () => {
        h.raw
            .mockResolvedValueOnce([])
            .mockResolvedValueOnce([{ url: 'https://s/x.png' }]);

        await removeUnreferencedBackgrounds('c1', ['https://s/x.png']);

        expect(h.remove).not.toHaveBeenCalled();
    });
});
