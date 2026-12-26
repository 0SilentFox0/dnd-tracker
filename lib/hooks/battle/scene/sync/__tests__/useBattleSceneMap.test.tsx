// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
    edges: { walls: [] as string[], bars: [], doors: [] },
    pendingEdges: false,
    edgesOf: vi.fn(),
    tiles: {
        data: undefined as unknown,
        isPending: false,
        isError: false,
        isFetching: false,
        refetch: vi.fn(),
    },
    deriveTileCells: vi.fn(() => ({ blocked: new Set<string>() })),
}));

vi.mock('@/lib/hooks/battle-maps', () => ({
    useBattleMapEdges: (campaignId: string, ref?: object) => {
        h.edgesOf(campaignId, ref);

        return {
            data: ref && !h.pendingEdges ? h.edges : undefined,
            isPending: !ref || h.pendingEdges,
            error: null,
            refetch: vi.fn(),
        };
    },
    useBattleMapTiles: () => h.tiles,
}));
vi.mock('@/lib/utils/battle/tiles/derive', () => ({
    deriveTileCells: h.deriveTileCells,
}));
vi.mock('@/lib/utils/battle/tiles/rle', () => ({
    decodeTileChunk: (data: string) => data,
}));

import { useBattleSceneMap } from '@/lib/hooks/battle/scene/sync/useBattleSceneMap';
import type { BattleScene } from '@/types/api';

const scene = {
    status: 'ACTIVE',
    isDM: true,
    mapRef: { mapId: 'm1', version: 1 },
    map: { cols: 10, rows: 10 },
} as unknown as BattleScene;

beforeEach(() => {
    h.deriveTileCells.mockClear();
    h.tiles.refetch.mockClear();
});

