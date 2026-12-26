import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
    const state = {
        art: null as Record<string, unknown> | null,
        world: { imageUrl: 'https://cdn/old.webp', width: 1024, height: 768 },
        /** Mask paths missing from storage. */
        missing: new Set<string>(),
        /** What the "used by another map" query finds. */
        otherArt: null as { id: string } | null,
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
        battleMap: {
            findUnique: vi.fn(async () => ({ campaignId: 'c1' })),
            findUniqueOrThrow: vi.fn(async () => ({ name: 'Cave', mapVersion: 1, header: { cols: 2, rows: 2 } })),
        },
        battleMapVersion: {
            findUnique: vi.fn(async () => ({ payload: { header: {}, chunks: {} } })),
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
        worldImageInUse: vi.fn(async (..._args: string[]) => false),
        terrainFileInUse: vi.fn(async (_url: string) => false),
        publishWorldChanged: vi.fn(),
        saveMapTx: vi.fn(async () => ({ released: { urls: [] as string[] } })),
        removeUnreferencedBackgrounds: vi.fn(),
        exists: vi.fn(async (path: string) => ({ data: !state.missing.has(path) })),
        prisma: {
            $queryRaw: vi.fn(async () => [
                {
                    campaignId: 'c1',
                    sceneVersion: state.art?.sceneVersion ?? 0,
                    masks: (state.art?.scene as { masks?: string[] } | undefined)?.masks ?? [],
                },
            ]),
            terrainArt: {
                findFirst: vi.fn(async (args: { select?: object }) => (args.select ? state.otherArt : state.art)),
            },
            $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
        },
    };
});

vi.mock('@/lib/db', () => ({ prisma: h.prisma }));
vi.mock('next/server', () => ({ after: (fn: () => void) => fn() }));
vi.mock('@/lib/supabase/storage/world-map-storage', () => ({
    removeWorldMapFiles: h.removeWorldMapFiles,
    removeTerrainMaskFiles: h.removeTerrainMaskFiles,
    ownedTerrainMaskPath: (_c: string, url: string) =>
        url.includes('/terrain/') ? url : null,
}));
vi.mock('@/lib/server/world/map/store', () => ({
    worldImageInUse: h.worldImageInUse,
    terrainFileInUse: h.terrainFileInUse,
}));
vi.mock('@/lib/server/world/world-events', () => ({
    publishWorldChanged: h.publishWorldChanged,
}));
vi.mock('@/lib/server/battle-maps/library-service', () => ({
    getMap: vi.fn(),
    lockMapRow: vi.fn(),
    saveMapTx: h.saveMapTx,
}));
vi.mock('@/lib/server/battle-maps/background-cleanup', () => ({
    removeUnreferencedBackgrounds: h.removeUnreferencedBackgrounds,
}));
vi.mock('@/lib/server/battle-maps/background-upload', () => ({
    ownedBattleMapBackgroundPath: vi.fn(),
    removeBattleMapBackgroundFiles: vi.fn(),
}));
vi.mock('@/lib/supabase/storage/battle-map-storage', () => ({ BATTLE_MAPS_BUCKET: 'battle-maps' }));
vi.mock('@/lib/supabase/admin', () => ({
    createAdminClient: () => ({ storage: { from: () => ({ exists: h.exists }) } }),
}));

import { bakeTerrain, getTerrain, saveTerrain } from '../art-service';

import { ContentError } from '@/lib/server/content/errors';
import { emptyScene } from '@/lib/utils/terrain/scene';

const owner = { worldMapId: 'w1' };

const scene = (masks: string[] = []) => ({
    ...emptyScene('world', { w: 1024, h: 768 }, 'color', 1, 'grass'),
    masks,
});

const mask = (name: string) => `https://cdn/terrain/${name}.png`;

const bakeInput = (sceneVersion: number) => ({
    sceneVersion,
    bakedUrl: 'https://cdn/new.webp',
    width: 2048,
    height: 1536,
});

