import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
    const state = {
        art: null as Record<string, unknown> | null,
        world: { imageUrl: 'https://cdn/old.webp', width: 1024, height: 768 },
    };

    const tx = {
        $queryRaw: vi.fn(async () => [{ campaignId: 'c1' }]),
        terrainArt: {
            findFirst: vi.fn(async () => state.art),
            create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
                state.art = {
                    id: 't1',
                    bakedUrl: null,
                    bakedSceneVersion: null,
                    animUrl: null,
                    ...data,
                };

                return state.art;
            }),
            update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
                state.art = { ...state.art, ...data };

                return state.art;
            }),
        },
        worldMap: {
            findUniqueOrThrow: vi.fn(async () => ({
                imageUrl: state.world.imageUrl,
            })),
            update: vi.fn(async ({ data }: { data: typeof state.world }) => {
                state.world = { ...state.world, ...data };
            }),
        },
    };

    return {
        state,
        tx,
        removeWorldMapFiles: vi.fn(),
        removeTerrainMaskFiles: vi.fn(),
        worldImageInUse: vi.fn(async () => false),
        publishWorldChanged: vi.fn(),
        prisma: {
            terrainArt: { findFirst: vi.fn(async () => h0.state.art) },
            $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
        },
    };
});

const h0 = h;

vi.mock('@/lib/db', () => ({ prisma: h.prisma }));
vi.mock('next/server', () => ({ after: (fn: () => void) => fn() }));
vi.mock('@/lib/supabase/world-map-storage', () => ({
    removeWorldMapFiles: h.removeWorldMapFiles,
    removeTerrainMaskFiles: h.removeTerrainMaskFiles,
    ownedTerrainMaskPath: (_c: string, url: string) =>
        url.includes('/terrain/') ? url : null,
}));
vi.mock('@/lib/server/world/map-store', () => ({
    worldImageInUse: h.worldImageInUse,
}));
vi.mock('@/lib/server/world/world-events', () => ({
    publishWorldChanged: h.publishWorldChanged,
}));
vi.mock('@/lib/server/battle-maps/library-service', () => ({
    getMap: vi.fn(),
    lockMapRow: vi.fn(),
    saveMapTx: vi.fn(),
}));
vi.mock('@/lib/server/battle-maps/background-cleanup', () => ({
    removeUnreferencedBackgrounds: vi.fn(),
}));
vi.mock('@/lib/server/battle-maps/background-upload', () => ({
    removeBattleMapBackgroundFiles: vi.fn(),
}));

import { bakeTerrain, getTerrain, saveTerrain } from '../art-service';

import { ContentError } from '@/lib/server/content/errors';
import { emptyScene } from '@/lib/utils/terrain/scene';

const owner = { worldMapId: 'w1' };

const scene = (masks: string[] = []) => ({
    ...emptyScene('world', { w: 1024, h: 768 }, 'color', 1, 'grass'),
    masks,
});

const bakeInput = (sceneVersion: number) => ({
    sceneVersion,
    bakedUrl: 'https://cdn/new.webp',
    width: 2048,
    height: 1536,
});

beforeEach(() => {
    vi.clearAllMocks();
    h.state.art = null;
    h.state.world = { imageUrl: 'https://cdn/old.webp', width: 1024, height: 768 };
});