describe('useBattleSceneMap tiles', () => {
    it('returns null tiles and skips derivation when no layer has chunks', () => {
        h.tiles.data = { version: 1, chunks: { ground: {}, objects: {} } };

        const { result } = renderHook(() => useBattleSceneMap('c1', scene));

        expect(result.current.tiles).toBeNull();
        expect(h.deriveTileCells).not.toHaveBeenCalled();
    });

    it('returns tiles when at least one chunk exists', () => {
        h.tiles.data = { version: 2, chunks: { ground: { '0:0': 'abc' } } };

        const { result } = renderHook(() => useBattleSceneMap('c1', scene));

        expect(result.current.tiles?.version).toBe(2);
        expect(h.deriveTileCells).toHaveBeenCalled();
    });

    it('a player asks for the tiles again when the DM opens more of the fog', () => {
        const under = (mode: string, revealed: number[][], isDM = false) =>
            ({
                ...scene,
                isDM,
                mapState: {
                    removedEdges: [],
                    doors: {},
                    fog: { mode, revealed, visionRadius: 8 },
                },
            }) as unknown as BattleScene;

        h.tiles.data = {
            version: 1,
            chunks: {},
            fogged: true,
        };

        const { result, rerender } = renderHook(
            ({ battle }) => useBattleSceneMap('c1', battle),
            { initialProps: { battle: under('reveal', []) } }
        );

        expect(h.tiles.refetch).not.toHaveBeenCalled();
        expect(result.current.battle?.map?.blocked).toBeUndefined();

        rerender({ battle: under('reveal', [[1, 1, 4]]) });
        expect(h.tiles.refetch).toHaveBeenCalledTimes(1);

        rerender({ battle: under('off', [[1, 1, 4]]) });
        expect(h.tiles.refetch).toHaveBeenCalledTimes(2);
    });

    describe('a fog the DM opens by hand', () => {
        const walled = {
            cols: 10,
            rows: 10,
            blocked: ['1:3'],
            walls: ['1:1:e'],
            doors: { '1:2:e': { open: false } },
        };

        const sceneOf = (over: object, mode = 'reveal') =>
            renderHook(() =>
                useBattleSceneMap('c1', {
                    ...scene,
                    isDM: false,
                    map: walled,
                    initiativeOrder: [],
                    mapState: {
                        removedEdges: [],
                        doors: {},
                        fog: { mode, revealed: [[1, 0, 3]], visionRadius: 8 },
                    },
                    ...over,
                } as unknown as BattleScene)
            ).result.current;

        beforeEach(() => {
            h.edges = { walls: ['7:7:e'], bars: [], doors: [] };
            h.tiles.data = { version: 1, chunks: { objects: { '0:0': 'abc' } } };
            h.deriveTileCells.mockReturnValue({ blocked: new Set(['2:0']) });
        });

        afterEach(() => {
            h.edges = { walls: [], bars: [], doors: [] };
            h.pendingEdges = false;
        });

        it('a player has the map as it came: the server composed it and left out what is hidden', () => {
            const { battle, isMapPending, tiles } = sceneOf({});

            expect(battle?.map).toBe(walled);
            expect(isMapPending).toBe(false);
            expect(tiles?.version).toBe(1);
            expect(h.edgesOf).toHaveBeenLastCalledWith('c1', undefined);
        });

        it('the scene stays on the screen while the library answers after the fog is lifted', () => {
            const under = (mode: string) =>
                ({
                    ...scene,
                    isDM: false,
                    map: mode === 'reveal' ? walled : { cols: 10, rows: 10 },
                    initiativeOrder: [],
                    mapState: {
                        removedEdges: [],
                        doors: {},
                        fog: { mode, revealed: [], visionRadius: 8 },
                    },
                }) as unknown as BattleScene;

            h.pendingEdges = true;

            const { result, rerender } = renderHook(
                (battle) => useBattleSceneMap('c1', battle),
                { initialProps: under('reveal') }
            );

            rerender(under('off'));

            expect(result.current.isMapPending).toBe(false);
            expect(result.current.battle?.map?.walls).toEqual(['1:1:e']);

            h.pendingEdges = false;
            rerender(under('off'));

            expect(result.current.battle?.map?.walls).toEqual(['7:7:e']);
        });

        it('the DM, and a player under any other fog, composes it from the library and the tiles', () => {
            for (const { battle } of [
                sceneOf({ isDM: true }),
                sceneOf({}, 'vision'),
                sceneOf({}, 'off'),
            ]) {
                expect(battle?.map?.blocked).toEqual(['1:3', '2:0']);
                expect(battle?.map?.walls).toEqual(['1:1:e', '7:7:e']);
                expect(h.edgesOf).toHaveBeenLastCalledWith('c1', scene.mapRef);
            }
        });

        it('a change that leaves the fog and the map alone keeps the same map', () => {
            const battle = {
                ...scene,
                isDM: false,
                map: walled,
                initiativeOrder: [],
                mapState: {
                    removedEdges: [],
                    doors: {},
                    fog: { mode: 'reveal', revealed: [[1, 0, 3]], visionRadius: 8 },
                },
            } as unknown as BattleScene;

            const { result, rerender } = renderHook(
                (raw) => useBattleSceneMap('c1', raw),
                { initialProps: battle }
            );

            const before = result.current.battle?.map;

            rerender({ ...battle, initiativeOrder: [], version: 2 });
            expect(result.current.battle?.map).toBe(before);
        });
    });

    it('tiles that came whole are not asked for again', () => {
        const under = (revealed: number[][]) =>
            ({
                ...scene,
                isDM: false,
                mapState: {
                    removedEdges: [],
                    doors: {},
                    fog: { mode: 'reveal', revealed, visionRadius: 8 },
                },
            }) as unknown as BattleScene;

        h.tiles.data = { version: 1, chunks: {} };

        const { rerender } = renderHook(
            ({ battle }) => useBattleSceneMap('c1', battle),
            { initialProps: { battle: under([]) } }
        );

        rerender({ battle: under([[1, 1, 4]]) });
        expect(h.tiles.refetch).not.toHaveBeenCalled();
    });
});
