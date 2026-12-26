import type { NextResponse } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    images: vi.fn(),
    terrain: vi.fn(),
    removeMaps: vi.fn(),
    removeTerrain: vi.fn(),
    clearShow: vi.fn(),
    deleteMap: vi.fn(),
}));

vi.mock('next/server', async (orig) => ({ ...(await orig<object>()), after: (fn: () => void) => fn() }));
vi.mock('@/lib/db', () => ({
    prisma: {
        worldMap: {
            findUnique: async () => ({ id: 'root', campaignId: 'c1' }),
            findMany: async () => [{ id: 'root', parentMarker: null }],
            delete: m.deleteMap,
        },
        worldMarker: { findMany: async () => [{ id: 'k1' }] },
    },
}));
vi.mock('@/lib/server/billing/entitlements', () => ({}));
vi.mock('@/lib/server/show/show-store', () => ({ clearShowWorld: m.clearShow }));
vi.mock('@/lib/server/world/location/enemy-store', () => ({}));
vi.mock('@/lib/server/world/map/layer-store', () => ({}));
vi.mock('@/lib/server/world/map/note-store', () => ({}));
vi.mock('@/lib/server/world/map/scene', () => ({ treeChange: async () => ({ kind: 'tree' }) }));
vi.mock('@/lib/server/world/travel/store', () => ({}));
vi.mock('@/lib/server/world/world-events', () => ({ publishWorldChanged: vi.fn() }));
vi.mock('@/lib/server/world/map/store', () => ({
    orphanedImagesOfSubtree: m.images,
    terrainFilesOfSubtree: m.terrain,
}));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    removeWorldMapFiles: m.removeMaps,
    removeTerrainMaskFiles: m.removeTerrain,
}));
vi.mock('@/lib/utils/api/access/as-dm', () => ({
    withDM: (_c: string, _action: string, run: () => Promise<NextResponse>) => run(),
}));

import { deleteWorldMapHandler } from '@/lib/server/world/map/handlers';

beforeEach(() => {
    vi.clearAllMocks();
    m.images.mockResolvedValue(['https://s/map.webp']);
    m.terrain.mockResolvedValue(['https://s/terrain/m0.png', 'https://s/terrain/anim.png']);
});

describe('deleteWorldMapHandler files', () => {
    it('removes the terrain masks and anim file after the rows are gone', async () => {
        const order: string[] = [];

        m.deleteMap.mockImplementation(async () => order.push('rows'));
        m.removeMaps.mockImplementation(() => order.push('map files'));
        m.removeTerrain.mockImplementation(() => order.push('terrain files'));

        expect((await deleteWorldMapHandler('c1', 'root')).status).toBe(200);

        expect(m.removeMaps).toHaveBeenCalledWith('c1', ['https://s/map.webp']);
        expect(m.removeTerrain).toHaveBeenCalledWith('c1', ['https://s/terrain/m0.png', 'https://s/terrain/anim.png']);
        expect(m.clearShow).toHaveBeenCalledWith('c1', { mapIds: ['root'], markerIds: ['k1'] });
        expect(order).toEqual(['rows', 'map files', 'terrain files']);
    });

    it('keeps every file when the row deletion fails', async () => {
        m.deleteMap.mockRejectedValue(new Error('db'));

        await expect(deleteWorldMapHandler('c1', 'root')).rejects.toThrow('db');

        expect(m.removeTerrain).not.toHaveBeenCalled();
        expect(m.removeMaps).not.toHaveBeenCalled();
        expect(m.clearShow).not.toHaveBeenCalled();
    });
});
