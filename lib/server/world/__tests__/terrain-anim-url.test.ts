import { beforeEach, describe, expect, it, vi } from 'vitest';

const art = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: { terrainArt: { findUnique: art } } }));

import { terrainAnimUrlFor } from '../terrain-anim-url';

beforeEach(() => vi.clearAllMocks());

describe('terrainAnimUrlFor', () => {
    it('returns animUrl when the bake matches the map image', async () => {
        art.mockResolvedValue({ animUrl: 'https://x/anim.webp', bakedUrl: '/m.webp' });

        expect(await terrainAnimUrlFor('m1', '/m.webp')).toBe('https://x/anim.webp');
        expect(art).toHaveBeenCalledWith({
            where: { worldMapId: 'm1' },
            select: { animUrl: true, bakedUrl: true },
        });
    });

    it('is undefined when the image was replaced after the bake', async () => {
        art.mockResolvedValue({ animUrl: 'https://x/anim.webp', bakedUrl: '/old.webp' });

        expect(await terrainAnimUrlFor('m1', '/m.webp')).toBeUndefined();
    });

    it('is undefined without an art row or anim', async () => {
        art.mockResolvedValue(null);
        expect(await terrainAnimUrlFor('m1', '/m.webp')).toBeUndefined();

        art.mockResolvedValue({ animUrl: null, bakedUrl: '/m.webp' });
        expect(await terrainAnimUrlFor('m1', '/m.webp')).toBeUndefined();
    });
});

describe('getWorldMapHandler', () => {
    it('adds animUrl to the DM map detail', async () => {
        vi.resetModules();
        vi.doMock('@/lib/server/world/terrain-anim-url', () => ({ terrainAnimUrlFor: async () => 'https://x/anim.webp' }));
        vi.doMock('@/lib/utils/api/access/as-dm', () => ({
            withDM: (_c: string, _l: string, fn: (a: { userId: string }) => unknown) => fn({ userId: 'u' }),
        }));
        vi.doMock('@/lib/utils/api/access/load-owned', () => ({
            loadOwned: async (p: Promise<unknown>) => p,
        }));
        vi.doMock('@/lib/server/world/map/store', () => ({
            readWorldMapDetail: async () => ({ map: { id: 'm1', imageUrl: '/m.webp' }, markers: [] }),
        }));
        vi.doMock('@/lib/server/world/travel/store', () => ({ listHeroesOnMap: async () => [] }));
        vi.doMock('@/lib/server/world/map/note-store', () => ({ listPublicMapNotes: async () => [] }));
        vi.doMock('@/lib/server/world/location/enemy-store', () => ({ listEnemies: async () => [] }));
        vi.doMock('@/lib/server/world/map/layer-store', () => ({ listDmLayers: async () => [] }));
        vi.doMock('@/lib/server/world/location/banners', () => ({
            bannersOf: async () => new Map(),
            withBanners: (markers: unknown[]) => markers,
        }));
        vi.doMock('@/lib/server/billing/entitlements', () => ({}));
        vi.doMock('@/lib/server/show/show-store', () => ({}));
        vi.doMock('@/lib/server/world/world-events', () => ({}));
        vi.doMock('@/lib/supabase/storage/world-map-storage', () => ({}));

        const { getWorldMapHandler } = await import('@/lib/server/world/map/handlers');

        const res = (await getWorldMapHandler('c1', 'm1')) as Response;

        const body = await res.json();

        expect(body.map.animUrl).toBe('https://x/anim.webp');
    });
});
