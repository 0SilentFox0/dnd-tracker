import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
    const state = {
        art: null as Record<string, unknown> | null,
        terrain: null as { id: string } | null,
    };

    const tx = {
        $queryRaw: vi.fn(async () => []),
        battleMapArt: {
            deleteMany: vi.fn(),
            findUnique: vi.fn(async () => state.art),
            upsert: vi.fn(
                async (args: {
                    create: Record<string, unknown>;
                    update: Record<string, unknown>;
                }) => {
                    state.art = state.art
                        ? { ...state.art, ...args.update }
                        : {
                              bakedSceneVersion: null,
                              bakedUrl: null,
                              bakedAt: null,
                              ...args.create,
                          };

                    return state.art;
                }
            ),
        },
        terrainArt: { findUnique: vi.fn(async () => state.terrain) },
        battleMap: {
            findUniqueOrThrow: vi.fn(async () => ({
                header: { cols: 20, rows: 20, background: 'https://cdn/b.webp' },
            })),
        },
    };

    return {
        state,
        tx,
        saveMapTx: vi.fn(),
        lockMapRow: vi.fn(),
        clearArtBakedTx: vi.fn(),
        cleanup: vi.fn(),
        prisma: {
            $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => {
                const snapshot = state.art && { ...state.art };

                try {
                    return await fn(tx);
                } catch (e) {
                    state.art = snapshot;

                    throw e;
                }
            }),
            battleMapArt: { findUnique: vi.fn() },
        },
    };
});

vi.mock('@/lib/db', () => ({ prisma: h.prisma }));

vi.mock('@/lib/server/battle-maps/library-service', () => ({
    saveMapTx: h.saveMapTx,
    lockMapRow: h.lockMapRow,
    clearArtBakedTx: h.clearArtBakedTx,
}));

vi.mock('@/lib/server/battle-maps/background-cleanup', () => ({
    removeUnreferencedBackgrounds: h.cleanup,
}));

import { deleteArt, getArt, saveArt } from '../art-service';

import { ContentError } from '@/lib/server/content/errors';
import type { MapArtScene } from '@/types/maps/battle-map';

const scene = (darkness = 0): MapArtScene => ({
    v: 1,
    floors: {},
    walls: {},
    openings: {},
    blocked: {},
    lights: [],
    ambient: { tint: '#000000', darkness },
    stamps: [],
});

const save = {
    name: 'M',
    map: { cols: 20, rows: 20, background: 'https://cdn/b.webp' },
    walls: ['0:0:e'],
    bars: [],
    expectedVersion: 1,
} as never;

const run = (over: { scene?: MapArtScene; expected?: number; baked?: boolean }) =>
    saveArt('m1', {
        save,
        scene: over.scene ?? scene(),
        expectedSceneVersion: over.expected ?? 0,
        baked: over.baked ?? false,
    });

beforeEach(() => {
    vi.clearAllMocks();
    h.state.art = null;
    h.state.terrain = null;
    h.saveMapTx.mockResolvedValue({
        brief: { id: 'm1', version: 2 },
        released: { campaignId: 'c1', urls: [null] },
    });
});