describe('terrain art service', () => {
    it('returns an empty record when there is no row', async () => {
        expect(await getTerrain(owner)).toMatchObject({
            scene: null,
            sceneVersion: 0,
        });
    });

    it('creates the first scene with expectedSceneVersion 0', async () => {
        const record = await saveTerrain(owner, {
            scene: scene(),
            expectedSceneVersion: 0,
        });

        expect(record.sceneVersion).toBe(1);
        expect(h.tx.terrainArt.create).toHaveBeenCalled();
    });

    it('rejects a stale expectedSceneVersion with 409 and writes nothing', async () => {
        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 0 });

        h.tx.terrainArt.update.mockClear();

        const err = await saveTerrain(owner, {
            scene: scene(),
            expectedSceneVersion: 0,
        }).catch((e) => e);

        expect(err).toBeInstanceOf(ContentError);
        expect(err.status).toBe(409);
        expect(err.message).toBe('errors.terrainConflict');
        expect(h.tx.terrainArt.update).not.toHaveBeenCalled();
    });

    it('increments the version and removes masks absent from the new scene', async () => {
        await saveTerrain(owner, {
            scene: scene(['m1', 'm2']),
            expectedSceneVersion: 0,
        });

        const record = await saveTerrain(owner, {
            scene: scene(['m2']),
            expectedSceneVersion: 1,
        });

        expect(record.sceneVersion).toBe(2);
        expect(h.removeTerrainMaskFiles).toHaveBeenCalledWith('c1', ['m1']);
    });

    it('bake with the current version updates the world map image', async () => {
        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 0 });

        const res = await bakeTerrain(owner, bakeInput(1));

        expect(res.stale).toBe(false);
        expect(res.record.bakedSceneVersion).toBe(1);
        expect(h.state.world).toEqual({
            imageUrl: 'https://cdn/new.webp',
            width: 2048,
            height: 1536,
        });
        expect(h.publishWorldChanged).toHaveBeenCalledWith('c1', 'w1');
        expect(h.removeWorldMapFiles).toHaveBeenCalledWith('c1', [
            'https://cdn/old.webp',
        ]);
    });

    it('re-bake deletes the previous anim mask and baked image when their URLs change', async () => {
        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 0 });
        await bakeTerrain(owner, {
            ...bakeInput(1),
            animUrl: 'https://cdn/terrain/anim1.png',
        });

        h.removeTerrainMaskFiles.mockClear();
        h.removeWorldMapFiles.mockClear();

        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 1 });
        await bakeTerrain(owner, {
            ...bakeInput(2),
            bakedUrl: 'https://cdn/newer.webp',
            animUrl: 'https://cdn/terrain/anim2.png',
        });

        expect(h.removeTerrainMaskFiles).toHaveBeenCalledWith('c1', [
            'https://cdn/terrain/anim1.png',
        ]);
        expect(h.removeWorldMapFiles).toHaveBeenCalledWith('c1', [
            'https://cdn/new.webp',
        ]);
    });

    it('re-bake keeps an unchanged anim mask', async () => {
        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 0 });
        await bakeTerrain(owner, {
            ...bakeInput(1),
            animUrl: 'https://cdn/terrain/anim1.png',
        });

        h.removeTerrainMaskFiles.mockClear();

        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 1 });
        await bakeTerrain(owner, {
            ...bakeInput(2),
            bakedUrl: 'https://cdn/newer.webp',
            animUrl: 'https://cdn/terrain/anim1.png',
        });

        expect(h.removeTerrainMaskFiles).not.toHaveBeenCalled();
    });

    it('bake of an older version is stale and leaves imageUrl unchanged', async () => {
        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 0 });
        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 1 });

        const res = await bakeTerrain(owner, bakeInput(1));

        expect(res.stale).toBe(true);
        expect(h.tx.worldMap.update).not.toHaveBeenCalled();
        expect(h.state.world.imageUrl).toBe('https://cdn/old.webp');
        expect(h.publishWorldChanged).not.toHaveBeenCalled();
    });

    it('a stale bake removes the files it just uploaded', async () => {
        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 0 });
        await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 1 });

        h.removeWorldMapFiles.mockClear();
        h.removeTerrainMaskFiles.mockClear();

        await bakeTerrain(owner, {
            ...bakeInput(1),
            animUrl: 'https://cdn/terrain/stale-anim.png',
        });

        expect(h.removeTerrainMaskFiles).toHaveBeenCalledWith('c1', ['https://cdn/terrain/stale-anim.png']);
        expect(h.removeWorldMapFiles).toHaveBeenCalledWith('c1', ['https://cdn/new.webp']);
    });

    it('bake without a scene row conflicts', async () => {
        await expect(bakeTerrain(owner, bakeInput(1))).rejects.toMatchObject({
            status: 409,
        });
    });
});
