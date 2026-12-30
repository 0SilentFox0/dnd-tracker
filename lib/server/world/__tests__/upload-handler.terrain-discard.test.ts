import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    inUse: vi.fn(),
    remove: vi.fn(),
}));

vi.mock('@/lib/utils/api/access/as-dm', () => ({
    withDM: async (_c: string, _a: string, run: () => Promise<Response>) => run(),
}));
vi.mock('@/lib/server/world/location/file-discard', () => ({}));
vi.mock('@/lib/server/world/map/store', () => ({
    terrainFileInUse: m.inUse,
    worldImageInUse: vi.fn(),
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    ownedLocationPath: () => null,
    ownedSpellProfilePath: () => null,
    ownedLorePath: () => null,
    ownedUnitProfilePath: () => null,
    ownedTerrainMaskPath: () => 'c1/terrain/x.png',
    removeTerrainMaskFiles: m.remove,
}));

import { discardWorldUploadHandler } from '@/lib/server/world/location/upload-handler';

const call = () =>
    discardWorldUploadHandler(
        new Request('http://x', {
            method: 'POST',
            body: JSON.stringify({ imageUrl: 'https://s/world-maps/c1/terrain/x.png' }),
        }),
        'c1'
    );

beforeEach(() => vi.clearAllMocks());

describe('discard of a terrain file', () => {
    it('removes an unreferenced file', async () => {
        m.inUse.mockResolvedValue(false);

        await call();

        expect(m.remove).toHaveBeenCalledWith('c1', ['https://s/world-maps/c1/terrain/x.png']);
    });

    it('keeps a file that a saved scene or anim mask still references', async () => {
        m.inUse.mockResolvedValue(true);

        const res = await call();

        expect(res.status).toBe(200);
        expect(m.remove).not.toHaveBeenCalled();
    });
});