describe('saveArt', () => {
    it('refuses to save over a map that has terrain art', async () => {
        h.state.terrain = { id: 't1' };

        await expect(run({})).rejects.toMatchObject({ status: 409 });
        expect(h.saveMapTx).not.toHaveBeenCalled();
        expect(h.tx.battleMapArt.upsert).not.toHaveBeenCalled();
    });

    it('creates the row at sceneVersion 1', async () => {
        const r = await run({});

        expect(r.art.sceneVersion).toBe(1);
        expect(r.art.bakedSceneVersion).toBeNull();
        expect(r.patch.walls).toEqual(['0:0:e']);
        expect(h.cleanup).toHaveBeenCalledWith('c1', [null]);
    });

    it('rejects a stale expectedSceneVersion with 409', async () => {
        await run({});

        await expect(run({ scene: scene(0.5) })).rejects.toMatchObject({ status: 409 });
        await expect(run({ scene: scene(0.5) })).rejects.toBeInstanceOf(ContentError);
    });

    it('takes the same save sent again after a lost answer, but not an older one', async () => {
        await run({});

        expect((await run({})).art.sceneVersion).toBe(1);

        await run({ expected: 1, scene: scene(0.5) });
        await run({ expected: 2 });
        await expect(run({})).rejects.toMatchObject({ status: 409 });
    });

    it('keeps sceneVersion for the same scene and marks it baked', async () => {
        await run({});

        const r = await run({ expected: 1, baked: true });

        expect(r.art.sceneVersion).toBe(1);
        expect(r.art.bakedSceneVersion).toBe(1);
        expect(r.art.bakedUrl).toBe('https://cdn/b.webp');
        expect(h.saveMapTx).toHaveBeenLastCalledWith(
            h.tx,
            'm1',
            save,
            { artBaked: true }
        );
    });

    it('locks the map row first', async () => {
        await run({});

        expect(h.lockMapRow).toHaveBeenCalledWith(h.tx, 'm1', 'update');
    });

    it('clears artBaked when an unbaked save changes the scene', async () => {
        await run({});
        await run({ expected: 1, baked: true });
        await run({ expected: 1, scene: scene(0.5) });

        expect(h.saveMapTx).toHaveBeenLastCalledWith(h.tx, 'm1', save, {
            artBaked: false,
        });
    });

    it('keeps the baked flag when an unbaked save leaves a baked scene unchanged', async () => {
        await run({});
        await run({ expected: 1, baked: true });
        await run({ expected: 1 });

        expect(h.saveMapTx).toHaveBeenLastCalledWith(h.tx, 'm1', save, {
            artBaked: undefined,
        });
    });

    it('bumps sceneVersion on change and keeps the old baked mark', async () => {
        await run({});
        await run({ expected: 1, baked: true });

        const r = await run({ expected: 1, scene: scene(0.5) });

        expect(r.art.sceneVersion).toBe(2);
        expect(r.art.bakedSceneVersion).toBe(1);
    });

    it('leaves the art row untouched when the map save conflicts', async () => {
        await run({});

        const before = { ...h.state.art };

        h.saveMapTx.mockRejectedValueOnce(new ContentError('x', 409));

        await expect(
            run({ expected: 1, scene: scene(0.5) })
        ).rejects.toMatchObject({ status: 409 });

        expect(h.state.art).toEqual(before);
        expect(h.cleanup).toHaveBeenCalledTimes(1);
    });
});

describe('getArt / deleteArt', () => {
    const expected = { expectedVersion: 4, expectedSceneVersion: 2 };

    it('returns an empty record when no row exists', async () => {
        h.prisma.battleMapArt.findUnique.mockResolvedValueOnce(null);

        expect(await getArt('m1')).toMatchObject({
            scene: null,
            sceneVersion: 0,
        });
    });

    it('refuses to detach art from a map that has painted terrain', async () => {
        h.state.terrain = { id: 't1' };

        await expect(deleteArt('m1', expected)).rejects.toMatchObject({ status: 409 });
        expect(h.tx.battleMapArt.deleteMany).not.toHaveBeenCalled();
        expect(h.clearArtBakedTx).not.toHaveBeenCalled();
    });

    it('deletes the row and clears the baked flag in one transaction', async () => {
        h.state.art = { sceneVersion: 2 };
        h.clearArtBakedTx.mockResolvedValueOnce(5);

        expect(await deleteArt('m1', expected)).toBe(5);
        expect(h.tx.battleMapArt.deleteMany).toHaveBeenCalledWith({
            where: { mapId: 'm1' },
        });
        expect(h.clearArtBakedTx).toHaveBeenCalledWith(h.tx, 'm1', 4);
        expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('does not delete art another tab has saved since', async () => {
        h.state.art = { sceneVersion: 3 };

        await expect(deleteArt('m1', expected)).rejects.toMatchObject({ status: 409 });
        expect(h.tx.battleMapArt.deleteMany).not.toHaveBeenCalled();
    });
});