beforeEach(() => {
    vi.clearAllMocks();
    h.state.art = null;
    h.state.otherArt = null;
    h.state.missing.clear();
    h.worldImageInUse.mockResolvedValue(false);
    h.terrainFileInUse.mockResolvedValue(false);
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
            scene: scene([mask('m1'), mask('m2')]),
            expectedSceneVersion: 0,
        });

        const record = await saveTerrain(owner, {
            scene: scene([mask('m2')]),
            expectedSceneVersion: 1,
        });

        expect(record.sceneVersion).toBe(2);
        expect(h.removeTerrainMaskFiles).toHaveBeenCalledWith('c1', [mask('m1')]);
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
        expect(h.publishWorldChanged).toHaveBeenCalledWith('c1', 'w1', {
            kind: 'picture',
        });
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

    describe('a bake whose picture was replaced since', () => {
        const older = 'https://cdn/older.webp';

        const bakeOver = async (target: typeof owner | { battleMapId: string }) => {
            await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 0 });
            h.state.art = { ...h.state.art, bakedUrl: older };
            h.removeWorldMapFiles.mockClear();

            await bakeTerrain(target, bakeInput(1));
        };

        it('is released on a world map', async () => {
            await bakeOver(owner);

            expect(h.removeWorldMapFiles).toHaveBeenCalledWith('c1', ['https://cdn/old.webp', older]);
        });

        it('stays while another world map or layer shows it', async () => {
            h.worldImageInUse.mockImplementation(async (...args: string[]) => args[1] === older);

            await bakeOver(owner);

            expect(h.removeWorldMapFiles).toHaveBeenCalledWith('c1', ['https://cdn/old.webp']);
        });

        it('goes through the reference check on a battle map', async () => {
            h.saveMapTx.mockResolvedValueOnce({ released: { urls: ['https://cdn/old.webp'] } });

            await bakeOver({ battleMapId: 'b1' });

            expect(h.removeUnreferencedBackgrounds).toHaveBeenCalledWith('c1', ['https://cdn/old.webp', older]);
        });

        it('stays when the new bake is the same file', async () => {
            h.state.world.imageUrl = older;
            await saveTerrain(owner, { scene: scene(), expectedSceneVersion: 0 });
            h.state.art = { ...h.state.art, bakedUrl: older };

            await bakeTerrain(owner, { ...bakeInput(1), bakedUrl: older });

            expect(h.removeWorldMapFiles).not.toHaveBeenCalled();
        });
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

    describe('mask urls', () => {
        const save = (masks: string[], expectedSceneVersion: number) =>
            saveTerrain(owner, { scene: scene(masks), expectedSceneVersion });

        const refused = { status: 422, message: 'errors.terrainMaskUnknown' };

        it('asks storage only about the masks the stored scene does not hold', async () => {
            await save([mask('m1'), mask('m1')], 0);
            await save([mask('m1'), mask('m2')], 1);

            expect(h.exists.mock.calls).toEqual([[mask('m1')], [mask('m2')]]);
        });

        it('refuses a mask that another save already deleted and writes nothing', async () => {
            await save([mask('m1'), mask('m2')], 0);
            await save([mask('m3'), mask('m2')], 1);

            h.state.missing.add(mask('m1'));
            h.tx.terrainArt.update.mockClear();

            await expect(save([mask('m1'), mask('m2')], 2)).rejects.toMatchObject(refused);
            expect(h.tx.terrainArt.update).not.toHaveBeenCalled();
        });

        it('refuses a mask another map uses', async () => {
            h.state.otherArt = { id: 't2' };

            await expect(save([mask('m1')], 0)).rejects.toMatchObject(refused);
            expect(h.state.art).toBeNull();
        });

        it('refuses a url outside the mask folder of the campaign', async () => {
            await expect(save(['https://cdn/map.png'], 0)).rejects.toMatchObject(refused);
        });

        it('answers 409 before it looks at the masks', async () => {
            await save([], 0);
            h.state.missing.add(mask('m1'));

            await expect(save([mask('m1')], 0)).rejects.toMatchObject({ status: 409 });
            expect(h.exists).not.toHaveBeenCalled();
        });

        it('never bakes a mask into a file players see', async () => {
            await save([mask('m1')], 0);

            await expect(bakeTerrain(owner, { ...bakeInput(1), animUrl: mask('m1') })).rejects.toMatchObject(refused);
            expect(h.tx.worldMap.update).not.toHaveBeenCalled();
        });
    });

    it('bake without a scene row conflicts', async () => {
        await expect(bakeTerrain(owner, bakeInput(1))).rejects.toMatchObject({
            status: 409,
        });
    });
});
