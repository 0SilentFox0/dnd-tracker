import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
    images: vi.fn(),
    terrain: vi.fn(),
    removeMaps: vi.fn(),
    removeTerrain: vi.fn(),
}));

vi.mock('next/server', async (orig) => ({ ...(await orig<object>()), after: (fn: () => void) => fn() }));
vi.mock('@/lib/db', () => ({ prisma: {} }));
vi.mock('@/lib/server/billing/entitlements', () => ({}));
vi.mock('@/lib/server/show/show-store', () => ({}));
vi.mock('@/lib/server/world/enemy-store', () => ({}));
vi.mock('@/lib/server/world/layer-store', () => ({}));
vi.mock('@/lib/server/world/note-store', () => ({}));
vi.mock('@/lib/server/world/travel-store', () => ({}));
vi.mock('@/lib/server/world/world-events', () => ({}));
vi.mock('@/lib/server/world/map-store', () => ({
    orphanedImagesOfSubtree: m.images,
    terrainFilesOfSubtree: m.terrain,
}));
vi.mock('@/lib/supabase/world-map-storage', () => ({
    removeWorldMapFiles: m.removeMaps,
    removeTerrainMaskFiles: m.removeTerrain,
}));

import { deleteSubtreeWithFiles } from '../map-handlers';

beforeEach(() => {
    vi.clearAllMocks();
    m.images.mockResolvedValue(['https://s/map.webp']);
    m.terrain.mockResolvedValue(['https://s/terrain/m0.png', 'https://s/terrain/anim.png']);
});

describe('deleteSubtreeWithFiles', () => {
    it('removes the terrain masks and anim file after the rows are gone', async () => {
        const order: string[] = [];

        await deleteSubtreeWithFiles('c1', 'root', async () => {
            order.push('rows');
        });

        expect(m.removeMaps).toHaveBeenCalledWith('c1', ['https://s/map.webp']);
        expect(m.removeTerrain).toHaveBeenCalledWith('c1', ['https://s/terrain/m0.png', 'https://s/terrain/anim.png']);
        expect(order).toEqual(['rows']);
    });

    it('keeps every file when the row deletion fails', async () => {
        await expect(
            deleteSubtreeWithFiles('c1', 'root', async () => {
                throw new Error('db');
            })
        ).rejects.toThrow('db');

        expect(m.removeTerrain).not.toHaveBeenCalled();
        expect(m.removeMaps).not.toHaveBeenCalled();
    });
});
